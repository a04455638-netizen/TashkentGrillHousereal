"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

/**
 * Non-blocking offline banner informing customers when internet drops.
 * Cart contents remain safely preserved locally via Zustand/localStorage.
 */
export function NetworkStatusBanner() {
  const [offline, setOffline] = useState(false);
  const { messages } = useLanguage();

  useEffect(() => {
    if (typeof window === "undefined") return;
    setOffline(!window.navigator.onLine);
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 bg-[#171717] px-4 py-2 text-center text-xs font-medium text-[#F8F3EA] dark:bg-[#E97824]"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#E97824] dark:text-white" />
      <span>{messages.common.offlineBanner}</span>
    </div>
  );
}
