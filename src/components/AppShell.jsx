"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Home,
  UtensilsCrossed,
  ShoppingBag,
  ReceiptText,
  User,
  MapPin,
  ArrowRight,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { NetworkStatusBanner } from "@/components/NetworkStatusBanner";
import { OrderingPausedBanner } from "@/components/OrderingPausedBanner";
import { useOrderingAvailability } from "@/hooks/useOrderingAvailability";
import { useCartStore } from "@/stores/cartStore";
import { useHasHydrated } from "@/hooks/useHasHydrated";
import { useTelegram } from "@/components/TelegramProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { LOCALES } from "@/i18n/messages";
import { calculateCartCount, calculateSubtotalCents, formatUSD } from "@/lib/format";
import { RESTAURANT_INFO } from "@/data/restaurant";

const NAV_ITEMS = [
  { href: "/", key: "home", icon: Home },
  { href: "/menu", key: "menu", icon: UtensilsCrossed },
  { href: "/cart", key: "cart", icon: ShoppingBag },
  { href: "/orders", key: "orders", icon: ReceiptText },
  { href: "/profile", key: "profile", icon: User },
];

export function AppShell({ children }) {
  const pathname = usePathname();
  const hydrated = useHasHydrated();
  const items = useCartStore((state) => state.items);
  const { isTelegram } = useTelegram();
  const { locale, setLocale, messages } = useLanguage();
  const { availability } = useOrderingAvailability();

  const cartCount = hydrated ? calculateCartCount(items) : 0;
  const subtotalCents = hydrated ? calculateSubtotalCents(items) : 0;
  const subtotalLabel = formatUSD(subtotalCents) || "$0.00";

  // Dedicated Admin Panel renders its own clean shell without storefront nav
  if (pathname.startsWith("/admin")) {
    return children;
  }

  const showStickyCartBar =
    hydrated &&
    cartCount > 0 &&
    (pathname === "/" || pathname === "/menu");

  const isNavActive = (href) => {
    if (href === "/") return pathname === "/";
    if (href === "/menu") {
      return pathname.startsWith("/menu") || pathname.startsWith("/product");
    }
    return pathname.startsWith(href);
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#F8F3EA] text-[#171717] transition-colors duration-300 dark:bg-[#171717] dark:text-[#F8F3EA]">
      {/* Sticky Top Header */}
      <header className="safe-top sticky top-0 z-40 border-b border-[#171717]/10 bg-[#F8F3EA]/88 backdrop-blur-xl dark:border-[#F8F3EA]/10 dark:bg-[#171717]/88">
        <NetworkStatusBanner />
        <OrderingPausedBanner availability={availability} variant="bar" />
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            aria-label={messages.common.homeAriaLabel}
            className="shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E97824]"
          >
            <BrandMark size="header" />
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label={messages.nav.mainNavLabel}
            className="hidden items-center gap-1 md:flex"
          >
            {NAV_ITEMS.filter((n) => n.key !== "cart").map((nav) => {
              const active = isNavActive(nav.href);
              return (
                <Link
                  key={nav.href}
                  href={nav.href}
                  className={`relative isolate whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium transition-colors lg:px-4 ${
                    active
                      ? "text-[#E97824]"
                      : "text-[#4e473f] hover:text-[#171717] dark:text-[#d4cbc0] dark:hover:text-[#F8F3EA]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      className="absolute inset-0 z-0 rounded-full bg-[#E97824]/10 dark:bg-[#E97824]/15"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10">{messages.nav[nav.key]}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            {isTelegram && (
              <span className="hidden rounded-full border border-[#C6A267]/40 bg-[#C6A267]/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#C6A267] lg:inline-flex">
                {messages.nav.telegramApp}
              </span>
            )}

            <ThemeToggle />

            <Link
              href="/cart"
              aria-label={messages.nav.cartAriaLabel.replace("{count}", String(cartCount))}
              className="relative inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#171717] px-2.5 text-sm font-medium text-[#F8F3EA] transition-all hover:bg-[#E97824] dark:bg-[#E97824] dark:text-white dark:hover:bg-[#d46515] sm:gap-2 sm:px-3.5"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" />
              <span className="hidden lg:inline">{messages.nav.cart}</span>
              <motion.span
                key={cartCount}
                initial={{ scale: 0.72 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 520, damping: 20 }}
                className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#E97824] px-1.5 py-0.5 text-[11px] font-bold leading-none text-white dark:bg-[#171717]"
              >
                {cartCount}
              </motion.span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 ${
          showStickyCartBar ? "pb-40 md:pb-24" : "pb-24 md:pb-12"
        }`}
      >
        {children}
      </main>

      {/* Footer (desktop & mobile tail) */}
      <footer className="border-t border-[#171717]/10 bg-[#efe7d9]/55 pb-28 pt-10 dark:border-[#F8F3EA]/10 dark:bg-[#131211] md:pb-10">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 lg:px-8">
          <div className="space-y-3">
            <BrandMark size="footer" />
            <p className="max-w-xs text-sm leading-relaxed text-[#4e473f] dark:text-[#b8afa4]">
              {messages.home.footerNote}
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
              {messages.home.locationLabel}
            </p>
            <p className="flex items-start gap-2 text-sm leading-relaxed text-[#4e473f] dark:text-[#d4cbc0]">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E97824]" />
              <span>{RESTAURANT_INFO.address.formatted}</span>
            </p>
            <p className="text-xs text-[#756b60] dark:text-[#9e9589]">
              {messages.home.hoursNote}
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
              {messages.nav.navigation}
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {NAV_ITEMS.map((nav) => (
                <Link
                  key={nav.href}
                  href={nav.href}
                  className="text-[#4e473f] transition-colors hover:text-[#E97824] dark:text-[#d4cbc0] dark:hover:text-[#E97824]"
                >
                  {messages.nav[nav.key]}
                </Link>
              ))}
            </div>
          </div>
        </div>
        <div className="mx-auto mt-8 max-w-7xl border-t border-[#171717]/10 px-4 pt-5 text-xs text-[#756b60] dark:border-[#F8F3EA]/10 dark:text-[#8d8479] sm:px-6 lg:px-8">
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between md:pr-56 lg:pr-64">
            <div className="inline-flex items-center gap-1 self-start rounded-full border border-[#171717]/12 bg-white/70 p-1 dark:border-[#F8F3EA]/12 dark:bg-[#201f1e] sm:self-auto" role="group" aria-label={messages.nav.languageLabel}>
              {Object.values(LOCALES).map((loc) => (
                <button
                  key={loc.code}
                  type="button"
                  onClick={() => setLocale(loc.code)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                    locale === loc.code
                      ? "bg-[#171717] text-[#F8F3EA] dark:bg-[#E97824] dark:text-white"
                      : "text-[#655c52] hover:text-[#171717] dark:text-[#a89f93] dark:hover:text-[#F8F3EA]"
                  }`}
                >
                  {loc.shortLabel}
                </button>
              ))}
            </div>
            <span>© {new Date().getFullYear()} Tashkent Grill House · USD</span>
          </div>
        </div>
      </footer>

      {/* Sticky Cart Summary Bar */}
      <AnimatePresence>
        {showStickyCartBar && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.24 }}
            className="fixed inset-x-0 bottom-[calc(74px+env(safe-area-inset-bottom,0px))] z-30 mx-auto max-w-md px-3 sm:px-4 md:bottom-5 md:left-auto md:right-6 md:mx-0 md:max-w-xs"
          >
            <Link
              href="/cart"
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#C6A267]/40 bg-[#171717]/95 px-3.5 py-2.5 text-[#F8F3EA] shadow-2xl shadow-black/35 backdrop-blur-md transition-transform hover:scale-[1.01] active:scale-[0.99] dark:bg-[#242220]/95"
            >
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-xl bg-[#E97824] px-2 text-xs font-bold text-white">
                  {cartCount}
                </span>
                <div className="leading-tight">
                  <p className="text-[11px] font-medium text-[#C6A267]">
                    {cartCount} {cartCount === 1 ? messages.common.item : messages.common.items} {messages.common.inBag}
                  </p>
                  <p className="text-sm font-semibold tabular-nums">{subtotalLabel}</p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F8F3EA]/12 px-3 py-1.5 text-xs font-semibold text-[#F8F3EA]">
                {messages.common.viewBag}
                <ArrowRight className="h-3.5 w-3.5 text-[#E97824]" />
              </span>
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label={messages.nav.mobileNavLabel}
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-[#171717]/10 bg-[#F8F3EA]/94 backdrop-blur-xl dark:border-[#F8F3EA]/10 dark:bg-[#171717]/94 md:hidden"
      >
        <div className="grid h-[64px] grid-cols-5 items-center px-1.5">
          {NAV_ITEMS.map((nav) => {
            const Icon = nav.icon;
            const active = isNavActive(nav.href);
            return (
              <Link
                key={nav.href}
                href={nav.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? "text-[#E97824]"
                    : "text-[#6c6359] dark:text-[#a89f93]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-indicator"
                    className="absolute -top-[1px] h-[2.5px] w-8 rounded-full bg-[#E97824]"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  />
                )}
                <span className="relative">
                  <Icon className="h-5 w-5" strokeWidth={active ? 2.25 : 1.8} />
                  {nav.key === "cart" && cartCount > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 inline-flex min-w-[17px] items-center justify-center rounded-full bg-[#E97824] px-1 text-[10px] font-bold leading-[17px] text-white">
                      {cartCount > 99 ? "99+" : cartCount}
                    </span>
                  )}
                </span>
                <span className="leading-none">{messages.nav[nav.key]}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
