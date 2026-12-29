import crypto from "crypto";

const DEFAULT_MAX_AUTH_AGE_SECONDS = 86400; // 24 hours
const MAX_FUTURE_SKEW_SECONDS = 60;

/**
 * Server-Side Telegram WebApp `initData` HMAC-SHA256 Validation Helper.
 *
 * Follows the official Telegram specification:
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 *
 * Enforces replay protection via `auth_date` freshness on every caller.
 */
export function validateTelegramInitData(
  initData,
  botToken,
  { maxAgeSeconds = DEFAULT_MAX_AUTH_AGE_SECONDS } = {}
) {
  if (!initData || typeof initData !== "string") {
    return { valid: false, reason: "Missing initData string" };
  }
  if (!botToken || typeof botToken !== "string") {
    return { valid: false, reason: "Server bot token not configured" };
  }

  try {
    const params = new URLSearchParams(initData);
    const hash = params.get("hash");
    if (!hash) {
      return { valid: false, reason: "Missing hash field in initData" };
    }

    params.delete("hash");
    const dataCheckString = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => `${key}=${value}`)
      .join("\n");

    const secretKey = crypto
      .createHmac("sha256", "WebAppData")
      .update(botToken)
      .digest();

    const calculatedHash = crypto
      .createHmac("sha256", secretKey)
      .update(dataCheckString)
      .digest("hex");

    const hashBuf = Buffer.from(hash, "hex");
    const calcBuf = Buffer.from(calculatedHash, "hex");
    const matches =
      hashBuf.length === calcBuf.length &&
      crypto.timingSafeEqual(hashBuf, calcBuf);

    if (!matches) {
      return { valid: false, reason: "Signature verification failed" };
    }

    const userRaw = params.get("user");
    const user = userRaw ? JSON.parse(userRaw) : null;
    const authDate = Number(params.get("auth_date") || 0);

    if (!Number.isFinite(authDate) || authDate <= 0) {
      return { valid: false, reason: "Missing or invalid auth_date in initData" };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (authDate > nowSec + MAX_FUTURE_SKEW_SECONDS) {
      return { valid: false, reason: "Invalid future auth_date in initData" };
    }
    if (maxAgeSeconds > 0 && nowSec - authDate > maxAgeSeconds) {
      return { valid: false, reason: "Telegram session expired. Re-open the Mini App." };
    }

    return { valid: true, user, authDate };
  } catch (error) {
    return {
      valid: false,
      reason: error instanceof Error ? error.message : "Invalid initData payload",
    };
  }
}
