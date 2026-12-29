import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { formatUSD } from "@/lib/format";
import { formatChicagoDateTime } from "@/lib/admin/timezone";
import { sendTelegramPhotoBuffer } from "@/lib/telegram/botApi";

export function buildFormattedAdminReceiptCaption({
  orderNumber,
  submissionId,
  customerName,
  customerPhone,
  amountCents,
  fulfillmentType = "pickup",
  items = [],
  submittedAt,
  duplicateWarning = false,
  isTest = false,
}) {
  const itemsText =
    items.length > 0
      ? items.map((i) => `${i.quantity}x ${i.product_name_snapshot || i.name}`).join("\n")
      : "(See order record)";

  const method = "Pickup";

  return [
    isTest ? `🧪 [TEST MODE — NO REAL PAYMENT]` : null,
    isTest ? `TEST PAYMENT RECEIPT FOR REVIEW` : `NEW PAYMENT RECEIVED FOR REVIEW`,
    ``,
    `Order ID: #${orderNumber}`,
    `Submission ID: ${submissionId}`,
    `Customer: ${customerName || "Guest"}`,
    `Phone: ${customerPhone || "—"}`,
    `Amount: ${formatUSD(amountCents) || "$0.00"}${isTest ? " (SIMULATED)" : ""}`,
    `Method: ${method}`,
    isTest ? `Kitchen: BLOCKED (Test Order)` : null,
    duplicateWarning ? `⚠️ WARNING: Duplicate receipt fingerprint detected!` : null,
    ``,
    `ORDER ITEMS:`,
    itemsText,
    ``,
    `Payment status: Pending review`,
    `Submitted: ${formatChicagoDateTime(submittedAt)}`,
  ]
    .filter((line) => line !== null)
    .join("\n");
}

export function buildAdminReviewKeyboard({ orderUuid, submissionId }) {
  return {
    inline_keyboard: [
      [
        {
          text: "✅ APPROVE PAYMENT",
          callback_data: `pa:ak:${submissionId}`,
        },
      ],
      [
        {
          text: "❌ REJECT PAYMENT",
          callback_data: `pa:rj:${submissionId}`,
        },
        {
          text: "🔄 REQUEST RECHECK",
          callback_data: `pa:rc:${submissionId}`,
        },
      ],
      [
        {
          text: "📋 VIEW ORDER",
          callback_data: `pa:vw:${orderUuid}`,
        },
      ],
    ],
  };
}

/**
 * Send the validated receipt photograph straight to Bot 2 (Private Payment Admin Bot)
 * and record `admin_telegram_message_id` inside `payment_attempts`.
 */
export async function dispatchReceiptPhotoToAdminBot({
  orderUuid,
  orderNumber,
  submissionId,
  customerName,
  customerPhone,
  amountCents,
  fulfillmentType,
  items = [],
  buffer,
  mimeType = "image/jpeg",
  ext = "jpg",
  duplicateWarning = false,
  submittedAt = new Date().toISOString(),
  isTest = false,
}) {
  const token = process.env.TELEGRAM_PAYMENT_BOT_TOKEN;
  const adminChatId = process.env.TELEGRAM_PAYMENT_ADMIN_CHAT_ID;

  if (!token || !adminChatId) {
    return { sent: false, reason: "Bot 2 token or admin chat ID missing." };
  }

  const caption = buildFormattedAdminReceiptCaption({
    orderNumber,
    submissionId,
    customerName,
    customerPhone,
    amountCents,
    fulfillmentType,
    items,
    submittedAt,
    duplicateWarning,
    isTest,
  });

  const replyMarkup = buildAdminReviewKeyboard({ orderUuid, submissionId });

  const res = await sendTelegramPhotoBuffer(token, {
    chatId: adminChatId,
    buffer,
    filename: `receipt-${orderNumber}-${submissionId}.${ext}`,
    mimeType,
    caption,
    replyMarkup,
  });

  if (res.ok && res.result?.message_id) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      await admin
        .from("payment_attempts")
        .update({
          admin_telegram_message_id: res.result.message_id,
          admin_telegram_chat_id: String(adminChatId),
        })
        .eq("submission_id", submissionId);
    }
    return { sent: true, messageId: res.result.message_id };
  }

  return { sent: false, error: res.error || "Failed to send photo to admin bot." };
}
