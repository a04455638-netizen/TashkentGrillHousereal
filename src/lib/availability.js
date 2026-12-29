/**
 * Single-source-of-truth Restaurant Ordering Availability helper.
 *
 * Reads `ordering_status` and `fulfillment` from `public.restaurant_settings`.
 * Supports both legacy seeded `fulfillment.pickup.enabled` and Admin Settings
 * `fulfillment.pickupEnabled`.
 */

export const AVAILABILITY_MESSAGES = {
  paused: {
    en: "We are temporarily not accepting new orders. Please try again shortly.",
    ru: "Мы временно не принимаем новые заказы. Пожалуйста, попробуйте немного позже.",
    uz: "Yangi buyurtmalar vaqtincha qabul qilinmayapti. Iltimos, birozdan keyin qayta urinib ko‘ring.",
  },
  closed: {
    en: "We are currently closed and not accepting new orders. Please try again shortly.",
    ru: "Ресторан сейчас закрыт и не принимает новые заказы. Пожалуйста, попробуйте немного позже.",
    uz: "Restoran hozir yopiq va yangi buyurtmalar qabul qilinmayapti. Iltimos, birozdan keyin qayta urinib ko‘ring.",
  },
  pickup_disabled: {
    en: "Pickup ordering is temporarily unavailable. Please try again shortly.",
    ru: "Самовывоз временно недоступен. Пожалуйста, попробуйте немного позже.",
    uz: "Olib ketish uchun buyurtmalar vaqtincha mavjud emas. Iltimos, birozdan keyin qayta urinib ko‘ring.",
  },
};

export function getAvailabilityBlockedMessage(reason = "paused", locale = "en") {
  const loc = String(locale || "en").toLowerCase().slice(0, 2);
  const bucket = AVAILABILITY_MESSAGES[reason] || AVAILABILITY_MESSAGES.paused;
  return bucket[loc] || bucket.en;
}

export function normalizeAvailabilityFromSettings(settingsMap = {}) {
  const ord = settingsMap?.ordering_status || {};
  const ful = settingsMap?.fulfillment || {};

  const isOpen = ord.isOpen !== undefined ? Boolean(ord.isOpen) : true;
  const paused = ord.paused !== undefined ? Boolean(ord.paused) : false;

  let pickupEnabled = true;
  if (ful.pickupEnabled !== undefined) {
    pickupEnabled = Boolean(ful.pickupEnabled);
  } else if (ful.pickup && typeof ful.pickup === "object" && ful.pickup.enabled !== undefined) {
    pickupEnabled = Boolean(ful.pickup.enabled);
  }

  let reason = null;
  let canOrder = true;
  if (!isOpen) {
    canOrder = false;
    reason = "closed";
  } else if (paused) {
    canOrder = false;
    reason = "paused";
  } else if (!pickupEnabled) {
    canOrder = false;
    reason = "pickup_disabled";
  }

  return {
    isOpen,
    paused,
    pickupEnabled,
    canOrder,
    reason,
    updatedAt: ord.updatedAt || null,
  };
}

/**
 * Parse a Postgres exception raised by `create_order_with_mode_atomic`
 * into an availability reason code (`paused` | `closed` | `pickup_disabled`).
 */
export function parseAvailabilityErrorReason(message = "") {
  const text = String(message || "");
  if (/RESTAURANT_CLOSED/i.test(text)) return "closed";
  if (/PICKUP_DISABLED/i.test(text)) return "pickup_disabled";
  if (/ORDERING_PAUSED/i.test(text)) return "paused";
  return null;
}
