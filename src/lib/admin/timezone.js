export const RESTAURANT_TIMEZONE = "America/Chicago";

/**
 * Format an ISO timestamp in America/Chicago timezone cleanly for display.
 */
export function formatChicagoDateTime(isoString) {
  if (!isoString) return "—";
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: RESTAURANT_TIMEZONE,
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(isoString));
  } catch {
    return String(isoString);
  }
}

/**
 * Return YYYY-MM-DD key in America/Chicago timezone.
 */
export function getChicagoDateKey(dateInput = new Date()) {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: RESTAURANT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

export function isSameChicagoDay(isoString, refDate = new Date()) {
  if (!isoString) return false;
  return getChicagoDateKey(isoString) === getChicagoDateKey(refDate);
}

export function isWithinLastDays(isoString, days) {
  if (!isoString) return false;
  const ts = new Date(isoString).getTime();
  if (!Number.isFinite(ts)) return false;
  return Date.now() - ts <= days * 24 * 60 * 60 * 1000;
}
