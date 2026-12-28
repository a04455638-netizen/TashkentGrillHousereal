import crypto from "crypto";
import { formatUSD } from "@/lib/format";

/**
 * Server-side helpers for the TWO-BOT Telegram payment architecture.
 *
 * BOT 1 (Customer Bot): TELEGRAM_CUSTOMER_BOT_TOKEN
 * BOT 2 (Private Admin Payment Bot): TELEGRAM_PAYMENT_BOT_TOKEN
 *
 * Tokens stay strictly server-side — never expose to client bundles.
 */

export function detectImageMimeFromMagicBytes(buffer) {
  if (!buffer || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // WEBP: "RIFF" .... "WEBP"
  const riff = buffer.subarray(0, 4).toString("ascii");
  const webp = buffer.subarray(8, 12).toString("ascii");
  if (riff === "RIFF" && webp === "WEBP") {
    return "image/webp";
  }

  return null;
}

export function sha256Buffer(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

/**
 * Constant-time webhook secret verification for Telegram Bot API webhooks.
 */
export function verifyTelegramWebhookSecret(headerSecret, expectedSecret) {
  if (!headerSecret || !expectedSecret) return false;
  const a = Buffer.from(String(headerSecret), "utf8");
  const b = Buffer.from(String(expectedSecret), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Parse authorized payment admin Telegram user IDs from environment variable.
 * Format: comma-separated numeric IDs, e.g. "123456789,987654321".
 */
export function getAuthorizedPaymentAdminIds() {
  const raw = process.env.TELEGRAM_PAYMENT_ADMIN_USER_IDS || "";
  return raw
    .split(",")
    .map((id) => id.trim())
    .filter((id) => /^\d+$/.test(id));
}

export function isAuthorizedPaymentAdmin(telegramUserId) {
  const allowed = getAuthorizedPaymentAdminIds();
  if (allowed.length === 0) return false;
  return allowed.includes(String(telegramUserId || ""));
}

/**
 * Build the structured Telegram photo caption sent to the Private Payment Admin Bot.
 */
export function buildAdminReceiptCaption({
  orderId,
  submissionId,
  customerName,
  items = [],
  expectedAmountCents,
  submittedAt,
  paymentStatus = "PENDING_REVIEW",
  duplicateWarning = false,
}) {
  const itemsText = items
    .map((item) => `• ${item.quantity} × ${item.name}`)
    .join("\n");

  return [
    `Payment Receipt Submission`,
    `Order ID: ${orderId}`,
    `Submission ID: ${submissionId}`,
    `Customer: ${customerName || "Unknown"}`,
    `Expected Amount: ${formatUSD(expectedAmountCents) || "$0.00"} USD`,
    `Status: ${paymentStatus}`,
    `Submitted: ${submittedAt}`,
    duplicateWarning ? `WARNING: Identical receipt fingerprint detected!` : null,
    "",
    `Items:`,
    itemsText || "• (See order record)",
  ]
    .filter((line) => line !== null)
    .join("\n");
}

/**
 * Build inline keyboard markup for the Private Payment Admin Bot.
 */
export function buildAdminPaymentInlineKeyboard({ orderId, submissionId }) {
  return {
    inline_keyboard: [
      [
        {
          text: "Approve Payment",
          callback_data: `pay:approve:${orderId}:${submissionId}`,
        },
      ],
      [
        {
          text: "Reject Payment",
          callback_data: `pay:reject:${orderId}:${submissionId}`,
        },
        {
          text: "Request Recheck",
          callback_data: `pay:recheck:${orderId}:${submissionId}`,
        },
      ],
    ],
  };
}

/**
 * Phase 5 Integration Stub: send uploaded receipt photo to Private Payment Admin Bot.
 * Does NOT make external network calls in demo mode when env vars are missing.
 */
export async function sendReceiptToPaymentAdminBot(payload) {
  const token = process.env.TELEGRAM_PAYMENT_BOT_TOKEN;
  const adminChatId = process.env.TELEGRAM_PAYMENT_ADMIN_CHAT_ID;
  if (!token || !adminChatId) {
    return {
      sent: false,
      mode: "demo",
      reason: "TELEGRAM_PAYMENT_BOT_TOKEN or TELEGRAM_PAYMENT_ADMIN_CHAT_ID not configured",
      captionPreview: buildAdminReceiptCaption(payload),
      replyMarkupPreview: buildAdminPaymentInlineKeyboard(payload),
    };
  }

  // Phase 5: POST multipart/form-data to https://api.telegram.org/bot${token}/sendPhoto
  return {
    sent: false,
    mode: "phase5_pending",
    reason: "Connect Supabase private bucket `payment-receipts` before enabling live bot dispatch.",
  };
}
