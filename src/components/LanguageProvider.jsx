"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getMessages, LOCALES } from "@/i18n/messages";

const STORAGE_KEY = "tgh-locale-v1";

const LanguageContext = createContext({
  locale: "en",
  locales: LOCALES,
  messages: getMessages("en"),
  setLocale: () => {},
});

export function LanguageProvider({ children }) {
  const [locale, setLocaleState] = useState("en");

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

  const value = useMemo(
    () => ({
      locale,
      locales: LOCALES,
      messages: getMessages(locale),
      setLocale,
    }),
    [locale, setLocale]
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
