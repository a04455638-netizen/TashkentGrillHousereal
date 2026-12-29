import { NextResponse } from "next/server";
import { isSupabaseAdminConfigured, isSupabasePublicConfigured } from "@/lib/supabase/config";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rateLimit";

const CACHE_TTL_MS = 60_000;
let cachedHealth = null;
let cachedAt = 0;

async function tgGet(token, method, params = null) {
  const url = new URL(`https://api.telegram.org/bot${token}/${method}`);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, String(v));
    }
  }
  const res = await fetch(url.toString(), {
    method: "GET",
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  return res.json();
}

function getExpectedBaseUrl() {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "");
  return raw.replace(/\/$/, "");
}

async function checkTelegramBot({
  label,
  token,
  webhookSecret,
  expectedPath,
  requireAdminChat = false,
}) {
  if (!token) {
    return { status: "not_configured", label, detail: "Bot token not configured" };
  }

  try {
    const [me, wh] = await Promise.all([
      tgGet(token, "getMe"),
      tgGet(token, "getWebhookInfo"),
    ]);

    if (!me?.ok) {
      return { status: "critical", label, detail: "Bot authentication failed (getMe)" };
    }

    if (!wh?.ok) {
      return { status: "critical", label, detail: "Unable to query webhook status" };
    }

    const whUrl = wh.result?.url || "";
    const pending = Number(wh.result?.pending_update_count || 0);
    const lastErr = wh.result?.last_error_message || null;
    const expectedBase = getExpectedBaseUrl();
    const expectedUrl = expectedBase ? `${expectedBase}${expectedPath}` : "";

    if (lastErr) {
      return {
        status: "critical",
        label,
        detail: `Webhook delivery error · ${pending} pending`,
      };
    }

    if (!whUrl) {
      return {
        status: "warning",
        label,
        detail: "Bot verified — webhook URL not registered",
      };
    }

    if (!webhookSecret) {
      return {
        status: "warning",
        label,
        detail: "Webhook active — webhook secret missing",
      };
    }

    if (expectedUrl && whUrl !== expectedUrl) {
      return {
        status: "warning",
        label,
        detail: "Webhook registered to a different URL",
      };
    }

    if (requireAdminChat) {
      const adminChatId = (process.env.TELEGRAM_PAYMENT_ADMIN_CHAT_ID || "").trim();
      const adminIds = (process.env.TELEGRAM_PAYMENT_ADMIN_USER_IDS || "")
        .split(",")
        .map((s) => s.trim())
        .filter((s) => /^\d+$/.test(s));

      if (!adminChatId || !/^-?\d+$/.test(adminChatId)) {
        return {
          status: "warning",
          label,
          detail: "Webhook active — admin chat ID missing or invalid",
        };
      }
      if (adminIds.length === 0) {
        return {
          status: "warning",
          label,
          detail: "Webhook active — admin user ID allowlist missing",
        };
      }
      const chatRes = await tgGet(token, "getChat", { chat_id: adminChatId });
      if (!chatRes?.ok) {
        return {
          status: "critical",
          label,
          detail: "Admin chat unreachable by bot",
        };
      }
    }

    if (pending > 10) {
      return {
        status: "warning",
        label,
        detail: `Webhook backlog: ${pending} pending updates`,
      };
    }

    return {
      status: "operational",
      label,
      detail: `Verified · webhook active · ${pending} pending${requireAdminChat ? " · admin chat reachable" : ""}`,
      pendingUpdates: pending,
      webhookActive: true,
    };
  } catch {
    return {
      status: "critical",
      label,
      detail: "Telegram API check timed out or failed",
    };
  }
}

/**
 * External Uptime & System Health Endpoint.
 *
 * Status values:
 * - operational    (Green)  — Actively tested and passing
 * - warning        (Yellow) — Configured, awaiting setup/action or backlog
 * - critical       (Red)    — Real connection, auth, or webhook failure
 * - not_configured (Gray)   — Missing credentials
 *
 * Never leaks tokens, secrets, chat IDs, user IDs, or internal stack traces.
 */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const forceFresh = searchParams.get("fresh") === "1";

  if (forceFresh) {
    const rl = checkRateLimit(request, { keyPrefix: "health-fresh", limit: 6, windowMs: 60_000 });
    if (!rl.allowed) return rl.response;
  }

  if (!forceFresh && cachedHealth && Date.now() - cachedAt < CACHE_TTL_MS) {
    return NextResponse.json(cachedHealth);
  }

  const checkedAt = new Date().toISOString();
  const checks = {
    website: { status: "operational", label: "Website", detail: "HTTP server responding" },
    supabase: { status: "not_configured", label: "Supabase Connection", detail: "Not configured" },
    database: { status: "not_configured", label: "Database Response", detail: "Not tested" },
    storage: { status: "not_configured", label: "Storage Buckets", detail: "Not tested" },
    customerBot: { status: "not_configured", label: "Customer Telegram Bot", detail: "Not configured" },
    paymentBot: { status: "not_configured", label: "Payment Admin Telegram Bot", detail: "Not configured" },
    webhookStorage: { status: "not_configured", label: "Webhook Idempotency DB", detail: "Awaiting DB check" },
    orderProcessing: { status: "not_configured", label: "Order Processing", detail: "Awaiting DB check" },
  };

  // Run Supabase & live Telegram Bot API checks in parallel
  const [customerCheck, paymentCheck] = await Promise.all([
    checkTelegramBot({
      label: "Customer Telegram Bot",
      token: process.env.TELEGRAM_CUSTOMER_BOT_TOKEN,
      webhookSecret: process.env.TELEGRAM_CUSTOMER_WEBHOOK_SECRET,
      expectedPath: "/api/telegram/customer/webhook",
      requireAdminChat: false,
    }),
    checkTelegramBot({
      label: "Payment Admin Telegram Bot",
      token: process.env.TELEGRAM_PAYMENT_BOT_TOKEN,
      webhookSecret: process.env.TELEGRAM_PAYMENT_WEBHOOK_SECRET,
      expectedPath: "/api/telegram/payment/webhook",
      requireAdminChat: true,
    }),
  ]);

  checks.customerBot = customerCheck;
  checks.paymentBot = paymentCheck;

  if (isSupabasePublicConfigured() && isSupabaseAdminConfigured()) {
    const start = Date.now();
    try {
      const admin = createAdminSupabaseClient();
      const [prodRes, bucketsRes, tgUpdRes] = await Promise.all([
        admin.from("products").select("id", { count: "exact", head: true }),
        admin.storage.listBuckets(),
        admin.from("telegram_processed_updates").select("update_id", { count: "exact", head: true }),
      ]);
      const latencyMs = Date.now() - start;

      if (prodRes.error) {
        checks.supabase = { status: "critical", label: "Supabase Connection", detail: "Connection error" };
        checks.database = { status: "critical", label: "Database Response", detail: "Query failed" };
        checks.orderProcessing = { status: "critical", label: "Order Processing", detail: "Unavailable" };
      } else {
        checks.supabase = { status: "operational", label: "Supabase Connection", detail: "Connected" };
        checks.database = {
          status: latencyMs > 1200 ? "warning" : "operational",
          label: "Database Response",
          detail: `${latencyMs}ms`,
          latencyMs,
        };
        checks.orderProcessing = {
          status: "operational",
          label: "Order Processing",
          detail: "Ready",
        };
      }

      if (bucketsRes.error) {
        checks.storage = { status: "critical", label: "Storage Buckets", detail: "Check failed" };
      } else {
        const names = (bucketsRes.data || []).map((b) => b.id);
        const hasBoth = names.includes("food-images") && names.includes("payment-receipts");
        checks.storage = {
          status: hasBoth ? "operational" : "warning",
          label: "Storage Buckets",
          detail: hasBoth ? "Configured & accessible" : "Incomplete configuration",
        };
      }

      if (tgUpdRes.error) {
        checks.webhookStorage = {
          status: "warning",
          label: "Webhook Idempotency DB",
          detail: "Fallback mode (table unavailable)",
        };
      } else {
        checks.webhookStorage = {
          status: "operational",
          label: "Webhook Idempotency DB",
          detail: "Database deduplication active",
        };
      }
    } catch {
      checks.supabase = {
        status: "critical",
        label: "Supabase Connection",
        detail: "Connection error",
      };
    }
  }

  const allCritical = Object.values(checks).some((c) => c.status === "critical");
  const payload = {
    ok: !allCritical,
    checkedAt,
    checks,
  };

  cachedHealth = payload;
  cachedAt = Date.now();

  return NextResponse.json(payload);
}
