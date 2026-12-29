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

// Module-level shared state & single Realtime subscription (ref-counted).
// Prevents duplicate `supabase.channel("ordering-availability-live")` crashes
// when AppShell + CartClient + CheckoutClient mount simultaneously.
let currentAvailability = { ...DEFAULT_AVAILABILITY };
const listeners = new Set();
let subscriberCount = 0;
let inFlightFetch = null;
let sharedChannel = null;
let sharedSupabase = null;
let sharedTimer = null;
let sharedListenersBound = false;
let boundTg = null;

function notifyAll() {
  for (const fn of listeners) {
    try {
      fn(currentAvailability);
    } catch {
      // Isolate listener errors
    }
  }
}

async function fetchSharedAvailability() {
  if (inFlightFetch) return inFlightFetch;
  inFlightFetch = (async () => {
    try {
      const res = await fetch("/api/availability", { cache: "no-store" });
      if (!res.ok) return currentAvailability;
      const data = await res.json().catch(() => null);
      if (!data?.ok) return currentAvailability;
      currentAvailability = {
        loaded: true,
        isOpen: Boolean(data.isOpen),
        paused: Boolean(data.paused),
        pickupEnabled: Boolean(data.pickupEnabled),
        canOrder: Boolean(data.canOrder),
        reason: data.reason || null,
        updatedAt: data.updatedAt || null,
      };
      notifyAll();
      return currentAvailability;
    } catch {
      return currentAvailability;
    } finally {
      inFlightFetch = null;
    }
  })();
  return inFlightFetch;
}

const onVisibility = () => {
  if (typeof document !== "undefined" && document.visibilityState === "visible") {
    fetchSharedAvailability();
  }
};
const onFocus = () => fetchSharedAvailability();
const onOnline = () => fetchSharedAvailability();
const onTgActivated = () => fetchSharedAvailability();

function startSharedSync() {
  if (typeof window === "undefined") return;
  fetchSharedAvailability();

  if (!sharedListenersBound) {
    sharedListenersBound = true;
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    try {
      boundTg = getTelegramWebApp();
      boundTg?.onEvent?.("activated", onTgActivated);
    } catch {
      boundTg = null;
    }
  }

  if (!sharedTimer) {
    sharedTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") fetchSharedAvailability();
    }, 10000);
  }

  if (!sharedChannel) {
    try {
      sharedSupabase = createBrowserSupabaseClient();
      if (sharedSupabase) {
        const uniqueName = `ordering-availability-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        sharedChannel = sharedSupabase
          .channel(uniqueName)
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "restaurant_settings" },
            () => fetchSharedAvailability()
          )
          .subscribe();
      }
    } catch {
      // Realtime errors must NEVER crash Cart/Checkout; polling keeps state live
      sharedChannel = null;
    }
  }
}

function stopSharedSync() {
  if (typeof window === "undefined") return;
  if (sharedTimer) {
    window.clearInterval(sharedTimer);
    sharedTimer = null;
  }
  if (sharedListenersBound) {
    sharedListenersBound = false;
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("focus", onFocus);
    window.removeEventListener("online", onOnline);
    try {
      boundTg?.offEvent?.("activated", onTgActivated);
    } catch {
      // Safe cleanup
    }
    boundTg = null;
  }
  if (sharedSupabase && sharedChannel) {
    try {
      sharedSupabase.removeChannel(sharedChannel);
    } catch {
      // Safe cleanup
    }
    sharedChannel = null;
    sharedSupabase = null;
  }
}

/**
 * Shared live ordering availability hook synchronized across website,
 * Telegram Mini App, Cart, Checkout, and Admin Dashboard.
 */
export function useOrderingAvailability() {
  const [availability, setAvailability] = useState(currentAvailability);

  useEffect(() => {
    const listener = (next) => setAvailability(next);
    listeners.add(listener);
    subscriberCount += 1;

    // Sync immediately if another subscriber already fetched fresher data
    if (currentAvailability.loaded) {
      setAvailability(currentAvailability);
    }

    if (subscriberCount === 1) {
      startSharedSync();
    }

    return () => {
      listeners.delete(listener);
      subscriberCount = Math.max(0, subscriberCount - 1);
      if (subscriberCount === 0) {
        stopSharedSync();
      }
    };
  }, []);

  const refresh = useCallback(() => fetchSharedAvailability(), []);

  return { availability, refresh };
}
