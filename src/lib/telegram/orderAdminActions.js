import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { sendCustomerNotification } from "@/lib/telegram/notifications";

const VALID_TRANSITIONS = {
  accepted: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["completed", "cancelled"],
};

/**
 * Shared pickup-only order status transition helper used by Bot 2 and Web Admin.
 * Flow: accepted -> preparing -> ready -> completed.
 */
export async function advanceOrderStatus({
  orderId,
  nextStatus,
  changedBy,
  actorType = "admin_telegram", // "admin_web" | "admin_telegram"
  allowCancel = true,
}) {
  if (nextStatus === "out_for_delivery") {
    return { ok: false, error: "Pickup only. Delivery statuses are disabled." };
  }

  const admin = createAdminSupabaseClient();
  if (!admin) return { ok: false, error: "Supabase unavailable." };

  const { data: order, error: fetchErr } = await admin
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();

  if (fetchErr || !order) {
    return { ok: false, error: "Order not found." };
  }

  const kitchenStages = ["accepted", "preparing", "ready", "completed"];
  if (kitchenStages.includes(nextStatus) && order.payment_status !== "APPROVED") {
    return { ok: false, error: "Only approved paid orders can enter fulfillment." };
  }

  const allowed = VALID_TRANSITIONS[order.status] || [];
  if (!allowed.includes(nextStatus) || (nextStatus === "cancelled" && !allowCancel)) {
    return {
      ok: false,
      error: `Cannot transition order #${order.order_number} from ${order.status} to ${nextStatus}.`,
    };
  }

  const { data: updatedRows, error: updErr } = await admin
    .from("orders")
    .update({ status: nextStatus })
    .eq("id", orderId)
    .eq("status", order.status)
    .select("*");

  if (updErr) {
    return { ok: false, error: updErr.message };
  }

  const updated = Array.isArray(updatedRows) ? updatedRows[0] : null;
  if (!updated) {
    return {
      ok: false,
      error: `Order #${order.order_number} status changed concurrently. Please refresh and try again.`,
    };
  }

  const isTest = Boolean(updated.is_test);
  await admin.from("order_status_history").insert({
    order_id: orderId,
    previous_status: order.status,
    next_status: nextStatus,
    changed_by: changedBy,
    actor_type: actorType,
    note: isTest
      ? `[TEST MODE] Simulated transition via ${actorType} (kitchen_sent kept false).`
      : `Updated via ${actorType}.`,
  });

  // Automatically notify customer (in-app + Telegram Bot 1 if linked)
  await sendCustomerNotification({
    orderId: updated.id,
    orderNumber: updated.order_number,
    customerId: updated.customer_id,
    eventType: nextStatus,
    params: { fulfillmentType: updated.fulfillment_type, isTest },
  });

  return { ok: true, order: updated };
}
