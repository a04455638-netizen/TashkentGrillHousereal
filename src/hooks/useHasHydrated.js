"use client";

import { useEffect, useState } from "react";

/**
 * Prevent React hydration mismatches when reading Zustand persisted state
 * or browser-only values (theme, Telegram WebApp context).
 */
export function useHasHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
  }, []);
  return hydrated;
}
