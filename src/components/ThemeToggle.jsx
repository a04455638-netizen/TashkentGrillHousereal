"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { useTelegram } from "@/components/TelegramProvider";
import { useLanguage } from "@/components/LanguageProvider";

export function ThemeToggle({ className = "" }) {
  const { isDark, toggleTheme, mounted } = useTheme();
  const { haptic } = useTelegram();
  const { messages } = useLanguage();
  const label = isDark ? messages.common.switchToLight : messages.common.switchToDark;

  return (
    <button
      type="button"
      onClick={() => {
        haptic("selection");
        toggleTheme();
      }}
      aria-label={label}
      title={label}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#171717]/12 bg-white/70 text-[#171717] transition-colors hover:border-[#E97824]/50 hover:text-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#242220]/80 dark:text-[#F8F3EA] dark:hover:border-[#E97824]/50 dark:hover:text-[#E97824] ${className}`}
    >
      {mounted ? (
        isDark ? (
          <Sun className="h-[18px] w-[18px]" />
        ) : (
          <Moon className="h-[18px] w-[18px]" />
        )
      ) : (
        <span className="h-[18px] w-[18px]" aria-hidden="true" />
      )}
    </button>
  );
}
