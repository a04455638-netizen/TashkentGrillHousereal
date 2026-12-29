"use client";

import Link from "next/link";
import { UtensilsCrossed, Home } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export default function NotFound() {
  const { messages } = useLanguage();
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C6A267]">
        {messages.common.notFoundTitle}
      </p>
      <h1 className="mt-2 font-serif text-4xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
        404
      </h1>
      <p className="mt-2 text-sm text-[#655c52] dark:text-[#a89f93]">
        {messages.common.notFoundBody}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/menu"
          className="inline-flex h-11 items-center gap-2 rounded-full bg-[#E97824] px-6 text-sm font-semibold text-white hover:bg-[#d46515]"
        >
          <UtensilsCrossed className="h-4 w-4" />
          {messages.common.browseMenu}
        </Link>
        <Link
          href="/"
          className="inline-flex h-11 items-center gap-2 rounded-full border border-[#171717]/15 px-6 text-sm font-semibold text-[#171717] dark:border-[#F8F3EA]/15 dark:text-[#F8F3EA]"
        >
          <Home className="h-4 w-4" />
          {messages.nav.home}
        </Link>
      </div>
    </div>
  );
}
