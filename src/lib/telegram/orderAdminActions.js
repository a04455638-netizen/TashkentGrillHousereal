import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { sendCustomerNotification } from "@/lib/telegram/notifications";

const VALID_TRANSITIONS = {
  accepted: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["completed", "out_for_delivery", "cancelled"],
  out_for_delivery: ["completed", "cancelled"],
};

/**
 * Shared order status transition helper used by Bot 2 and Web Admin Panel.
 * Enforces paid-only kitchen gate, valid state transitions, and blocks
 * delivery-only states for pickup orders.
 */
export async function advanceOrderStatus({
  orderId,
  nextStatus,
  changedBy,
  actorType = "admin_telegram", // "admin_web" | "admin_telegram"
  allowCancel = true,
}) {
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

  const kitchenStages = ["accepted", "preparing", "ready", "out_for_delivery", "completed"];
  if (kitchenStages.includes(nextStatus) && order.payment_status !== "APPROVED") {
    return { ok: false, error: "Only approved paid orders can enter fulfillment." };
  }

  if (nextStatus === "out_for_delivery" && order.fulfillment_type !== "delivery") {
    return { ok: false, error: "Pickup orders cannot be marked Out for Delivery." };
  }

  if (nextStatus === "completed" && order.status === "ready" && order.fulfillment_type === "delivery") {
    return { ok: false, error: "Delivery orders must go Out for Delivery first." };
  }

  const allowed = VALID_TRANSITIONS[order.status] || [];
  if (!allowed.includes(nextStatus) || (nextStatus === "cancelled" && !allowCancel)) {
    return {
      ok: false,
      error: `Cannot transition order #${order.order_number} from ${order.status} to ${nextStatus}.`,
    };
  }

  const { data: updated, error: updErr } = await admin
    .from("orders")
    .update({ status: nextStatus })
    .eq("id", orderId)
    .select("*")
    .single();

  if (updErr) {
    return { ok: false, error: updErr.message };
  }

  await admin.from("order_status_history").insert({
    order_id: orderId,
    previous_status: order.status,
    next_status: nextStatus,
    changed_by: changedBy,
    actor_type: actorType,
    note: `Updated via ${actorType}.`,
  });

  // Automatically notify customer (in-app + Telegram Bot 1 if linked)
  await sendCustomerNotification({
    orderId: updated.id,
    orderNumber: updated.order_number,
    customerId: updated.customer_id,
    eventType: nextStatus,
    params: { fulfillmentType: updated.fulfillment_type },
  });

  return { ok: true, order: updated };
}
