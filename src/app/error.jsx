"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export default function GlobalError({ reset }) {
  const { messages } = useLanguage();
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E97824]/15 text-[#E97824]">
        <AlertTriangle className="h-8 w-8" />
      </div>
      <h1 className="mt-5 font-serif text-3xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
        {messages.common.errorTitle}
      </h1>
      <p className="mt-2 text-sm text-[#655c52] dark:text-[#a89f93]">
        {messages.common.errorBody}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => reset?.()}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-[#E97824] px-6 text-sm font-semibold text-white hover:bg-[#d46515]"
        >
          <RefreshCw className="h-4 w-4" />
          {messages.common.tryAgain}
        </button>
        <Link
          href="/"
          className="inline-flex h-11 items-center gap-2 rounded-full border border-[#171717]/15 px-6 text-sm font-semibold text-[#171717] dark:border-[#F8F3EA]/15 dark:text-[#F8F3EA]"
        >
          <Home className="h-4 w-4" />
          {messages.common.goHome}
        </Link>
      </div>
    </div>
  );
}
