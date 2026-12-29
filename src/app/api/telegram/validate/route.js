import { NextResponse } from "next/server";
import { validateTelegramInitData } from "@/lib/telegramAuth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { normalizeLocale } from "@/lib/telegram/i18n";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { safePublicError } from "@/lib/security/errors";

const MAX_AUTH_AGE_SECONDS = 86400; // 24 hours

/**
 * Server-Side Telegram WebApp `initData` Validation & Customer Sync.
 *
 * Security:
 * - Verifies HMAC-SHA256 signature using TELEGRAM_CUSTOMER_BOT_TOKEN.
 * - Rejects stale initData older than 24h.
 * - Never trusts unverified client user payloads.
 * - Creates or updates the matching `public.customers` row.
 */
export async function POST(request) {
  const rl = checkRateLimit(request, { keyPrefix: "tg-auth", limit: 20, windowMs: 60_000 });
  if (!rl.allowed) return rl.response;

  try {
    const body = await request.json();
    const initData = String(body?.initData || "").trim();
    const token = process.env.TELEGRAM_CUSTOMER_BOT_TOKEN;

    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Customer Telegram bot token not configured." },
        { status: 503 }
      );
    }

    const result = validateTelegramInitData(initData, token);
    if (!result.valid || !result.user?.id) {
      return NextResponse.json(
        { ok: false, error: result.reason || "Invalid Telegram initData." },
        { status: 401 }
      );
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (result.authDate && nowSec - result.authDate > MAX_AUTH_AGE_SECONDS) {
      return NextResponse.json(
        { ok: false, error: "Telegram session expired. Re-open the Mini App." },
        { status: 401 }
      );
    }

    const admin = createAdminSupabaseClient();
    if (!admin) {
      return NextResponse.json({
        ok: true,
        verified: true,
        customer: null,
        telegramUser: {
          id: result.user.id,
          first_name: result.user.first_name || "",
          last_name: result.user.last_name || "",
          username: result.user.username || null,
        },
      });
    }

    const fullName =
      [result.user.first_name, result.user.last_name].filter(Boolean).join(" ").trim() || null;
    const locale = normalizeLocale(result.user.language_code);

    // Check existing record to avoid overwriting a user-chosen language
    const { data: existing } = await admin
      .from("customers")
      .select("id, preferred_locale, phone, full_name")
      .eq("telegram_user_id", result.user.id)
      .maybeSingle();

    const { data: customer, error } = await admin
      .from("customers")
      .upsert(
        {
          telegram_user_id: result.user.id,
          telegram_username: result.user.username || null,
          full_name: existing?.full_name || fullName,
          preferred_locale: existing?.preferred_locale || locale,
        },
        { onConflict: "telegram_user_id" }
      )
      .select("id, telegram_user_id, telegram_username, full_name, phone, preferred_locale")
      .single();

    if (error) {
      return NextResponse.json(
        { ok: false, error: safePublicError(error, "Unable to sync customer profile.") },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      verified: true,
      customer,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: safePublicError(err, "Unable to verify session.") },
      { status: 500 }
    );
  }
}
