import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { executePaymentReview } from "@/lib/admin/paymentReviewService";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { formatUSD } from "@/lib/format";
import {
  sendCustomerNotification,
  syncAdminTelegramReceiptMessage,
} from "@/lib/telegram/notifications";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { safePublicError } from "@/lib/security/errors";

export async function POST(request) {
  const rl = checkRateLimit(request, { keyPrefix: "admin-pay-review", limit: 30, windowMs: 60_000 });
  if (!rl.allowed) return rl.response;

  const auth = await requireAdminApi(PERMISSIONS.payments);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const reviewer = `${auth.session.user.email} (${auth.session.role})`;
    const action = body?.action;
    const reason = body?.reason || "";

    const result = await executePaymentReview({
      orderId: body?.orderId,
      submissionId: body?.submissionId,
      action,
      reason,
      reviewer,
      actorType: "admin_web",
      confirmedFundsReceived: Boolean(body?.confirmedFundsReceived),
    });

    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    }

    // Fetch order details to notify customer & sync Bot 2 buttons
    const admin = createAdminSupabaseClient();
    const { data: ord } = await admin
      .from("orders")
      .select("id, order_number, customer_id, total_cents, fulfillment_type, status, is_test")
      .eq("id", body?.orderId)
      .maybeSingle();

    if (ord) {
      const eventMap = {
        approve: "payment_approved",
        reject: "payment_rejected",
        recheck: "recheck_requested",
      };
      const statusMap = {
        approve: "APPROVED",
        reject: "REJECTED",
        recheck: "RECHECK_REQUIRED",
      };

      await sendCustomerNotification({
        orderId: ord.id,
        orderNumber: ord.order_number,
        customerId: ord.customer_id,
        eventType: eventMap[action] || "payment_under_review",
        params: {
          amountFormatted: formatUSD(ord.total_cents) || "$0.00",
          reason,
          fulfillmentType: ord.fulfillment_type,
          isTest: Boolean(ord.is_test),
        },
      });

      if (action === "approve") {
        await sendCustomerNotification({
          orderId: ord.id,
          orderNumber: ord.order_number,
          customerId: ord.customer_id,
          eventType: "order_accepted",
          params: { fulfillmentType: ord.fulfillment_type, isTest: Boolean(ord.is_test) },
        });
      }

      // Disable outdated buttons on Bot 2 receipt message so Telegram & Web stay in sync
      await syncAdminTelegramReceiptMessage({
        orderId: ord.id,
        orderNumber: ord.order_number,
        submissionId: body?.submissionId,
        newStatus: statusMap[action],
        reviewer,
        reason,
        fulfillmentType: ord.fulfillment_type,
        nextOrderStatus: action === "approve" ? "accepted" : ord.status,
      });
    }

    return NextResponse.json({ ok: true, data: result.data });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: safePublicError(error, "Review failed.") },
      { status: 500 }
    );
  }
}
