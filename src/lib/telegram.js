/**
 * Safe client-side Telegram WebApp helpers.
 * Always guards against SSR and non-Telegram browsers.
 */

export function getTelegramWebApp() {
  if (typeof window === "undefined") return null;
  try {
    return window.Telegram?.WebApp || null;
  } catch {
    return null;
  }
}

export function getFreshTelegramInitData(contextInitData = "") {
  if (contextInitData && typeof contextInitData === "string" && contextInitData.length > 0) {
    return contextInitData;
  }
  const tg = getTelegramWebApp();
  return tg?.initData || "";
}

export function isTelegramEnvironment() {
  const tg = getTelegramWebApp();
  if (!tg) return false;
  return Boolean(tg.initData && tg.initData.length > 0) || Boolean(tg.platform && tg.platform !== "unknown");
}

export function getTelegramUser() {
  const tg = getTelegramWebApp();
  if (!tg?.initDataUnsafe?.user) return null;
  return tg.initDataUnsafe.user;
}

export function applyTelegramThemeColors(tg, isDark) {
  if (!tg) return;
  const headerHex = isDark ? "#171717" : "#F8F3EA";
  const bgHex = isDark ? "#171717" : "#F8F3EA";
  try {
    if (typeof tg.setHeaderColor === "function") {
      tg.setHeaderColor(headerHex);
    }
    if (typeof tg.setBackgroundColor === "function") {
      tg.setBackgroundColor(bgHex);
    }
    if (typeof tg.setBottomBarColor === "function") {
      tg.setBottomBarColor(isDark ? "#1E1E1E" : "#FFFFFF");
    }
  } catch {
    // Older Telegram WebApp clients may not support every color setter.
  }
}

export function syncTelegramViewportVars(tg) {
  if (typeof document === "undefined" || !tg) return;
  const root = document.documentElement;
  try {
    if (tg.viewportHeight) {
      root.style.setProperty("--tg-viewport-height", `${tg.viewportHeight}px`);
    }
    if (tg.viewportStableHeight) {
      root.style.setProperty("--tg-viewport-stable-height", `${tg.viewportStableHeight}px`);
    }
    const safeArea = tg.safeAreaInset;
    if (safeArea) {
      root.style.setProperty("--tg-safe-area-top", `${safeArea.top || 0}px`);
      root.style.setProperty("--tg-safe-area-bottom", `${safeArea.bottom || 0}px`);
      root.style.setProperty("--tg-safe-area-left", `${safeArea.left || 0}px`);
      root.style.setProperty("--tg-safe-area-right", `${safeArea.right || 0}px`);
    }
    const contentSafe = tg.contentSafeAreaInset;
    if (contentSafe) {
      root.style.setProperty("--tg-content-safe-top", `${contentSafe.top || 0}px`);
      root.style.setProperty("--tg-content-safe-bottom", `${contentSafe.bottom || 0}px`);
    }
  } catch {
    // Safe no-op
  }
}

export function triggerHaptic(type = "light") {
  const tg = getTelegramWebApp();
  if (!tg?.HapticFeedback) return;
  try {
    if (type === "success" || type === "warning" || type === "error") {
      tg.HapticFeedback.notificationOccurred(type);
    } else if (type === "selection") {
      tg.HapticFeedback.selectionChanged();
    } else {
      tg.HapticFeedback.impactOccurred(type);
    }
  } catch {
    // Safe no-op
  }
}
