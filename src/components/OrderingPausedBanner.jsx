"use client";

import { PauseCircle } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { getAvailabilityBlockedMessage } from "@/lib/availability";

export function OrderingPausedBanner({ availability, variant = "card" }) {
  const { locale, messages } = useLanguage();
  if (!availability || availability.canOrder !== false) return null;

  const reason = availability.reason || "paused";
  const loc = String(locale || "en").toLowerCase().slice(0, 2);
  const title =
    reason === "closed"
      ? messages.availability.closedTitle
      : reason === "pickup_disabled"
      ? messages.availability.pickupDisabledTitle
      : messages.availability.pausedTitle;
  const message = getAvailabilityBlockedMessage(reason, loc);

  if (variant === "bar") {
    return (
      <div
        role="alert"
        className="border-b border-amber-500/40 bg-amber-500/15 px-3 py-2 text-center text-xs text-amber-950 dark:bg-amber-500/20 dark:text-amber-100"
      >
        <p className="inline-flex flex-wrap items-center justify-center gap-1.5 font-semibold">
          <PauseCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{message}</span>
        </p>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-3xl border-2 border-amber-500/70 bg-amber-500/15 p-4 text-[#171717] dark:bg-amber-500/18 dark:text-[#F8F3EA]"
    >
      <PauseCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
      <div>
        <p className="text-sm font-bold">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-[#4e473f] dark:text-[#e5dcd0]">
          {message}
        </p>
      </div>
    </div>
  );
}
