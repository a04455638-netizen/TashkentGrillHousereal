/**
 * Resilient, redacted Telegram Bot API HTTP wrapper.
 * - Never prints or logs bot tokens or secret headers.
 * - Supports automatic retry for transient 429/5xx responses.
 */

const TELEGRAM_API_BASE = "https://api.telegram.org";

function redact(text, token) {
  let out = String(text || "");
  if (token) out = out.replaceAll(token, "[REDACTED_TOKEN]");
  return out;
}

export async function callTelegramApi(token, method, payload = null, { isFormData = false, retries = 1 } = {}) {
  if (!token) {
    return { ok: false, error: "Bot token not configured." };
  }

  const url = `${TELEGRAM_API_BASE}/bot${token}/${method}`;
  let attempt = 0;

  while (attempt <= retries) {
    attempt += 1;
    try {
      const options = { method: "POST" };
      if (isFormData) {
        options.body = payload;
      } else if (payload) {
        options.headers = { "Content-Type": "application/json" };
        options.body = JSON.stringify(payload);
      }

      const res = await fetch(url, options);
      const data = await res.json().catch(() => ({ ok: false, description: "Invalid JSON from Telegram" }));

      if (data.ok) {
        return { ok: true, result: data.result };
      }

      // Retry once on transient Telegram rate limit / server error
      if ((res.status === 429 || res.status >= 500) && attempt <= retries) {
        const waitMs = Math.min(2000, ((data?.parameters?.retry_after || 1) * 1000));
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }

      return {
        ok: false,
        errorCode: data.error_code || res.status,
        error: redact(data.description || `Telegram API error ${res.status}`, token),
      };
    } catch (err) {
      if (attempt <= retries) {
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }
      return {
        ok: false,
        error: redact(err instanceof Error ? err.message : "Network error calling Telegram", token),
      };
    }
  }

  return { ok: false, error: "Telegram request exhausted retries." };
}

export async function sendTelegramMessage(token, { chatId, text, replyMarkup, parseMode = null }) {
  const payload = {
    chat_id: chatId,
    text,
    disable_web_page_preview: true,
  };
  if (replyMarkup) payload.reply_markup = replyMarkup;
  if (parseMode) payload.parse_mode = parseMode;
  return callTelegramApi(token, "sendMessage", payload);
}

export async function sendTelegramPhotoBuffer(
  token,
  { chatId, buffer, filename = "image.jpg", mimeType = "image/jpeg", caption = "", replyMarkup = null }
) {
  const fd = new FormData();
  fd.append("chat_id", String(chatId));
  fd.append("photo", new Blob([new Uint8Array(buffer)], { type: mimeType }), filename);
  if (caption) fd.append("caption", caption.slice(0, 1024));
  if (replyMarkup) fd.append("reply_markup", JSON.stringify(replyMarkup));
  return callTelegramApi(token, "sendPhoto", fd, { isFormData: true });
}

export async function sendTelegramPhotoUrl(
  token,
  { chatId, photoUrl, caption = "", replyMarkup = null }
) {
  const payload = {
    chat_id: chatId,
    photo: photoUrl,
    caption: caption.slice(0, 1024),
  };
  if (replyMarkup) payload.reply_markup = replyMarkup;
  return callTelegramApi(token, "sendPhoto", payload);
}

export async function editTelegramMessageText(token, { chatId, messageId, text, replyMarkup = null }) {
  const payload = {
    chat_id: chatId,
    message_id: messageId,
    text,
  };
  if (replyMarkup !== null) payload.reply_markup = replyMarkup;
  return callTelegramApi(token, "editMessageText", payload);
}

export async function editTelegramMessageCaption(token, { chatId, messageId, caption, replyMarkup = null }) {
  const payload = {
    chat_id: chatId,
    message_id: messageId,
    caption: String(caption || "").slice(0, 1024),
  };
  if (replyMarkup !== null) payload.reply_markup = replyMarkup;
  return callTelegramApi(token, "editMessageCaption", payload);
}

export async function editTelegramReplyMarkup(token, { chatId, messageId, replyMarkup }) {
  return callTelegramApi(token, "editMessageReplyMarkup", {
    chat_id: chatId,
    message_id: messageId,
    reply_markup: replyMarkup,
  });
}

export async function answerTelegramCallback(token, { callbackQueryId, text = "", showAlert = false }) {
  return callTelegramApi(token, "answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text: text.slice(0, 200),
    show_alert: Boolean(showAlert),
  });
}

export async function getTelegramBotMe(token) {
  return callTelegramApi(token, "getMe", null, { retries: 0 });
}

export async function getTelegramWebhookInfo(token) {
  return callTelegramApi(token, "getWebhookInfo", null, { retries: 0 });
}
