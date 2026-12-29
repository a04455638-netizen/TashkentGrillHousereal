"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { Search, X, UtensilsCrossed, Info } from "lucide-react";
import { ProductCard } from "@/components/ProductCard";
import { useTelegram } from "@/components/TelegramProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export function MenuBrowser({ categories, items }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { haptic } = useTelegram();
  const { messages, tCategory, tProduct } = useLanguage();

  const initialCategory = searchParams.get("category") || "all";
  const [selectedCategory, setSelectedCategory] = useState(
    categories.some((c) => c.slug === initialCategory) ? initialCategory : "all"
  );
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const param = searchParams.get("category") || "all";
    if (param === "all" || categories.some((c) => c.slug === param)) {
      setSelectedCategory(param);
    }
  }, [searchParams, categories]);

  // Live product availability sync (Sold Out / Available / Hidden) across web & Telegram Mini App
  useEffect(() => {
    const onRefresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onRefresh);
    window.addEventListener("focus", onRefresh);

    let supabase = null;
    let channel = null;
    try {
      supabase = createBrowserSupabaseClient();
      if (supabase) {
        channel = supabase
          .channel(`menu-products-rt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`)
          .on("postgres_changes", { event: "*", schema: "public", table: "products" }, () => {
            router.refresh();
          })
          .subscribe();
      }
    } catch {
      channel = null;
    }

    return () => {
      document.removeEventListener("visibilitychange", onRefresh);
      window.removeEventListener("focus", onRefresh);
      if (supabase && channel) {
        try {
          supabase.removeChannel(channel);
        } catch {
          // Safe cleanup
        }
      }
    };
  }, [router]);

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((cat) => [cat.id, cat])),
    [categories]
  );

  const handleSelectCategory = (slug) => {
    haptic("selection");
    setSelectedCategory(slug);
    const params = new URLSearchParams(searchParams.toString());
    if (slug === "all") {
      params.delete("category");
    } else {
      params.set("category", slug);
    }
    const qs = params.toString();
    router.replace(qs ? `/menu?${qs}` : "/menu", { scroll: false });
  };

  const filteredItems = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const catMatches =
        selectedCategory === "all" || item.categoryId === selectedCategory;
      if (!catMatches) return false;
      if (!normalized) return true;
      const locItem = tProduct(item);
      const locCat = tCategory(categoryMap[item.categoryId]);
      const catName = (categoryMap[item.categoryId]?.name || "").toLowerCase();
      return (
        item.name.toLowerCase().includes(normalized) ||
        locItem.name.toLowerCase().includes(normalized) ||
        locCat.name.toLowerCase().includes(normalized) ||
        catName.includes(normalized)
      );
    });
  }, [items, selectedCategory, searchQuery, categoryMap, tProduct, tCategory]);

  const groupedSections = useMemo(() => {
    if (selectedCategory !== "all" || searchQuery.trim().length > 0) {
      return null;
    }
    return categories
      .map((category) => ({
        category,
        items: filteredItems.filter((item) => item.categoryId === category.id),
      }))
      .filter((group) => group.items.length > 0);
  }, [categories, filteredItems, selectedCategory, searchQuery]);

  const pendingCount = useMemo(
    () => items.filter((item) => !item.priceVerified).length,
    [items]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      {/* Page Heading */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
            Tashkent Grill House
          </p>
          <h1 className="mt-1 font-serif text-4xl font-semibold tracking-tight text-[#171717] dark:text-[#F8F3EA] sm:text-5xl">
            {messages.menu.title}
          </h1>
        </div>
        <p className="text-sm text-[#655c52] dark:text-[#a89f93]">
          {filteredItems.length}{" "}
          {filteredItems.length === 1 ? messages.common.dishShown : messages.common.dishesShown}
          {pendingCount > 0 ? ` · ${pendingCount} ${messages.common.pricePending.toLowerCase()}` : ""}
        </p>
      </div>

      {/* Sticky Search & Category Rail */}
      <div className="sticky top-16 z-20 -mx-4 mt-5 space-y-3 border-b border-[#171717]/8 bg-[#F8F3EA]/92 px-4 py-3 backdrop-blur-xl dark:border-[#F8F3EA]/8 dark:bg-[#171717]/92 sm:mx-0 sm:rounded-2xl sm:border sm:px-4">
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#756b60] dark:text-[#9e9589]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={messages.common.searchPlaceholder}
            aria-label={messages.common.searchAriaLabel}
            className="h-12 w-full rounded-full border border-[#171717]/12 bg-white pl-11 pr-11 text-sm text-[#171717] placeholder:text-[#8d8277] shadow-sm transition-colors focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#201f1e] dark:text-[#F8F3EA] dark:placeholder:text-[#8b8277] [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label={messages.common.clearSearch}
              className="absolute right-3 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-[#171717]/8 text-[#4e473f] hover:bg-[#E97824]/15 hover:text-[#E97824] dark:bg-[#F8F3EA]/10 dark:text-[#d4cbc0]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label={messages.menu.categoriesAriaLabel}
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === "all"}
            onClick={() => handleSelectCategory("all")}
            className={`relative isolate shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              selectedCategory === "all"
                ? "text-white"
                : "border border-[#171717]/12 bg-white text-[#4e473f] hover:border-[#C6A267]/50 dark:border-[#F8F3EA]/12 dark:bg-[#201f1e] dark:text-[#d4cbc0]"
            }`}
          >
            {selectedCategory === "all" && (
              <motion.span
                layoutId="menu-category-pill"
                className="absolute inset-0 z-0 rounded-full bg-[#171717] dark:bg-[#E97824]"
                transition={{ type: "spring", stiffness: 400, damping: 32 }}
              />
            )}
            <span className="relative z-10">{messages.common.allCategories} ({items.length})</span>
          </button>

          {categories.map((category) => {
            const count = items.filter((i) => i.categoryId === category.id).length;
            const active = selectedCategory === category.slug;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectCategory(category.slug)}
                className={`relative isolate shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  active
                    ? "text-white"
                    : "border border-[#171717]/12 bg-white text-[#4e473f] hover:border-[#C6A267]/50 dark:border-[#F8F3EA]/12 dark:bg-[#201f1e] dark:text-[#d4cbc0]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="menu-category-pill"
                    className="absolute inset-0 z-0 rounded-full bg-[#171717] dark:bg-[#E97824]"
                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                  />
                )}
                <span className="relative z-10">
                  {tCategory(category).name}{" "}
                  <span className={active ? "text-[#C6A267] dark:text-white/80" : "text-[#8d8277]"}>
                    ({count})
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Transparency Note */}
      <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-[#C6A267]/30 bg-[#C6A267]/10 px-4 py-3 text-xs leading-relaxed text-[#4e473f] dark:border-[#C6A267]/25 dark:bg-[#C6A267]/8 dark:text-[#d4cbc0]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#C6A267]" />
        <span>
          {messages.menu.transparencyNotePrefix}{" "}
          <strong>{messages.menu.transparencyNoteStrong}</strong>{" "}
          {messages.menu.transparencyNoteSuffix}
        </span>
      </div>

      {/* Menu Grid or Empty State */}
      {filteredItems.length === 0 ? (
        <div className="mt-14 flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#171717]/15 bg-white/60 px-6 py-16 text-center dark:border-[#F8F3EA]/15 dark:bg-[#201f1e]/60">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E97824]/12 text-[#E97824]">
            <UtensilsCrossed className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-serif text-2xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
            {messages.common.emptyResultsTitle}
          </h2>
          <p className="mt-1.5 max-w-sm text-sm text-[#655c52] dark:text-[#a89f93]">
            {messages.common.emptyResultsSubtitle}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              handleSelectCategory("all");
            }}
            className="mt-5 inline-flex h-10 items-center rounded-full bg-[#E97824] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#d46515]"
          >
            {messages.common.resetFilters}
          </button>
        </div>
      ) : groupedSections ? (
        <div className="mt-10 space-y-12">
          {groupedSections.map(({ category, items: sectionItems }) => (
            <section
              key={category.id}
              id={category.slug}
              aria-labelledby={`heading-${category.id}`}
              className="scroll-mt-24"
            >
              <div className="mb-5 flex items-baseline justify-between gap-4 border-b border-[#171717]/10 pb-3 dark:border-[#F8F3EA]/10">
                <div>
                  <h2
                    id={`heading-${category.id}`}
                    className="font-serif text-2xl font-semibold text-[#171717] dark:text-[#F8F3EA] sm:text-3xl"
                  >
                    {tCategory(category).name}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#756b60] dark:text-[#9e9589] sm:text-sm">
                    {tCategory(category).description}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-medium text-[#C6A267]">
                  {sectionItems.length} {messages.common.items}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
                {sectionItems.map((item) => (
                  <ProductCard key={item.id} item={item} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          {filteredItems.map((item) => (
            <ProductCard
              key={item.id}
              item={item}
              categoryName={tCategory(categoryMap[item.categoryId])?.name}
            />
          ))}
        </div>
      )}
    </div>
  );
}
