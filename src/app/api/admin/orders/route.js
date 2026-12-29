import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { safePublicError } from "@/lib/security/errors";
import {
  sendCustomerNotification,
  syncAdminTelegramReceiptMessage,
} from "@/lib/telegram/notifications";

const OWNER_ORDER_SELECT =
  "id, order_number, customer_id, contact_name, contact_phone, fulfillment_type, requested_time, notes, subtotal_cents, total_cents, status, payment_status, kitchen_sent, kitchen_sent_at, estimated_prep_minutes, is_test, created_at, updated_at, order_items(id, product_id, product_name_snapshot, unit_price_cents, quantity, line_total_cents, special_instructions), order_status_history(id, previous_status, next_status, changed_by, actor_type, note, created_at), payments(status, rejection_reason, latest_submission_id, is_simulated_approval)";

const KITCHEN_ORDER_SELECT =
  "id, order_number, fulfillment_type, requested_time, notes, status, payment_status, estimated_prep_minutes, is_test, created_at, updated_at, order_items(id, product_name_snapshot, quantity, special_instructions), order_status_history(id, previous_status, next_status, created_at)";

const SAFE_ORDER_MUTATION_SELECT =
  "id, order_number, customer_id, contact_name, contact_phone, fulfillment_type, requested_time, notes, subtotal_cents, total_cents, status, payment_status, kitchen_sent, kitchen_sent_at, estimated_prep_minutes, is_test, created_at, updated_at";

const KITCHEN_ORDER_MUTATION_SELECT =
  "id, order_number, fulfillment_type, requested_time, notes, status, payment_status, estimated_prep_minutes, is_test, created_at, updated_at";

export async function GET() {
  const auth = await requireAdminApi(PERMISSIONS.orders);
  if (!auth.ok) return auth.response;

  const isKitchen = auth.session.role === "kitchen";
  const admin = createAdminSupabaseClient();
  let query = admin
    .from("orders")
    .select(isKitchen ? KITCHEN_ORDER_SELECT : OWNER_ORDER_SELECT)
    .order("created_at", { ascending: false })
    .limit(100);

  // Kitchen staff strictly sees ONLY approved REAL paid orders (never test orders or PII/payments)
  if (isKitchen) {
    query = query.eq("payment_status", "APPROVED").eq("is_test", false);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { ok: false, error: safePublicError(error, "Unable to load orders.") },
      { status: 500 }
    );
  }
  const orders = isKitchen ? (data || []).filter((o) => !o.is_test) : data || [];
  return NextResponse.json({ ok: true, orders });
}

export async function PATCH(request) {
  const auth = await requireAdminApi(PERMISSIONS.orders);
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const orderId = String(body?.orderId || "").trim();
  const nextStatus = body?.status ? String(body.status).trim() : null;
  const estMinutes =
    body?.estimated_prep_minutes !== undefined && body?.estimated_prep_minutes !== null
      ? Number(body.estimated_prep_minutes)
      : undefined;

  if (!orderId) return NextResponse.json({ ok: false, error: "orderId required." }, { status: 400 });

  const admin = createAdminSupabaseClient();
  const { data: order, error: fetchErr } = await admin
    .from("orders")
    .select(SAFE_ORDER_MUTATION_SELECT)
    .eq("id", orderId)
    .single();

  if (fetchErr || !order) {
    return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
  }

  if (nextStatus === "out_for_delivery") {
    return NextResponse.json(
      { ok: false, error: "Pickup only. Delivery statuses are disabled." },
      { status: 400 }
    );
  }

  // Atomic Order & Payment Cancellation (Owner / Manager ONLY — never Kitchen)
  if (nextStatus === "cancelled") {
    if (!["owner", "manager"].includes(auth.session.role)) {
      return NextResponse.json(
        { ok: false, error: "Only owners and managers can cancel orders." },
        { status: 403 }
      );
    }

    const reason = String(body?.reason || "").trim().slice(0, 300);
    if (reason.length < 2) {
      return NextResponse.json(
        { ok: false, error: "Please provide a cancellation reason." },
        { status: 400 }
      );
    }

    const reviewer = `${auth.session.user.email || auth.session.role} (${auth.session.role})`;
    const { data: cancelData, error: cancelErr } = await admin.rpc("cancel_order_atomic", {
      p_order_id: orderId,
      p_reason: reason,
      p_reviewer: reviewer,
      p_actor_type: "admin_web",
    });

    if (cancelErr || !cancelData?.ok) {
      const missingRpc = cancelErr?.code === "PGRST202" || cancelErr?.code === "42883";
      return NextResponse.json(
        {
          ok: false,
          error: missingRpc
            ? "Database cancellation function requires running migration 202612290007_cancel_order_atomic.sql."
            : cancelErr?.message || "Failed to cancel order atomically.",
        },
        { status: missingRpc ? 500 : 400 }
      );
    }

    // Clear outdated Approve/Reject buttons on Bot 2 if a receipt was submitted
    if (cancelData.latest_submission_id) {
      await syncAdminTelegramReceiptMessage({
        orderId: cancelData.order_id,
        orderNumber: cancelData.order_number,
        submissionId: cancelData.latest_submission_id,
        newStatus: "CANCELLED",
        reviewer,
        reason,
      }).catch(() => {});
    }

    // Notify customer in EN/UZ/RU (in-app + Telegram Bot 1 when linked)
    const notifResult = await sendCustomerNotification({
      orderId: cancelData.order_id,
      orderNumber: cancelData.order_number,
      customerId: order.customer_id,
      eventType: "cancelled",
      params: {
        reason,
        fulfillmentType: "pickup",
        isTest: Boolean(cancelData.is_test),
      },
    });

    const { data: refreshed } = await admin
      .from("orders")
      .select(SAFE_ORDER_MUTATION_SELECT)
      .eq("id", orderId)
      .single();

    return NextResponse.json({
      ok: true,
      order: refreshed || { ...order, status: "cancelled", payment_status: cancelData.payment_status },
      cancellation: cancelData,
      customerNotified: Boolean(notifResult?.telegramSent),
    });
  }

  const kitchenStages = ["accepted", "preparing", "ready", "completed"];
  if (nextStatus && kitchenStages.includes(nextStatus) && order.payment_status !== "APPROVED") {
    return NextResponse.json(
      { ok: false, error: "Only approved paid orders can enter kitchen fulfillment." },
      { status: 400 }
    );
  }

  if (auth.session.role === "kitchen") {
    if (order.is_test) {
      return NextResponse.json(
        { ok: false, error: "Kitchen role cannot access test orders." },
        { status: 403 }
      );
    }
    if (order.payment_status !== "APPROVED") {
      return NextResponse.json(
        { ok: false, error: "Kitchen role can only update APPROVED paid orders." },
        { status: 403 }
      );
    }
    if (nextStatus) {
      const allowed =
        (order.status === "accepted" && nextStatus === "preparing") ||
        (order.status === "preparing" && nextStatus === "ready") ||
        (order.status === "ready" && nextStatus === "completed");
      if (!allowed) {
        return NextResponse.json(
          { ok: false, error: `Kitchen role cannot transition ${order.status} -> ${nextStatus}.` },
          { status: 403 }
        );
      }
    }
  }

  // Test orders must never be marked sent to the real kitchen
  const patch = {};
  if (nextStatus) patch.status = nextStatus;
  if (order.is_test) {
    patch.kitchen_sent = false;
    patch.kitchen_sent_at = null;
  }
  if (estMinutes !== undefined && Number.isFinite(estMinutes) && estMinutes >= 5 && estMinutes <= 240) {
    patch.estimated_prep_minutes = Math.round(estMinutes);
  }

  const returnCols =
    auth.session.role === "kitchen" ? KITCHEN_ORDER_MUTATION_SELECT : SAFE_ORDER_MUTATION_SELECT;

  let updateQuery = admin.from("orders").update(patch).eq("id", orderId);
  if (nextStatus) {
    updateQuery = updateQuery.eq("status", order.status);
  }
  let { data: updatedRows, error: updErr } = await updateQuery.select(returnCols);
  let updated = Array.isArray(updatedRows) ? updatedRows[0] : null;

  let warning = null;
  if (
    updErr &&
    patch.estimated_prep_minutes !== undefined &&
    /estimated_prep_minutes/i.test(updErr.message || "")
  ) {
    // Gracefully fall back if optional Phase 6 migration 0003 has not been executed yet
    delete patch.estimated_prep_minutes;
    warning = "Status saved, but Estimated Prep Time requires running migration 202612280003_phase6_admin_enhancements.sql.";
    if (Object.keys(patch).length > 0) {
      let retryQuery = admin.from("orders").update(patch).eq("id", orderId);
      if (nextStatus) retryQuery = retryQuery.eq("status", order.status);
      const retry = await retryQuery.select(returnCols);
      updated = Array.isArray(retry.data) ? retry.data[0] : null;
      updErr = retry.error;
    } else {
      updated = order;
      updErr = null;
    }
  }

  if (updErr) {
    return NextResponse.json(
      { ok: false, error: safePublicError(updErr, "Failed to update order.") },
      { status: 400 }
    );
  }
  if (!updated) {
    return NextResponse.json(
      { ok: false, error: "Order status changed concurrently. Please refresh and try again." },
      { status: 409 }
    );
  }

  if (nextStatus && nextStatus !== order.status) {
    await admin.from("order_status_history").insert({
      order_id: orderId,
      previous_status: order.status,
      next_status: nextStatus,
      changed_by: auth.session.user.email || auth.session.role,
      actor_type: "admin_web",
      note: updated.is_test
        ? `[TEST MODE] Simulated transition via Admin Panel (${auth.session.role}); kitchen_sent kept false.`
        : `Status updated via Admin Panel (${auth.session.role}).`,
    });

    // Notify customer automatically (in-app + Telegram Bot 1 when linked)
    await sendCustomerNotification({
      orderId: updated.id,
      orderNumber: updated.order_number,
      customerId: order.customer_id,
      eventType: nextStatus,
      params: { fulfillmentType: "pickup", isTest: Boolean(updated.is_test) },
    });
  }

  return NextResponse.json({ ok: true, order: updated, warning });
}
