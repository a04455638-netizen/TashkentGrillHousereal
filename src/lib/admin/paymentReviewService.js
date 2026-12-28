import { createAdminSupabaseClient } from "@/lib/supabase/server";

/**
 * Shared trusted server-side payment review service.
 *
 * Used identically by:
 * - Phase 6 Admin Web Panel (`/api/admin/payments/review`)
 * - Phase 7 Private Payment Telegram Bot webhook (`/api/telegram/payment-webhook`)
 *
 * Delegates all state transitions, row locking, receipt integrity checks,
 * duplicate-approval blocking, cancelled-order blocking, and single kitchen
 * dispatch to atomic Postgres RPCs.
 */
export async function executePaymentReview({
  orderId,
  submissionId,
  action, // "approve" | "reject" | "recheck"
  reason = "",
  reviewer,
  actorType = "admin_web", // "admin_web" | "admin_telegram"
  confirmedFundsReceived = false,
}) {
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return { ok: false, error: "Supabase admin client not configured." };
  }

  if (!orderId || !submissionId) {
    return {
      ok: false,
      error: "Both orderId and latest submissionId are required.",
    };
  }

  if (action === "approve") {
    if (!confirmedFundsReceived) {
      return {
        ok: false,
        error:
          "You must confirm that the payment has been received in the restaurant's bank account.",
      };
    }

    const { data, error } = await admin.rpc("approve_payment_atomic", {
      p_order_id: orderId,
      p_submission_id: submissionId,
      p_reviewer: reviewer,
      p_actor_type: actorType,
      p_confirmed_funds_received: true,
    });

    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, data };
  }

  if (action === "reject" || action === "recheck") {
    const { data, error } = await admin.rpc(
      "review_payment_non_approval_atomic",
      {
        p_order_id: orderId,
        p_submission_id: submissionId,
        p_action: action,
        p_reason: reason || "",
        p_reviewer: reviewer,
        p_actor_type: actorType,
      }
    );

    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, data };
  }

  return { ok: false, error: `Unsupported action: ${action}` };
}
