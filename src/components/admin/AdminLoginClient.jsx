"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Mail, ArrowRight, KeyRound, CheckCircle2, AlertCircle, Globe } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { ADMIN_LOCALES, getAdminMessages } from "@/lib/admin/i18n";

const ADMIN_LOCALE_KEY = "tgh-admin-locale-v1";

export function AdminLoginClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/admin";

  const { setLocale: setGlobalLocale } = useLanguage();
  const [locale, setLocaleState] = useState("en");
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ADMIN_LOCALE_KEY);
      if (saved === "en" || saved === "uz" || saved === "ru") {
        setLocaleState(saved);
        setGlobalLocale(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, [setGlobalLocale]);

  const setLocale = (next) => {
    setLocaleState(next);
    setGlobalLocale(next);
    try {
      window.localStorage.setItem(ADMIN_LOCALE_KEY, next);
      document.documentElement.lang = next;
    } catch {
      // Ignore storage errors
    }
  };

  const t = getAdminMessages(locale);
  const l = t.login;

  const handleLogin = async (event) => {
    event.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      const supabase = createBrowserSupabaseClient();
      if (!supabase) {
        setError(l.notConfigured);
        setLoading(false);
        return;
      }

      const { error: signErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signErr) {
        setError(signErr.message);
        setLoading(false);
        return;
      }

      const meRes = await fetch("/api/admin/me");
      if (!meRes.ok) {
        await supabase.auth.signOut();
        setError(l.notAuthorized);
        setLoading(false);
        return;
      }

      router.push(nextPath.startsWith("/admin") ? nextPath : "/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : l.loginFailed);
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (event) => {
    event.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      const supabase = createBrowserSupabaseClient();
      if (!supabase) {
        setError(l.notConfigured);
        return;
      }
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/admin/login`,
        }
      );
      if (resetErr) {
        setError(resetErr.message);
        return;
      }
      setInfo(l.resetSent);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center bg-[#F8F3EA] px-4 py-12 dark:bg-[#171717]">
      <div className="absolute right-4 top-4 flex items-center gap-2">
        <div className="flex items-center gap-1 rounded-full border border-[#171717]/12 bg-white/80 p-1 dark:border-[#F8F3EA]/12 dark:bg-[#242220]/80">
          <Globe className="ml-1.5 h-3.5 w-3.5 text-[#C6A267]" />
          {ADMIN_LOCALES.map((loc) => (
            <button
              key={loc.code}
              type="button"
              onClick={() => setLocale(loc.code)}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
                locale === loc.code
                  ? "bg-[#171717] text-[#F8F3EA] dark:bg-[#E97824] dark:text-white"
                  : "text-[#655c52] hover:text-[#171717] dark:text-[#a89f93]"
              }`}
            >
              {loc.label}
            </button>
          ))}
        </div>
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <BrandMark size="card" />
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C6A267]">
            {l.eyebrow}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
            {mode === "login" ? l.signIn : l.resetPassword}
          </h1>
        </div>

        <form
          onSubmit={mode === "login" ? handleLogin : handleForgot}
          className="space-y-4 rounded-[28px] border border-[#171717]/10 bg-white p-6 shadow-lg dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] sm:p-8"
        >
          {error && (
            <div className="flex items-start gap-2 rounded-2xl bg-red-500/10 p-3 text-xs font-medium text-red-700 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div className="flex items-start gap-2 rounded-2xl bg-emerald-500/10 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{info}</span>
            </div>
          )}

          <div>
            <label htmlFor="admin-email" className="mb-1.5 block text-xs font-semibold">
              {l.emailLabel}
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#756b60]" />
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@tashkentgrill.com"
                className="h-12 w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 pl-10 pr-4 text-sm focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#171717]"
              />
            </div>
          </div>

          {mode === "login" && (
            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-xs font-semibold">
                {l.passwordLabel}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#756b60]" />
                <input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-12 w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 pl-10 pr-4 text-sm focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#171717]"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#E97824] px-6 text-sm font-semibold text-white shadow-lg shadow-[#E97824]/25 transition-colors hover:bg-[#d46515] disabled:opacity-60"
          >
            {mode === "login" ? (
              <>
                <span>{loading ? l.signingIn : l.signIn}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" />
                <span>{loading ? l.sending : l.sendResetLink}</span>
              </>
            )}
          </button>

          <div className="flex items-center justify-between pt-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setMode(mode === "login" ? "forgot" : "login");
                setError(null);
                setInfo(null);
              }}
              className="font-semibold text-[#C6A267] hover:text-[#E97824]"
            >
              {mode === "login" ? l.forgotPassword : l.backToSignIn}
            </button>
            <Link href="/" className="text-[#756b60] hover:text-[#E97824]">
              {l.backToWebsite}
            </Link>
          </div>
        </form>

        <p className="text-center text-[11px] text-[#756b60] dark:text-[#9e9589]">
          {l.footerNote}
        </p>
      </div>
    </div>
  );
}
