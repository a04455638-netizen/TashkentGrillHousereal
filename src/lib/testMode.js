import sharp from "sharp";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getAuthorizedPaymentAdminIds } from "@/lib/telegramPaymentBot";

export function parseCsvList(raw) {
  return String(raw || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Load owner-controlled Test Mode configuration from `public.payment_settings`.
 * Gracefully returns disabled if migration 0005 hasn't been executed yet.
 */
export async function getPaymentTestModeConfig() {
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return { enabled: false, testerTelegramIds: [], testerEmails: [], isConfigured: false };
  }

  const { data, error } = await admin
    .from("payment_settings")
    .select("is_configured, test_mode_enabled, test_mode_tester_telegram_ids, test_mode_tester_emails")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) {
    return { enabled: false, testerTelegramIds: [], testerEmails: [], isConfigured: false };
  }

  const envAdminIds = getAuthorizedPaymentAdminIds();
  const customTgIds = parseCsvList(data.test_mode_tester_telegram_ids).filter((id) => /^\d+$/.test(id));
  const testerEmails = parseCsvList(data.test_mode_tester_emails).map((e) => e.toLowerCase());

  return {
    enabled: Boolean(data.test_mode_enabled),
    isConfigured: Boolean(data.is_configured),
    testerTelegramIds: Array.from(new Set([...envAdminIds, ...customTgIds])),
    testerEmails,
  };
}

/**
 * Strict server-side check: requester is permitted to use Test Payment Mode.
 * Never trusts client-only flags.
 */
export function isAuthorizedTester({ config, adminSession = null, telegramUser = null }) {
  if (!config?.enabled) return false;

  // 1. Authenticated Web Admin (owner / manager / developer)
  if (adminSession?.admin?.is_active && ["owner", "manager", "developer"].includes(adminSession.role)) {
    return true;
  }

  // 2. Signed Web Admin email listed in tester allowlist
  const email = adminSession?.user?.email?.toLowerCase();
  if (email && config.testerEmails.includes(email)) {
    return true;
  }

  // 3. HMAC-verified Telegram user ID listed in admin IDs or tester allowlist
  const tgId = telegramUser?.id ? String(telegramUser.id) : null;
  if (tgId && config.testerTelegramIds.includes(tgId)) {
    return true;
  }

  return false;
}

/**
 * Generate an unmistakably watermarked TEST RECEIPT PNG image buffer using `sharp`.
 * Proves the receipt is synthetic and never represents real bank funds.
 */
export async function generateTestReceiptPngBuffer({
  orderNumber,
  amountFormatted,
  testerLabel = "Authorized Tester",
  timestamp = new Date().toISOString(),
}) {
  const safeOrder = String(orderNumber || "TEST").replace(/[<>&"']/g, "");
  const safeAmt = String(amountFormatted || "$0.00").replace(/[<>&"']/g, "");
  const safeTester = String(testerLabel || "Authorized Tester").replace(/[<>&"']/g, "").slice(0, 40);
  const safeTime = String(timestamp).replace(/[<>&"']/g, "");

  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
    <rect width="800" height="600" fill="#171717"/>
    <rect x="24" y="24" width="752" height="552" rx="28" fill="#22201d" stroke="#E97824" stroke-width="4" stroke-dasharray="14 10"/>
    <rect x="200" y="56" width="400" height="54" rx="27" fill="#E97824"/>
    <text x="400" y="92" font-family="Arial, sans-serif" font-size="24" font-weight="bold" fill="#FFFFFF" text-anchor="middle" letter-spacing="3">TEST RECEIPT</text>
    <text x="400" y="168" font-family="Arial, sans-serif" font-size="28" font-weight="bold" fill="#C6A267" text-anchor="middle">TASHKENT GRILL HOUSE</text>
    <text x="400" y="204" font-family="Arial, sans-serif" font-size="18" fill="#F8F3EA" text-anchor="middle">NO REAL PAYMENT — SIMULATION ONLY</text>
    <line x1="90" y1="238" x2="710" y2="238" stroke="#C6A267" stroke-opacity="0.35" stroke-width="2"/>
    <text x="110" y="294" font-family="Arial, sans-serif" font-size="20" fill="#a89f93">Order Number:</text>
    <text x="690" y="294" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="#F8F3EA" text-anchor="end">#${safeOrder}</text>
    <text x="110" y="346" font-family="Arial, sans-serif" font-size="20" fill="#a89f93">Simulated Total:</text>
    <text x="690" y="346" font-family="Arial, sans-serif" font-size="26" font-weight="bold" fill="#E97824" text-anchor="end">${safeAmt} USD</text>
    <text x="110" y="398" font-family="Arial, sans-serif" font-size="20" fill="#a89f93">Fulfillment:</text>
    <text x="690" y="398" font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="#F8F3EA" text-anchor="end">PICKUP ONLY</text>
    <text x="110" y="450" font-family="Arial, sans-serif" font-size="20" fill="#a89f93">Tester:</text>
    <text x="690" y="450" font-family="Arial, sans-serif" font-size="18" fill="#d4cbc0" text-anchor="end">${safeTester}</text>
    <text x="400" y="512" font-family="Arial, sans-serif" font-size="15" fill="#9e9589" text-anchor="middle">${safeTime}</text>
    <text x="400" y="548" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="#E97824" text-anchor="middle">EXCLUDED FROM REAL REVENUE &amp; REAL KITCHEN</text>
  </svg>`;

  return sharp(Buffer.from(svg)).png().toBuffer();
}
