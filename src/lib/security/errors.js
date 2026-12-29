/**
 * Redact sensitive values before logging and prevent internal exception
 * messages (SQL schema, keys, stack traces) from leaking to customers.
 */
export function redactSensitive(input) {
  let out = String(input || "");
  out = out.replace(/bot\d+:[A-Za-z0-9_-]{20,}/g, "bot[REDACTED]");
  out = out.replace(/sb_secret_[A-Za-z0-9_-]+/g, "sb_secret_[REDACTED]");
  out = out.replace(/eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/g, "[JWT_REDACTED]");
  return out;
}

export function safePublicError(error, fallback = "Something went wrong. Please try again.") {
  if (error) {
    // Log redacted diagnostic message server-side only
    console.error("[TGH]", redactSensitive(error instanceof Error ? error.message : error));
  }
  return fallback;
}

/**
 * Only permit relative app paths (single leading `/`) or HTTPS image URLs.
 * Rejects `javascript:`, `data:`, `vbscript:`, protocol-relative `//`, etc.
 */
export function isSafeImageUrl(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}
