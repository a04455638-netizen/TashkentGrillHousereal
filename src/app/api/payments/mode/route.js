import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/auth";
import { validateTelegramInitData } from "@/lib/telegramAuth";
import { getPaymentTestModeConfig, isAuthorizedTester } from "@/lib/testMode";
import { checkRateLimit } from "@/lib/security/rateLimit";

/**
 * Returns safe payment mode flags for the checkout/payment UI.
 * Never exposes tester IDs, tester emails, or private bank credentials.
 */
export async function POST(request) {
  const rl = checkRateLimit(request, { keyPrefix: "pay-mode", limit: 40, windowMs: 60_000 });
  if (!rl.allowed) return rl.response;

  const body = await request.json().catch(() => ({}));
  const config = await getPaymentTestModeConfig();
  const adminSession = await getAdminSession().catch(() => null);

  let telegramUser = null;
  const initData = String(body?.telegramInitData || "").trim();
  if (initData && process.env.TELEGRAM_CUSTOMER_BOT_TOKEN) {
    const check = validateTelegramInitData(initData, process.env.TELEGRAM_CUSTOMER_BOT_TOKEN);
    if (check.valid && check.user?.id) {
      telegramUser = check.user;
    }
  }

  const canSimulate = isAuthorizedTester({ config, adminSession, telegramUser });

  return NextResponse.json({
    ok: true,
    testModeEnabled: config.enabled,
    canSimulate,
    isLivePaymentConfigured: config.isConfigured,
  });
}

export async function GET(request) {
  const rl = checkRateLimit(request, { keyPrefix: "pay-mode", limit: 40, windowMs: 60_000 });
  if (!rl.allowed) return rl.response;

  const config = await getPaymentTestModeConfig();
  const adminSession = await getAdminSession().catch(() => null);
  const canSimulate = isAuthorizedTester({ config, adminSession });

  return NextResponse.json({
    ok: true,
    testModeEnabled: config.enabled,
    canSimulate,
    isLivePaymentConfigured: config.isConfigured,
  });
}
