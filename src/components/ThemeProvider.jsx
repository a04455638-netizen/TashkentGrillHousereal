"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";

const ThemeContext = createContext({
  theme: "dark",
  isDark: true,
  setTheme: () => {},
  toggleTheme: () => {},
});

const STORAGE_KEY = "tgh-theme-v1";

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState("light");
  const [mounted, setMounted] = useState(false);

  const applyThemeClass = useCallback((nextTheme) => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (nextTheme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.style.colorScheme = nextTheme;
  }, []);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark") {
        setThemeState(saved);
        applyThemeClass(saved);
        return;
      }
      const tgScheme = window.Telegram?.WebApp?.colorScheme;
      if (tgScheme === "light" || tgScheme === "dark") {
        setThemeState(tgScheme);
        applyThemeClass(tgScheme);
        return;
      }
      const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
      const initial = prefersDark ? "dark" : "light";
      setThemeState(initial);
      applyThemeClass(initial);
    } catch {
      applyThemeClass("light");
    }
  }, [applyThemeClass]);

  const setTheme = useCallback(
    (nextTheme) => {
      const valid = nextTheme === "dark" ? "dark" : "light";
      setThemeState(valid);
      applyThemeClass(valid);
      try {
        window.localStorage.setItem(STORAGE_KEY, valid);
      } catch {
        // Ignore storage errors in restricted webviews
      }
    },
    [applyThemeClass]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: mounted ? theme === "dark" : false,
        mounted,
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
