"use client";

import { useCallback, useEffect, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { getTelegramWebApp } from "@/lib/telegram";

const DEFAULT_AVAILABILITY = {
  loaded: false,
  isOpen: true,
  paused: false,
  pickupEnabled: true,
  canOrder: true,
  reason: null,
  updatedAt: null,
};

/**
 * Live ordering availability hook synchronized across website, Telegram Mini App,
 * Cart, and Checkout via:
 * - Immediate fetch (`GET /api/availability`, `no-store`)
 * - Supabase Realtime (`restaurant_settings`)
 * - Visibility, window focus, network reconnect (`online`), and Telegram `activated`
 * - 10s fallback polling while visible
 */
export function useOrderingAvailability() {
  const [availability, setAvailability] = useState(DEFAULT_AVAILABILITY);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/availability", { cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.ok) return null;
      const next = {
        loaded: true,
        isOpen: Boolean(data.isOpen),
        paused: Boolean(data.paused),
        pickupEnabled: Boolean(data.pickupEnabled),
        canOrder: Boolean(data.canOrder),
        reason: data.reason || null,
        updatedAt: data.updatedAt || null,
      };
      setAvailability(next);
      return next;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    refresh();

    const onVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const onFocus = () => refresh();
    const onOnline = () => refresh();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);

    const tg = getTelegramWebApp();
    const onTgActivated = () => refresh();
    try {
      tg?.onEvent?.("activated", onTgActivated);
    } catch {
      // Safe fallback
    }

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 10000);

    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      ? supabase
          .channel("ordering-availability-live")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "restaurant_settings" },
            () => refresh()
          )
          .subscribe()
      : null;

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      try {
        tg?.offEvent?.("activated", onTgActivated);
      } catch {
        // Safe cleanup
      }
      if (supabase && channel) supabase.removeChannel(channel);
    };
  }, [refresh]);

  return { availability, refresh };
}
