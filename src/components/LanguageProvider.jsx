"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { getMessages, LOCALES } from "@/i18n/messages";
import { localizeCategory, localizeProduct } from "@/i18n/catalog";

const STORAGE_KEY = "tgh-locale-v1";

function resolvePageTitle(pathname, messages, locale) {
  const brand = "Tashkent Grill House";
  if (!pathname || pathname === "/") return `${brand} — Naperville, IL`;
  if (pathname.startsWith("/menu")) return `${messages.nav.menu} — ${brand}`;
  if (pathname.startsWith("/cart")) return `${messages.nav.cart} — ${brand}`;
  if (pathname.startsWith("/checkout")) return `${messages.checkout.title} — ${brand}`;
  if (pathname.startsWith("/orders")) return `${messages.nav.orders} — ${brand}`;
  if (pathname.startsWith("/profile")) return `${messages.nav.profile} — ${brand}`;
  if (pathname.startsWith("/payment")) return `${messages.payment.eyebrowLive} — ${brand}`;
  if (pathname.startsWith("/product/")) {
    const slug = pathname.split("/")[2] || "";
    const prod = localizeProduct({ slug }, locale);
    if (prod?.name) return `${prod.name} — ${brand}`;
  }
  if (pathname.startsWith("/admin/login")) {
    const label = locale === "ru" ? "Вход для администратора" : locale === "uz" ? "Admin kirish" : "Admin Sign In";
    return `${label} — ${brand}`;
  }
  return `${brand} — Naperville, IL`;
}

const LanguageContext = createContext({
  locale: "en",
  locales: LOCALES,
  messages: getMessages("en"),
  setLocale: () => {},
  tCategory: (cat) => localizeCategory(cat, "en"),
  tProduct: (item) => localizeProduct(item, "en"),
});

export function LanguageProvider({ children }) {
  const [locale, setLocaleState] = useState("en");
  const pathname = usePathname();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && LOCALES[saved]) {
        setLocaleState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  useEffect(() => {
    try {
      const msgs = getMessages(locale);
      document.title = resolvePageTitle(pathname, msgs, locale);
      document.documentElement.lang = locale;
    } catch {
      // Safe fallback
    }
  }, [locale, pathname]);

  const setLocale = useCallback((nextLocale) => {
    if (!LOCALES[nextLocale]) return;
    setLocaleState(nextLocale);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextLocale);
      document.documentElement.lang = nextLocale;
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const tCategory = useCallback((cat) => localizeCategory(cat, locale), [locale]);
  const tProduct = useCallback((item) => localizeProduct(item, locale), [locale]);

  const value = useMemo(
    () => ({
      locale,
      locales: LOCALES,
      messages: getMessages(locale),
      setLocale,
      tCategory,
      tProduct,
    }),
    [locale, setLocale, tCategory, tProduct]
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
