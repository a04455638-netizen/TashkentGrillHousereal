"use client";

import { useState, useEffect, createContext, useContext, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  LayoutDashboard,
  ClipboardList,
  ShieldCheck,
  UtensilsCrossed,
  FolderTree,
  Users,
  BarChart3,
  Images,
  Settings,
  UserCog,
  Activity,
  LogOut,
  Menu,
  X,
  ExternalLink,
  Globe,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { canAccess, ROLE_LABELS } from "@/lib/admin/roles";
import { ADMIN_LOCALES, getAdminMessages } from "@/lib/admin/i18n";

const AdminLocaleContext = createContext({
  locale: "en",
  setLocale: () => {},
  t: getAdminMessages("en"),
});

export function useAdminLocale() {
  return useContext(AdminLocaleContext);
}

const NAV_ITEMS = [
  { key: "dashboard", href: "/admin", icon: LayoutDashboard, section: "dashboard" },
  { key: "orders", href: "/admin/orders", icon: ClipboardList, section: "orders" },
  { key: "payments", href: "/admin/payments", icon: ShieldCheck, section: "payments" },
  { key: "menu", href: "/admin/menu", icon: UtensilsCrossed, section: "menu" },
  { key: "categories", href: "/admin/categories", icon: FolderTree, section: "categories" },
  { key: "customers", href: "/admin/customers", icon: Users, section: "customers" },
  { key: "analytics", href: "/admin/analytics", icon: BarChart3, section: "analytics" },
  { key: "gallery", href: "/admin/gallery", icon: Images, section: "gallery" },
  { key: "settings", href: "/admin/settings", icon: Settings, section: "settings" },
  { key: "staff", href: "/admin/staff", icon: UserCog, section: "staff" },
  { key: "system", href: "/admin/system", icon: Activity, section: "system" },
];

const ADMIN_LOCALE_KEY = "tgh-admin-locale-v1";

export function AdminShell({ session, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [locale, setLocaleState] = useState("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ADMIN_LOCALE_KEY);
      if (saved && (saved === "en" || saved === "uz" || saved === "ru")) {
        setLocaleState(saved);
      }
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const setLocale = useCallback((nextLocale) => {
    if (nextLocale !== "en" && nextLocale !== "uz" && nextLocale !== "ru") return;
    setLocaleState(nextLocale);
    try {
      window.localStorage.setItem(ADMIN_LOCALE_KEY, nextLocale);
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const t = getAdminMessages(locale);
  const role = session?.role || "kitchen";
  const allowedNav = NAV_ITEMS.filter((item) => canAccess(role, item.section));

  const handleLogout = async () => {
    const supabase = createBrowserSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/admin/login");
    router.refresh();
  };

  const isActive = (href) => {
    if (href === "/admin") return pathname === "/admin";
    return pathname.startsWith(href);
  };

  const SidebarContent = (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#171717]/10 px-5 py-5 dark:border-[#F8F3EA]/10">
        <Link href="/admin" onClick={() => setDrawerOpen(false)} className="block">
          <BrandMark size="mobile" className="w-[172px]" />
        </Link>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
            {t.brandLabel}
          </span>
          <span className="rounded-full bg-[#E97824]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#E97824]">
            {ROLE_LABELS[role] || role}
          </span>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label={t.brandLabel}>
        {allowedNav.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setDrawerOpen(false)}
              className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-[#171717] text-[#F8F3EA] shadow-sm dark:bg-[#E97824] dark:text-white"
                  : "text-[#4e473f] hover:bg-[#171717]/6 hover:text-[#171717] dark:text-[#d4cbc0] dark:hover:bg-white/8 dark:hover:text-[#F8F3EA]"
              }`}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span>{t.nav[item.key]}</span>
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-[#171717]/10 p-3 dark:border-[#F8F3EA]/10">
        {/* Language Switcher */}
        <div className="flex items-center gap-1 rounded-xl bg-[#F8F3EA] p-1 dark:bg-[#171717]">
          <Globe className="ml-2 h-3.5 w-3.5 text-[#C6A267]" />
          {ADMIN_LOCALES.map((loc) => (
            <button
              key={loc.code}
              type="button"
              onClick={() => setLocale(loc.code)}
              className={`flex-1 rounded-lg py-1 text-[11px] font-bold transition-colors ${
                locale === loc.code
                  ? "bg-[#171717] text-[#F8F3EA] dark:bg-[#E97824] dark:text-white"
                  : "text-[#655c52] hover:text-[#171717] dark:text-[#a89f93]"
              }`}
            >
              {loc.label}
            </button>
          ))}
        </div>

        <Link
          href="/"
          className="flex items-center justify-center gap-2 rounded-xl border border-[#171717]/12 px-3 py-2 text-xs font-semibold text-[#4e473f] hover:border-[#E97824] hover:text-[#E97824] dark:border-[#F8F3EA]/12 dark:text-[#d4cbc0]"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>{t.viewStore}</span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-500/20 dark:text-red-400"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{t.logout}</span>
        </button>
      </div>
    </div>
  );

  return (
    <AdminLocaleContext.Provider value={{ locale, setLocale, t }}>
      <div className="flex min-h-[100dvh] bg-[#F8F3EA] text-[#171717] dark:bg-[#171717] dark:text-[#F8F3EA]">
        {/* Desktop Sidebar */}
        <aside className="sticky top-0 hidden h-[100dvh] w-64 shrink-0 border-r border-[#171717]/10 bg-white dark:border-[#F8F3EA]/10 dark:bg-[#1e1d1c] lg:block">
          {SidebarContent}
        </aside>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {drawerOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setDrawerOpen(false)}
                className="fixed inset-0 bg-black/55 backdrop-blur-sm"
              />
              <motion.aside
                initial={{ x: -280 }}
                animate={{ x: 0 }}
                exit={{ x: -280 }}
                transition={{ duration: 0.22 }}
                className="fixed inset-y-0 left-0 z-10 w-68 bg-white shadow-2xl dark:bg-[#1e1d1c]"
              >
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label={t.common.close}
                  className="absolute right-3 top-4 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#171717]/12 dark:border-[#F8F3EA]/15"
                >
                  <X className="h-4 w-4" />
                </button>
                {SidebarContent}
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#171717]/10 bg-[#F8F3EA]/90 px-4 backdrop-blur-xl dark:border-[#F8F3EA]/10 dark:bg-[#171717]/90 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label={t.brandLabel}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#171717]/12 bg-white dark:border-[#F8F3EA]/12 dark:bg-[#242220] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <span className="truncate text-sm font-semibold text-[#171717] dark:text-[#F8F3EA]">
                {session?.user?.email || "Administrator"}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="hidden rounded-full border border-[#C6A267]/35 bg-[#C6A267]/10 px-3 py-1 text-[11px] font-semibold text-[#C6A267] sm:inline-flex">
                America/Chicago
              </span>
              <ThemeToggle />
            </div>
          </header>

          <main className="flex-1 p-4 pb-20 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </AdminLocaleContext.Provider>
  );
}
