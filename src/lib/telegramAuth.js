import crypto from "crypto";

/**
 * Phase 2 Server-Side Telegram WebApp `initData` HMAC-SHA256 Validation Helper.
 *
 * Follows the official Telegram specification:
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 *
 * NOT active in Phase 1 (no TELEGRAM_BOT_TOKEN required yet).
 */
export function validateTelegramInitData(initData, botToken) {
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

    return { valid: true, user, authDate };
  } catch (error) {
    return {
      valid: false,
      reason: error instanceof Error ? error.message : "Invalid initData payload",
    };
  }
}
