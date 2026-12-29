"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  applyTelegramThemeColors,
  getTelegramUser,
  getTelegramWebApp,
  isTelegramEnvironment,
  syncTelegramViewportVars,
} from "@/lib/telegram";
import { useTheme } from "@/components/ThemeProvider";

const TelegramContext = createContext({
  isTelegram: false,
  isReady: false,
  user: null,
  customer: null,
  verified: false,
  initData: "",
  platform: null,
  colorScheme: null,
  initDataPresent: false,
  haptic: () => {},
});

export function TelegramProvider({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isDark, mounted } = useTheme();

  const [state, setState] = useState({
    isTelegram: false,
    isReady: false,
    user: null,
    customer: null,
    verified: false,
    initData: "",
    platform: null,
    colorScheme: null,
    initDataPresent: false,
  });

  // Safe client-only Telegram WebApp initialization (with retry if script loads after hydration)
  useEffect(() => {
    let cancelled = false;
    let pollTimer = null;
    let handleViewport = null;
    let boundTg = null;

    const initTelegram = (tg) => {
      if (cancelled) return;
      boundTg = tg;
      const inTelegram = isTelegramEnvironment();
      try {
        tg.ready();
        if (inTelegram && typeof tg.expand === "function") {
          tg.expand();
        }
        syncTelegramViewportVars(tg);
      } catch {
        // Never break normal browser rendering
      }

      handleViewport = () => syncTelegramViewportVars(tg);
      try {
        tg.onEvent?.("viewportChanged", handleViewport);
        tg.onEvent?.("safeAreaChanged", handleViewport);
        tg.onEvent?.("contentSafeAreaChanged", handleViewport);
      } catch {
        // Ignore if event API unsupported
      }

      const rawInitData = tg.initData || "";
      setState({
        isTelegram: inTelegram,
        isReady: true,
        user: inTelegram ? getTelegramUser() : null,
        customer: null,
        verified: false,
        initData: rawInitData,
        platform: tg.platform || null,
        colorScheme: tg.colorScheme || null,
        initDataPresent: Boolean(rawInitData.length > 0),
      });

      // Silently validate HMAC-SHA256 initData on server & sync Supabase customer
      if (inTelegram && rawInitData.length > 0) {
        fetch("/api/telegram/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ initData: rawInitData }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (!cancelled && data?.ok && data?.verified) {
              setState((prev) => ({
                ...prev,
                verified: true,
                customer: data.customer || null,
              }));
            }
          })
          .catch(() => {
            // Non-fatal fallback
          });
      }
    };

    const existingTg = getTelegramWebApp();
    if (existingTg) {
      initTelegram(existingTg);
    } else {
      let attempts = 0;
      const maxAttempts = 20; // up to ~3s for slow WebViews
      pollTimer = window.setInterval(() => {
        attempts += 1;
        const lateTg = getTelegramWebApp();
        if (lateTg) {
          window.clearInterval(pollTimer);
          pollTimer = null;
          initTelegram(lateTg);
        } else if (attempts >= maxAttempts) {
          window.clearInterval(pollTimer);
          pollTimer = null;
          if (!cancelled) {
            setState((prev) => ({ ...prev, isReady: true }));
          }
        }
      }, 150);
    }

    return () => {
      cancelled = true;
      if (pollTimer) window.clearInterval(pollTimer);
      if (boundTg && handleViewport) {
        try {
          boundTg.offEvent?.("viewportChanged", handleViewport);
          boundTg.offEvent?.("safeAreaChanged", handleViewport);
          boundTg.offEvent?.("contentSafeAreaChanged", handleViewport);
        } catch {
          // Safe cleanup
        }
      }
    };
  }, []);

  // Sync header/background colors when theme switches
  useEffect(() => {
    if (!mounted || !state.isTelegram) return;
    const tg = getTelegramWebApp();
    applyTelegramThemeColors(tg, isDark);
  }, [isDark, mounted, state.isTelegram]);

  // Native Telegram BackButton integration for nested routes
  useEffect(() => {
    if (!state.isTelegram) return;
    const tg = getTelegramWebApp();
    const backButton = tg?.BackButton;
    if (!backButton) return;

    const showBack = pathname !== "/";
    const handleBack = () => {
      if (typeof window !== "undefined" && window.history.length > 1) {
        router.back();
      } else {
        router.push("/");
      }
    };

    try {
      if (showBack) {
        backButton.show();
        backButton.onClick(handleBack);
      } else {
        backButton.hide();
      }
    } catch {
      // Safe no-op
    }

    return () => {
      try {
        backButton.offClick(handleBack);
      } catch {
        // Safe cleanup
      }
    };
  }, [pathname, router, state.isTelegram]);

  const haptic = useCallback((type = "light") => {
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
  }, []);

  return (
    <TelegramContext.Provider value={{ ...state, haptic }}>
      {children}
    </TelegramContext.Provider>
  );
}

export function useTelegram() {
  return useContext(TelegramContext);
}
