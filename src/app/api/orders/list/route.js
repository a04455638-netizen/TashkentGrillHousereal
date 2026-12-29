import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/admin/auth";
import { validateTelegramInitData } from "@/lib/telegramAuth";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { safePublicError } from "@/lib/security/errors";
import { getPaymentTestModeConfig, isAuthorizedTester } from "@/lib/testMode";

/**
 * Live Customer Order History API (Supabase source of truth).
 *
 * Security & Ownership Guarantees:
 * - Never exposes other customers' orders.
 * - Matches orders by:
 *     1. HMAC-verified Telegram Mini App identity (`telegram_user_id` -> `customers.id`), AND/OR
 *     2. Constant-time SHA-256 hash match of opaque guest `orderReferences` (`{ orderNumber, orderAccessToken }`).
 * - Always returns live database fields sorted newest-first (`created_at DESC`).
 * - Never exposes `order_access_token_hash`.
 */
export async function POST(request) {
  const rl = checkRateLimit(request, { keyPrefix: "orders-list", limit: 40, windowMs: 60_000 });
  if (!rl.allowed) return rl.response;

  try {
    const body = await request.json().catch(() => ({}));
    const telegramInitData = String(body?.telegramInitData || "").trim();
    const rawRefs = Array.isArray(body?.orderReferences) ? body.orderReferences.slice(0, 20) : [];

    const admin = createAdminSupabaseClient();
    if (!admin) {
      return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
    }

    const selectFields =
      "id, order_number, customer_id, order_access_token_hash, contact_name, contact_phone, requested_time, notes, status, payment_status, subtotal_cents, total_cents, fulfillment_type, kitchen_sent, is_test, created_at, updated_at, order_items(id, product_name_snapshot, unit_price_cents, quantity, line_total_cents, special_instructions), payments(id, status, rejection_reason, latest_submission_id, is_test, is_simulated_approval, confirmed_funds_received, reviewed_at, updated_at)";

    let telegramUser = null;
    if (telegramInitData && process.env.TELEGRAM_CUSTOMER_BOT_TOKEN) {
      const check = validateTelegramInitData(
        telegramInitData,
        process.env.TELEGRAM_CUSTOMER_BOT_TOKEN
      );
      if (check.valid && check.user?.id) {
        telegramUser = check.user;
      }
    }

    const matchedById = new Map();

    // 1. Fetch ALL orders linked to verified Telegram customer
    if (telegramUser?.id) {
      const { data: cust } = await admin
        .from("customers")
        .select("id")
        .eq("telegram_user_id", telegramUser.id)
        .maybeSingle();

      if (cust?.id) {
        const { data: tgOrders, error: tgErr } = await admin
          .from("orders")
          .select(selectFields)
          .eq("customer_id", cust.id)
          .order("created_at", { ascending: false })
          .limit(30);

        if (tgErr) {
          return NextResponse.json(
            { ok: false, error: "Could not load orders from database." },
            { status: 500 }
          );
        }

        for (const ord of tgOrders || []) {
          matchedById.set(ord.id, ord);
        }
      }
    }

    // 2. Also match guest/cached references whose opaque token hash matches
    const validRefs = rawRefs
      .map((r) => ({
        orderNumber: String(r?.orderNumber || "").trim(),
        orderAccessToken: String(r?.orderAccessToken || "").trim(),
      }))
      .filter((r) => r.orderNumber && r.orderAccessToken);

    if (validRefs.length > 0) {
      const numbers = Array.from(new Set(validRefs.map((r) => r.orderNumber)));
      const { data: refOrders } = await admin
        .from("orders")
        .select(selectFields)
        .in("order_number", numbers);

      for (const ord of refOrders || []) {
        if (matchedById.has(ord.id) || !ord.order_access_token_hash) continue;
        const ref = validRefs.find((r) => r.orderNumber === ord.order_number);
        if (!ref) continue;
        const providedHash = crypto
          .createHash("sha256")
          .update(ref.orderAccessToken)
          .digest("hex");
        const a = Buffer.from(providedHash, "utf8");
        const b = Buffer.from(ord.order_access_token_hash, "utf8");
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
          matchedById.set(ord.id, ord);
        }
      }
    }

    const adminSession = await getAdminSession().catch(() => null);
    const testConfig = await getPaymentTestModeConfig();
    const canSimulate = isAuthorizedTester({ config: testConfig, adminSession, telegramUser });

    const orders = Array.from(matchedById.values())
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((order) => {
        const payment = Array.isArray(order.payments) ? order.payments[0] : order.payments;
        const effectivePaymentStatus = payment?.status || order.payment_status || "AWAITING_PAYMENT";
        return {
          id: order.id,
          order_number: order.order_number,
          contact_name: order.contact_name,
          contact_phone: order.contact_phone,
          requested_time: order.requested_time,
          notes: order.notes,
          status: order.status,
          payment_status: effectivePaymentStatus,
          payment_id: payment?.id || null,
          subtotal_cents: order.subtotal_cents,
          total_cents: order.total_cents,
          fulfillment_type: "pickup",
          kitchen_sent: Boolean(order.kitchen_sent),
          is_test: Boolean(order.is_test),
          is_simulated_approval: Boolean(payment?.is_simulated_approval),
          confirmed_funds_received: Boolean(payment?.confirmed_funds_received),
          rejection_reason: payment?.rejection_reason || null,
          latest_submission_id: payment?.latest_submission_id || null,
          created_at: order.created_at,
          updated_at: order.updated_at,
          items: (order.order_items || []).map((i) => ({
            id: i.id,
            name: i.product_name_snapshot,
            unitPriceCents: i.unit_price_cents,
            quantity: i.quantity,
            lineTotalCents: i.line_total_cents,
            specialInstructions: i.special_instructions || "",
          })),
        };
      });

    return NextResponse.json({
      ok: true,
      telegramVerified: Boolean(telegramUser?.id),
      canSimulate,
      orders,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: safePublicError(err, "Unable to load orders right now.") },
      { status: 500 }
    );
  }
}
