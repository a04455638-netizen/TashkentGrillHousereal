/**
 * Secure Telegram Webhook Registration Script (for HTTPS production deployment).
 *
 * Usage:
 *   node scripts/register-telegram-webhooks.mjs --info
 *   node scripts/register-telegram-webhooks.mjs --base-url https://your-domain.com --dry-run
 *   node scripts/register-telegram-webhooks.mjs --base-url https://your-domain.com
 *
 * Security rules:
 * - Reads secrets strictly from `.env.local` (or process.env).
 * - Never prints bot tokens or webhook secrets.
 * - Refuses non-HTTPS URLs.
 */

import fs from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  const env = { ...process.env };
  if (!fs.existsSync(envPath)) return env;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !env[m[1]]) {
      env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
    }
  }
  return env;
}

const args = process.argv.slice(2);
const isInfo = args.includes("--info");
const isDryRun = args.includes("--dry-run");
const baseUrlIdx = args.indexOf("--base-url");
const baseUrl = baseUrlIdx >= 0 ? String(args[baseUrlIdx + 1] || "").replace(/\/$/, "") : "";

const env = loadEnvLocal();

const CUSTOMER_COMMANDS = [
  { command: "start", description: "Welcome & Open Menu" },
  { command: "menu", description: "Browse dishes & order" },
  { command: "orders", description: "View your recent orders" },
  { command: "contact", description: "Restaurant address & info" },
  { command: "language", description: "Change language (EN/UZ/RU)" },
  { command: "help", description: "Help & commands" },
];

const PAYMENT_ADMIN_COMMANDS = [
  { command: "start", description: "Admin bot overview" },
  { command: "pending", description: "Payments awaiting review" },
  { command: "orders", description: "Active paid orders" },
  { command: "payments", description: "Recent payments" },
  { command: "today", description: "Today's summary" },
  { command: "revenue", description: "Approved revenue" },
  { command: "status", description: "Database & system status" },
  { command: "help", description: "Show admin commands" },
];

async function tgCall(token, method, body = null) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

if (isInfo) {
  for (const [label, token] of [
    ["BOT 1 (Customer)", env.TELEGRAM_CUSTOMER_BOT_TOKEN],
    ["BOT 2 (Payment Admin)", env.TELEGRAM_PAYMENT_BOT_TOKEN],
  ]) {
    if (!token) {
      console.log(`${label}: MISSING TOKEN`);
      continue;
    }
    const me = await tgCall(token, "getMe");
    const wh = await tgCall(token, "getWebhookInfo");
    console.log(`${label}:`, {
      ok: me.ok,
      username: me.result?.username ? `@${me.result.username}` : null,
      webhookUrl: wh.result?.url || "(none set)",
      pendingUpdates: wh.result?.pending_update_count ?? 0,
      lastError: wh.result?.last_error_message || null,
    });
  }
  process.exit(0);
}

if (!baseUrl || !baseUrl.startsWith("https://")) {
  console.error("Error: Provide an HTTPS URL via --base-url https://your-domain.com");
  process.exit(1);
}

const bots = [
  {
    label: "BOT 1 (Customer)",
    token: env.TELEGRAM_CUSTOMER_BOT_TOKEN,
    secret: env.TELEGRAM_CUSTOMER_WEBHOOK_SECRET,
    webhookUrl: `${baseUrl}/api/telegram/customer/webhook`,
    commands: CUSTOMER_COMMANDS,
  },
  {
    label: "BOT 2 (Payment Admin)",
    token: env.TELEGRAM_PAYMENT_BOT_TOKEN,
    secret: env.TELEGRAM_PAYMENT_WEBHOOK_SECRET,
    webhookUrl: `${baseUrl}/api/telegram/payment/webhook`,
    commands: PAYMENT_ADMIN_COMMANDS,
  },
];

for (const bot of bots) {
  if (!bot.token || !bot.secret) {
    console.error(`${bot.label}: Missing token or webhook secret in environment.`);
    process.exit(1);
  }
  if (isDryRun) {
    console.log(`[DRY RUN] ${bot.label} -> setWebhook(${bot.webhookUrl}) + setMyCommands(${bot.commands.length})`);
    continue;
  }

  const whRes = await tgCall(bot.token, "setWebhook", {
    url: bot.webhookUrl,
    secret_token: bot.secret,
    allowed_updates: ["message", "callback_query"],
  });
  const cmdRes = await tgCall(bot.token, "setMyCommands", { commands: bot.commands });
  console.log(`${bot.label}:`, {
    webhookSet: whRes.ok,
    webhookDesc: whRes.description || "OK",
    commandsSet: cmdRes.ok,
  });
}
