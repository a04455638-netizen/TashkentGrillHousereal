import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { sendTelegramMessage, editTelegramMessageCaption } from "@/lib/telegram/botApi";
import { getCustomerNotificationTemplate, normalizeLocale } from "@/lib/telegram/i18n";

/**
 * Store an in-app notification in `public.notifications`, and when the customer
 * has an authorized reachable Telegram chat (`telegram_user_id`), also send a
 * localized message via BOT 1 (Customer Bot).
 */
export async function sendCustomerNotification({
  orderId = null, // UUID in public.orders
  orderNumber = "",
  customerId = null,
  eventType,
  params = {},
}) {
  const admin = createAdminSupabaseClient();
  if (!admin) return { ok: false, error: "Supabase admin client unavailable." };

  let resolvedCustomer = null;
  if (customerId) {
    const { data } = await admin
      .from("customers")
      .select("id, telegram_user_id, preferred_locale")
      .eq("id", customerId)
      .maybeSingle();
    resolvedCustomer = data || null;
  } else if (orderId) {
    const { data: ord } = await admin
      .from("orders")
      .select("customer_id, order_number, fulfillment_type, total_cents")
      .eq("id", orderId)
      .maybeSingle();
    if (ord?.customer_id) {
      const { data } = await admin
        .from("customers")
        .select("id, telegram_user_id, preferred_locale")
        .eq("id", ord.customer_id)
        .maybeSingle();
      resolvedCustomer = data || null;
    }
    if (!orderNumber && ord?.order_number) orderNumber = ord.order_number;
    if (!params.fulfillmentType && ord?.fulfillment_type) params.fulfillmentType = ord.fulfillment_type;
  }

  const locale = normalizeLocale(resolvedCustomer?.preferred_locale || params.locale || "en");
  const tpl = getCustomerNotificationTemplate(eventType, locale, {
    ...params,
    orderNumber: orderNumber || params.orderNumber || "",
  });

  // 1. Always store durable in-app notification
  let inAppRow = null;
  try {
    const { data } = await admin
      .from("notifications")
      .insert({
        customer_id: resolvedCustomer?.id || null,
        order_id: orderId,
        channel: "in_app",
        event_type: eventType,
        title: tpl.title,
        body: tpl.body,
        payload: params || {},
      })
      .select("id")
      .maybeSingle();
    inAppRow = data;
  } catch {
    // Non-fatal
  }

  // 2. Deliver via Bot 1 if customer has a reachable Telegram chat ID
  const botToken = process.env.TELEGRAM_CUSTOMER_BOT_TOKEN;
  const tgChatId = resolvedCustomer?.telegram_user_id;
  if (!botToken || !tgChatId) {
    return { ok: true, inAppId: inAppRow?.id || null, telegramSent: false, reason: "no_telegram_chat" };
  }

  const text = `${tpl.title}\n\n${tpl.body}`;
  const tgRes = await sendTelegramMessage(botToken, {
    chatId: tgChatId,
    text,
  });

  // Store Telegram delivery record (including Phase 7 migration 0004 columns)
  try {
    await admin.from("notifications").insert({
      customer_id: resolvedCustomer.id,
      order_id: orderId,
      channel: "telegram_customer_bot",
      event_type: eventType,
      title: tpl.title,
      body: tpl.body,
      payload: { ok: tgRes.ok, messageId: tgRes.result?.message_id || null, error: tgRes.error || null },
      delivery_status: tgRes.ok ? "sent" : "failed",
      delivery_error: tgRes.ok ? null : (tgRes.error || "Telegram send failed"),
      telegram_message_id: tgRes.result?.message_id || null,
      sent_at: tgRes.ok ? new Date().toISOString() : null,
    });
  } catch {
    // Ignore optional audit failure
  }

  return { ok: true, inAppId: inAppRow?.id || null, telegramSent: tgRes.ok };
}

/**
 * Sync Bot 2 (Private Payment Admin Bot) message buttons/caption after a payment
 * decision happens (either from Telegram Bot 2 OR from the Web Admin Panel),
 * preventing conflicting decisions on outdated inline buttons.
 */
export async function syncAdminTelegramReceiptMessage({
  orderId,
  orderNumber,
  submissionId,
  newStatus,
  reviewer,
  reason = "",
  fulfillmentType = "pickup",
  nextOrderStatus = null,
}) {
  const token = process.env.TELEGRAM_PAYMENT_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_PAYMENT_ADMIN_CHAT_ID;
  if (!token || !chatId || !submissionId) return { ok: false, skipped: true };

  const admin = createAdminSupabaseClient();
  if (!admin) return { ok: false, skipped: true };

  const { data: attempt } = await admin
    .from("payment_attempts")
    .select("admin_telegram_message_id")
    .eq("submission_id", submissionId)
    .maybeSingle();

  const messageId = attempt?.admin_telegram_message_id;
  if (!messageId) return { ok: false, skipped: true };

  const statusLine =
    newStatus === "APPROVED"
      ? `✅ APPROVED by ${reviewer}`
      : newStatus === "REJECTED"
      ? `❌ REJECTED by ${reviewer}${reason ? `\nReason: ${reason}` : ""}`
      : `🔄 RECHECK REQUESTED by ${reviewer}${reason ? `\nNote: ${reason}` : ""}`;

  const caption = [
    `PAYMENT DECISION RECORDED`,
    `Order ID: #${orderNumber}`,
    `Submission ID: ${submissionId}`,
    statusLine,
  ].join("\n");

  // After approval, replace payment buttons with valid order management buttons ONLY!
  const replyMarkup =
    newStatus === "APPROVED" && orderId
      ? buildOrderActionKeyboard({
          orderId,
          status: nextOrderStatus || "accepted",
          fulfillmentType,
        })
      : { inline_keyboard: [] };

  return editTelegramMessageCaption(token, {
    chatId,
    messageId,
    caption,
    replyMarkup,
  });
}

/**
 * Build valid order management buttons for Bot 2 after payment approval.
 * Strictly hides delivery actions on pickup orders.
 */
export function buildOrderActionKeyboard({ orderId, status, fulfillmentType }) {
  if (status === "completed" || status === "cancelled") {
    return { inline_keyboard: [] };
  }
  const rows = [];
  if (status === "accepted") {
    rows.push([{ text: "👨‍🍳 Preparing", callback_data: `ord:preparing:${orderId}` }]);
  }
  if (status === "preparing") {
    rows.push([{ text: "✅ Ready", callback_data: `ord:ready:${orderId}` }]);
  }
  if (status === "ready") {
    if (fulfillmentType === "delivery") {
      rows.push([{ text: "🚗 Out for Delivery", callback_data: `ord:out_for_delivery:${orderId}` }]);
    } else {
      rows.push([{ text: "📦 Completed", callback_data: `ord:completed:${orderId}` }]);
    }
  }
  if (status === "out_for_delivery" && fulfillmentType === "delivery") {
    rows.push([{ text: "📦 Completed", callback_data: `ord:completed:${orderId}` }]);
  }
  return { inline_keyboard: rows };
}
