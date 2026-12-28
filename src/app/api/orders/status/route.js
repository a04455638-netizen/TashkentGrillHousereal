import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { validateTelegramInitData } from "@/lib/telegramAuth";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { safePublicError } from "@/lib/security/errors";

/**
 * Safe order & payment status lookup for Realtime fallback polling.
 * Requires either matching `orderAccessToken` OR verified `telegramInitData`.
 */
export async function POST(request) {
  const rl = checkRateLimit(request, { keyPrefix: "order-status", limit: 30, windowMs: 60_000 });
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
      return NextResponse.json({ ok: false, mode: "demo" }, { status: 503 });
    }

    const { data: order } = await admin
      .from("orders")
      .select("id, order_number, customer_id, order_access_token_hash, status, payment_status, total_cents, fulfillment_type, kitchen_sent, updated_at, payments(id, status, rejection_reason, latest_submission_id, reviewed_at, updated_at)")
      .eq("order_number", orderNumber)
      .maybeSingle();

    if (!order) {
      return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
    }

    let verified = false;
    if (orderAccessToken && order.order_access_token_hash) {
      const provided = crypto.createHash("sha256").update(orderAccessToken).digest("hex");
      const a = Buffer.from(provided, "utf8");
      const b = Buffer.from(order.order_access_token_hash, "utf8");
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) verified = true;
    }

    if (!verified && telegramInitData && order.customer_id && process.env.TELEGRAM_CUSTOMER_BOT_TOKEN) {
      const check = validateTelegramInitData(telegramInitData, process.env.TELEGRAM_CUSTOMER_BOT_TOKEN);
      if (check.valid && check.user?.id) {
        const { data: cust } = await admin
          .from("customers")
          .select("id")
          .eq("id", order.customer_id)
          .eq("telegram_user_id", check.user.id)
          .maybeSingle();
        if (cust) verified = true;
      }
    }

    if (!verified) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
    }

    const payment = Array.isArray(order.payments) ? order.payments[0] : order.payments;
    return NextResponse.json({
      ok: true,
      order: {
        id: order.id,
        order_number: order.order_number,
        status: order.status,
        payment_status: order.payment_status,
        total_cents: order.total_cents,
        fulfillment_type: order.fulfillment_type,
        kitchen_sent: order.kitchen_sent,
        updated_at: order.updated_at,
        rejection_reason: payment?.rejection_reason || null,
        latest_submission_id: payment?.latest_submission_id || null,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: safePublicError(err, "Unable to check order status.") },
      { status: 500 }
    );
  }
}
