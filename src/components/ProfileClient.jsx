"use client";

import Link from "next/link";
import {
  User,
  Send,
  Globe,
  MapPin,
  ShieldCheck,
  Sun,
  Moon,
  ArrowRight,
  Check,
} from "lucide-react";
import { useTelegram } from "@/components/TelegramProvider";
import { useTheme } from "@/components/ThemeProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { BrandMark } from "@/components/BrandMark";
import { RESTAURANT_INFO } from "@/data/restaurant";

export function ProfileClient() {
  const { isTelegram, user, verified, platform, haptic } = useTelegram();
  const { theme, setTheme, mounted } = useTheme();
  const { locale, locales, setLocale, messages } = useLanguage();

  const displayName = user
    ? [user.first_name, user.last_name].filter(Boolean).join(" ")
    : messages.profile.guestTitle;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
        {messages.profile.eyebrow}
      </p>
      <h1 className="mt-1 font-serif text-4xl font-semibold tracking-tight text-[#171717] dark:text-[#F8F3EA]">
        {messages.profile.title}
      </h1>

      <div className="mt-8 space-y-5">
        {/* Official Brand Card */}
        <section className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-[#C6A267]/30 bg-white p-5 shadow-sm dark:border-[#C6A267]/25 dark:bg-[#201f1e] sm:flex-row sm:items-center sm:p-6">
          <BrandMark size="card" />
          <p className="text-xs font-medium text-[#655c52] dark:text-[#a89f93]">
            {RESTAURANT_INFO.address.city}, {RESTAURANT_INFO.address.state} · {messages.home.halalLabel}
          </p>
        </section>

        {/* Identity Card */}
        <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] sm:p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#171717] text-[#C6A267] dark:bg-[#E97824] dark:text-white">
              <User className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-2xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
                  {displayName}
                </h2>
                <span className="rounded-full bg-[#C6A267]/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#C6A267]">
                  {isTelegram ? messages.profile.tgMiniAppBadge : messages.profile.webGuestBadge}
                </span>
              </div>
              {user?.username && (
                <p className="mt-0.5 text-sm text-[#E97824]">@{user.username}</p>
              )}
              <p className="mt-2 text-xs leading-relaxed text-[#655c52] dark:text-[#a89f93]">
                {messages.profile.guestSubtitle}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 border-t border-[#171717]/10 pt-4 text-xs dark:border-[#F8F3EA]/10 sm:grid-cols-2">
            <div className="flex items-center gap-2.5 rounded-2xl bg-[#F8F3EA] p-3 dark:bg-[#171717]">
              <Send className="h-4 w-4 shrink-0 text-[#E97824]" />
              <div>
                <p className="font-semibold text-[#171717] dark:text-[#F8F3EA]">
                  {messages.profile.telegramTitle}
                </p>
                <p className="text-[#655c52] dark:text-[#9e9589]">
                  {isTelegram
                    ? `${messages.profile.connectedPrefix} (${platform || "Telegram"})`
                    : "@TashkentGrillHouseUSA_Bot"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl bg-[#F8F3EA] p-3 dark:bg-[#171717]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#C6A267]" />
              <div>
                <p className="font-semibold text-[#171717] dark:text-[#F8F3EA]">
                  {messages.profile.sessionTitle}
                </p>
                <p className="text-[#655c52] dark:text-[#9e9589]">
                  {verified ? messages.profile.sessionVerified : messages.profile.sessionGuest}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Appearance Card */}
        <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] sm:p-6">
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
            {messages.profile.appearanceTitle}
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                haptic("selection");
                setTheme("light");
              }}
              aria-pressed={mounted && theme === "light"}
              className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-semibold transition-all sm:px-4 sm:text-sm ${
                mounted && theme === "light"
                  ? "border-[#E97824] bg-[#E97824]/10 text-[#E97824]"
                  : "border-[#171717]/12 text-[#4e473f] dark:border-[#F8F3EA]/12 dark:text-[#d4cbc0]"
              }`}
            >
              <Sun className="h-4 w-4 shrink-0" />
              <span>{messages.profile.lightLabel}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                haptic("selection");
                setTheme("dark");
              }}
              aria-pressed={mounted && theme === "dark"}
              className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-semibold transition-all sm:px-4 sm:text-sm ${
                mounted && theme === "dark"
                  ? "border-[#E97824] bg-[#E97824]/10 text-[#E97824]"
                  : "border-[#171717]/12 text-[#4e473f] dark:border-[#F8F3EA]/12 dark:text-[#d4cbc0]"
              }`}
            >
              <Moon className="h-4 w-4 shrink-0" />
              <span>{messages.profile.darkLabel}</span>
            </button>
          </div>
        </section>

        {/* Working Language Selector Card */}
        <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] sm:p-6">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#C6A267]" />
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
              {messages.profile.languageTitle}
            </h2>
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
            {Object.values(locales).map((entry) => {
              const active = locale === entry.code;
              return (
                <button
                  key={entry.code}
                  type="button"
                  onClick={() => {
                    haptic("selection");
                    setLocale(entry.code);
                  }}
                  aria-pressed={active}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-sm transition-all ${
                    active
                      ? "border-[#E97824] bg-[#E97824]/10 font-semibold text-[#E97824]"
                      : "border-[#171717]/12 bg-[#F8F3EA]/50 text-[#4e473f] hover:border-[#C6A267] dark:border-[#F8F3EA]/12 dark:bg-[#171717]/60 dark:text-[#d4cbc0]"
                  }`}
                >
                  <span>{entry.nativeLabel}</span>
                  {active && <Check className="h-4 w-4 text-[#E97824]" />}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-[#756b60] dark:text-[#9e9589]">
            {messages.profile.languageNote}
          </p>
        </section>

        {/* Restaurant Location Card */}
        <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] sm:p-6">
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#E97824]" />
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
                {RESTAURANT_INFO.name}
              </h2>
              <p className="mt-1 text-sm text-[#4e473f] dark:text-[#d4cbc0]">
                {RESTAURANT_INFO.address.formatted}
              </p>
              <p className="mt-1.5 text-xs text-[#756b60] dark:text-[#9e9589]">
                {messages.home.hoursNote}
              </p>
            </div>
          </div>
        </section>

        {/* Discreet Staff Admin Link */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-dashed border-[#C6A267]/40 bg-white/70 p-5 dark:bg-[#201f1e]/70">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C6A267]">
              {messages.profile.adminTitle}
            </p>
            <p className="mt-0.5 text-xs text-[#655c52] dark:text-[#a89f93]">
              {messages.profile.adminSubtitle}
            </p>
          </div>
          <Link
            href="/admin"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#171717] px-4 text-xs font-semibold text-[#F8F3EA] hover:bg-[#E97824] dark:bg-[#E97824] dark:text-white"
          >
            <span>{messages.profile.adminButton}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
      </div>
    </div>
  );
}
