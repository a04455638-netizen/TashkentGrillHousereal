import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/admin/auth";
import { validateTelegramInitData } from "@/lib/telegramAuth";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { safePublicError } from "@/lib/security/errors";
import { getPaymentTestModeConfig, isAuthorizedTester } from "@/lib/testMode";

/**
 * Safe order & payment status lookup (live Supabase source of truth).
 * Requires either matching `orderAccessToken`, verified `telegramInitData`,
 * or an active authenticated admin session.
 */
export async function POST(request) {
  const rl = checkRateLimit(request, { keyPrefix: "order-status", limit: 40, windowMs: 60_000 });
  if (!rl.allowed) return rl.response;

  try {
    const body = await request.json();
    const orderNumber = String(body?.orderNumber || "").trim();
    const orderAccessToken = String(body?.orderAccessToken || "").trim();
    const telegramInitData = String(body?.telegramInitData || "").trim();

    if (!orderNumber) {
      return NextResponse.json({ ok: false, error: "orderNumber required." }, { status: 400 });
    }

    const admin = createAdminSupabaseClient();
    if (!admin) {
      return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
    }

    const [{ data: order }, { data: pubPay }] = await Promise.all([
      admin
        .from("orders")
        .select(
          "id, order_number, customer_id, order_access_token_hash, contact_name, contact_phone, requested_time, notes, status, payment_status, subtotal_cents, total_cents, fulfillment_type, kitchen_sent, is_test, created_at, updated_at, order_items(id, product_name_snapshot, unit_price_cents, quantity, line_total_cents, special_instructions), payments(id, status, rejection_reason, latest_submission_id, is_test, is_simulated_approval, reviewed_at, updated_at)"
        )
        .eq("order_number", orderNumber)
        .maybeSingle(),
      admin.rpc("get_public_payment_instructions"),
    ]);

    if (!order) {
      return NextResponse.json({ ok: false, error: "Order not found in database." }, { status: 404 });
    }

    let verified = false;
    const adminSession = await getAdminSession().catch(() => null);
    if (adminSession?.admin?.is_active) verified = true;

    let telegramUser = null;
    if (telegramInitData && process.env.TELEGRAM_CUSTOMER_BOT_TOKEN) {
      const check = validateTelegramInitData(telegramInitData, process.env.TELEGRAM_CUSTOMER_BOT_TOKEN);
      if (check.valid && check.user?.id) telegramUser = check.user;
    }

    if (!verified && orderAccessToken && order.order_access_token_hash) {
      const provided = crypto.createHash("sha256").update(orderAccessToken).digest("hex");
      const a = Buffer.from(provided, "utf8");
      const b = Buffer.from(order.order_access_token_hash, "utf8");
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) verified = true;
    }

    if (!verified && telegramUser?.id && order.customer_id) {
      const { data: cust } = await admin
        .from("customers")
        .select("id")
        .eq("id", order.customer_id)
        .eq("telegram_user_id", telegramUser.id)
        .maybeSingle();
      if (cust) verified = true;
    }

    if (!verified) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
    }

    const testConfig = await getPaymentTestModeConfig();
    const canSimulate = isAuthorizedTester({ config: testConfig, adminSession, telegramUser });
    const payment = Array.isArray(order.payments) ? order.payments[0] : order.payments;

    return NextResponse.json({
      ok: true,
      order: {
        id: order.id,
        order_number: order.order_number,
        contact_name: order.contact_name,
        contact_phone: order.contact_phone,
        requested_time: order.requested_time,
        notes: order.notes,
        status: order.status,
        payment_status: order.payment_status,
        payment_id: payment?.id || null,
        subtotal_cents: order.subtotal_cents,
        total_cents: order.total_cents,
        fulfillment_type: "pickup",
        kitchen_sent: Boolean(order.kitchen_sent),
        is_test: Boolean(order.is_test),
        is_simulated_approval: Boolean(payment?.is_simulated_approval),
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
      },
      paymentInstructions: pubPay || null,
      canSimulate,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: safePublicError(err, "Unable to check order status.") },
      { status: 500 }
    );
  }
}
