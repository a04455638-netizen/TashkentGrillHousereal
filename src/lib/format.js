/**
 * Format integer USD cents into a display price string.
 * Returns null when price is pending/unverified.
 */
export function formatUSD(priceCents) {
  if (typeof priceCents !== "number" || !Number.isFinite(priceCents)) {
    return null;
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(priceCents / 100);
}

/**
 * Safely clamp cart/product quantity into valid integer bounds (1..99).
 */
export function clampQuantity(value, min = 1, max = 99) {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, Math.floor(num)));
}

/**
 * Safely compute line total in integer cents.
 */
export function calculateLineTotalCents(priceCents, quantity) {
  if (typeof priceCents !== "number" || !Number.isFinite(priceCents)) {
    return 0;
  }
  const safeQty = Math.max(0, Math.floor(Number(quantity) || 0));
  return priceCents * safeQty;
}

/**
 * Safely compute cart subtotal in integer cents.
 */
export function calculateSubtotalCents(items = []) {
  return items.reduce(
    (sum, item) => sum + calculateLineTotalCents(item.priceCents, item.quantity),
    0
  );
}

/**
 * Total item count across cart lines.
 */
export function calculateCartCount(items = []) {
  return items.reduce(
    (sum, item) => sum + Math.max(0, Math.floor(Number(item.quantity) || 0)),
    0
  );
}

/**
 * Format a US phone number input progressively as (XXX) XXX-XXXX.
 */
export function formatUSPhone(input = "") {
  const digits = String(input).replace(/\D/g, "").slice(0, 10);
  if (digits.length === 0) return "";
  if (digits.length <= 3) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

/**
 * Validate a 10-digit US phone number.
 */
export function isValidUSPhone(input = "") {
  const digits = String(input).replace(/\D/g, "");
  return digits.length === 10 || (digits.length === 11 && digits.startsWith("1"));
}

/**
 * Validate a US ZIP code (5 digits or ZIP+4).
 */
export function isValidUSZip(input = "") {
  return /^\d{5}(-\d{4})?$/.test(String(input).trim());
}

/**
 * Return a human-readable label for image provenance tracking.
 */
export function getImageSourceLabel(imageSource) {
  switch (imageSource) {
    case "restaurant":
      return "Restaurant Photo";
    case "ai-generated":
      return "AI Preview Image";
    case "placeholder":
    default:
      return "Menu Placeholder";
  }
}

/**
 * Small helper to join Tailwind class strings cleanly.
 */
export function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}
