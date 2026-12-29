import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { verifyTelegramWebhookSecret } from "@/lib/telegramPaymentBot";
import { claimTelegramUpdate } from "@/lib/telegram/idempotency";
import {
  answerTelegramCallback,
  sendTelegramMessage,
  sendTelegramPhotoBuffer,
  sendTelegramPhotoUrl,
} from "@/lib/telegram/botApi";
import { BOT_TEXT, formatBotStatus, normalizeLocale } from "@/lib/telegram/i18n";
import { formatUSD } from "@/lib/format";
import { safePublicError } from "@/lib/security/errors";

function getMiniAppUrl(subpath = "/menu") {
  const base =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://tashkentgrillhouse.example";
  return `${base.replace(/\/$/, "")}${subpath}`;
}

function buildMainKeyboard(locale) {
  const t = BOT_TEXT[normalizeLocale(locale)];
  const miniAppUrl = getMiniAppUrl("/menu");
  const ordersUrl = getMiniAppUrl("/orders");
  const isHttps = miniAppUrl.startsWith("https://");

  return {
    inline_keyboard: [
      [
        isHttps
          ? { text: t.btnOpenMenu, web_app: { url: miniAppUrl } }
          : { text: t.btnOpenMenu, callback_data: "cust:menu" },
      ],
      [
        isHttps
          ? { text: t.btnMyOrders, web_app: { url: ordersUrl } }
          : { text: t.btnMyOrders, callback_data: "cust:orders" },
      ],
      [
        { text: t.btnContact, callback_data: "cust:contact" },
        { text: t.btnLanguage, callback_data: "cust:lang" },
      ],
    ],
  };
}

function buildLanguageKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: "🇺🇸 English", callback_data: "cust:setlang:en" },
        { text: "🇺🇿 Oʻzbekcha", callback_data: "cust:setlang:uz" },
        { text: "🇷🇺 Русский", callback_data: "cust:setlang:ru" },
      ],
    ],
  };
}

async function getOrSyncCustomerLocale(tgUser) {
  if (!tgUser?.id) return "en";
  const admin = createAdminSupabaseClient();
  if (!admin) return normalizeLocale(tgUser.language_code);

  const { data: existing } = await admin
    .from("customers")
    .select("id, preferred_locale")
    .eq("telegram_user_id", tgUser.id)
    .maybeSingle();

  if (existing) return normalizeLocale(existing.preferred_locale);

  const locale = normalizeLocale(tgUser.language_code);
  const fullName = [tgUser.first_name, tgUser.last_name].filter(Boolean).join(" ").trim() || null;

  await admin.from("customers").upsert(
    {
      telegram_user_id: tgUser.id,
      telegram_username: tgUser.username || null,
      full_name: fullName,
      preferred_locale: locale,
    },
    { onConflict: "telegram_user_id" }
  );

  return locale;
}

async function sendOrdersList(token, chatId, tgUserId, locale) {
  const t = BOT_TEXT[normalizeLocale(locale)];
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return sendTelegramMessage(token, { chatId, text: t.noOrders });
  }

  const { data: customer } = await admin
    .from("customers")
    .select("id")
    .eq("telegram_user_id", tgUserId)
    .maybeSingle();

  if (!customer) {
    return sendTelegramMessage(token, { chatId, text: t.noOrders });
  }

  const { data: orders } = await admin
    .from("orders")
    .select("order_number, status, payment_status, total_cents, fulfillment_type, is_test")
    .eq("customer_id", customer.id)
    .order("created_at", { ascending: false })
    .limit(5);

  if (!orders || orders.length === 0) {
    return sendTelegramMessage(token, { chatId, text: t.noOrders });
  }

  const lines = orders.map(
    (o) =>
      `• ${o.is_test ? "🧪 [TEST] " : ""}#${o.order_number} — ${formatUSD(o.total_cents) || "$0.00"} (${formatBotStatus(o.status, locale)} / ${formatBotStatus(o.payment_status, locale)})`
  );
  return sendTelegramMessage(token, {
    chatId,
    text: `${t.ordersHeader}\n\n${lines.join("\n")}`,
    replyMarkup: buildMainKeyboard(locale),
  });
}

async function sendWelcome(token, chatId, locale) {
  const t = BOT_TEXT[normalizeLocale(locale)];
  const caption = `${t.welcomeTitle}\n\n${t.welcomeBody}`;
  const replyMarkup = buildMainKeyboard(locale);

  try {
    const logoPath = path.join(process.cwd(), "public", "images", "brand", "tashkent-logo.png");
    if (fs.existsSync(logoPath)) {
      const buffer = fs.readFileSync(logoPath);
      const photoRes = await sendTelegramPhotoBuffer(token, {
        chatId,
        buffer,
        filename: "tashkent-logo.png",
        mimeType: "image/png",
        caption,
        replyMarkup,
      });
      if (photoRes.ok) return photoRes;
    }

    const logoUrl = getMiniAppUrl("/images/brand/tashkent-logo.png");
    if (logoUrl.startsWith("https://") && !logoUrl.includes(".example")) {
      const urlRes = await sendTelegramPhotoUrl(token, {
        chatId,
        photoUrl: logoUrl,
        caption,
        replyMarkup,
      });
      if (urlRes.ok) return urlRes;
    }
  } catch {
    // Fallback to clean text welcome if logo photo fails
  }

  return sendTelegramMessage(token, { chatId, text: caption, replyMarkup });
}

/**
 * BOT 1 — Customer Telegram Mini App Webhook
 * Endpoint: POST /api/telegram/customer/webhook
 */
export async function POST(request) {
  const expectedSecret = process.env.TELEGRAM_CUSTOMER_WEBHOOK_SECRET;
  const headerSecret = request.headers.get("x-telegram-bot-api-secret-token");

  if (!expectedSecret || !process.env.TELEGRAM_CUSTOMER_BOT_TOKEN) {
    return NextResponse.json(
      { ok: false, error: "Customer bot credentials not configured." },
      { status: 503 }
    );
  }

  if (!verifyTelegramWebhookSecret(headerSecret, expectedSecret)) {
    return NextResponse.json({ ok: false, error: "Invalid webhook secret." }, { status: 401 });
  }

  const token = process.env.TELEGRAM_CUSTOMER_BOT_TOKEN;

  try {
    const update = await request.json();
    const isFresh = await claimTelegramUpdate(
      "customer",
      update?.update_id,
      update?.callback_query ? "callback" : "message"
    );
    if (!isFresh) {
      return NextResponse.json({ ok: true, duplicate: true });
    }

    // ─── Callback Queries ─────────────────────────────────────────────────────
    if (update?.callback_query) {
      const cb = update.callback_query;
      const chatId = cb.message?.chat?.id;
      const data = String(cb.data || "");

      if (data.startsWith("cust:setlang:")) {
        const nextLoc = normalizeLocale(data.split(":")[2]);
        const admin = createAdminSupabaseClient();
        if (admin && cb.from?.id) {
          await admin.from("customers").upsert(
            {
              telegram_user_id: cb.from.id,
              telegram_username: cb.from.username || null,
              full_name: [cb.from.first_name, cb.from.last_name].filter(Boolean).join(" ").trim() || null,
              preferred_locale: nextLoc,
            },
            { onConflict: "telegram_user_id" }
          );
        }
        await answerTelegramCallback(token, {
          callbackQueryId: cb.id,
          text: BOT_TEXT[nextLoc].languageSaved,
        });
        if (chatId) await sendWelcome(token, chatId, nextLoc);
        return NextResponse.json({ ok: true });
      }

      const locale = await getOrSyncCustomerLocale(cb.from);
      const t = BOT_TEXT[locale];
      await answerTelegramCallback(token, { callbackQueryId: cb.id });

      if (!chatId) return NextResponse.json({ ok: true });

      if (data === "cust:contact") {
        await sendTelegramMessage(token, { chatId, text: t.contactBody, replyMarkup: buildMainKeyboard(locale) });
      } else if (data === "cust:lang") {
        await sendTelegramMessage(token, { chatId, text: t.chooseLanguage, replyMarkup: buildLanguageKeyboard() });
      } else if (data === "cust:orders") {
        await sendOrdersList(token, chatId, cb.from.id, locale);
      } else if (data === "cust:menu") {
        await sendTelegramMessage(token, {
          chatId,
          text: `${t.menuPrompt}\n${getMiniAppUrl("/menu")}`,
        });
      }
      return NextResponse.json({ ok: true });
    }

    // ─── Text Commands ────────────────────────────────────────────────────────
    const msg = update?.message;
    if (!msg?.chat?.id) return NextResponse.json({ ok: true });

    const chatId = msg.chat.id;
    const text = String(msg.text || "").trim();
    const cmd = text.split(/\s+/)[0].split("@")[0].toLowerCase();
    const locale = await getOrSyncCustomerLocale(msg.from);
    const t = BOT_TEXT[locale];

    if (cmd === "/start") {
      await sendWelcome(token, chatId, locale);
    } else if (cmd === "/menu") {
      const menuUrl = getMiniAppUrl("/menu");
      await sendTelegramMessage(token, {
        chatId,
        text: menuUrl.startsWith("https://") ? t.menuPrompt : `${t.menuPrompt}\n${menuUrl}`,
        replyMarkup: buildMainKeyboard(locale),
      });
    } else if (cmd === "/orders") {
      await sendOrdersList(token, chatId, msg.from.id, locale);
    } else if (cmd === "/contact") {
      await sendTelegramMessage(token, { chatId, text: t.contactBody, replyMarkup: buildMainKeyboard(locale) });
    } else if (cmd === "/language") {
      await sendTelegramMessage(token, { chatId, text: t.chooseLanguage, replyMarkup: buildLanguageKeyboard() });
    } else if (cmd === "/help") {
      await sendTelegramMessage(token, { chatId, text: t.helpBody, replyMarkup: buildMainKeyboard(locale) });
    } else {
      await sendWelcome(token, chatId, locale);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: safePublicError(err, "Webhook error") },
      { status: 500 }
    );
  }
}
