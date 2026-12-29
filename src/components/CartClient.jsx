"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  Minus,
  Plus,
  Trash2,
  ShoppingBag,
  ArrowRight,
  Info,
  Pencil,
  Check,
  X,
} from "lucide-react";
import { ProductImage } from "@/components/ProductImage";
import { useCartStore } from "@/stores/cartStore";
import { useHasHydrated } from "@/hooks/useHasHydrated";
import { useTelegram } from "@/components/TelegramProvider";
import { useToast } from "@/components/ToastProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useOrderingAvailability } from "@/hooks/useOrderingAvailability";
import { OrderingPausedBanner } from "@/components/OrderingPausedBanner";
import {
  calculateCartCount,
  calculateLineTotalCents,
  calculateSubtotalCents,
  formatUSD,
} from "@/lib/format";

const DISABLED_CHECKOUT_LABELS = {
  paused: {
    en: "Ordering Temporarily Paused",
    ru: "Приём заказов временно приостановлен",
    uz: "Buyurtmalar vaqtincha to‘xtatilgan",
  },
  closed: {
    en: "Restaurant Currently Closed",
    ru: "Ресторан сейчас закрыт",
    uz: "Restoran hozir yopiq",
  },
  pickup_disabled: {
    en: "Pickup Temporarily Unavailable",
    ru: "Самовывоз временно недоступен",
    uz: "Olib ketish vaqtincha mavjud emas",
  },
};

export function CartClient() {
  const hydrated = useHasHydrated();
  const items = useCartStore((state) => state.items);
  const incrementItem = useCartStore((state) => state.incrementItem);
  const decrementItem = useCartStore((state) => state.decrementItem);
  const updateInstructions = useCartStore((state) => state.updateInstructions);
  const removeItem = useCartStore((state) => state.removeItem);
  const clearCart = useCartStore((state) => state.clearCart);
  const { haptic } = useTelegram();
  const { showToast } = useToast();
  const { locale, messages, tProduct } = useLanguage();
  const { availability } = useOrderingAvailability();

  const [editingKey, setEditingKey] = useState(null);
  const [draftNote, setDraftNote] = useState("");

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-10 w-52 animate-pulse rounded-xl bg-[#171717]/10 dark:bg-[#F8F3EA]/10" />
        <div className="mt-6 space-y-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-3xl bg-[#171717]/8 dark:bg-[#F8F3EA]/8"
            />
          ))}
        </div>
      </div>
    );
  }

  const totalCount = calculateCartCount(items);
  const subtotalCents = calculateSubtotalCents(items);
  const subtotalLabel = formatUSD(subtotalCents) || "$0.00";

  const startEditing = (item) => {
    setEditingKey(item.lineKey);
    setDraftNote(item.specialInstructions || "");
  };

  const saveEditing = (lineKey) => {
    updateInstructions(lineKey, draftNote);
    setEditingKey(null);
    setDraftNote("");
    haptic("success");
    showToast(messages.cart.noteUpdated);
  };

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:py-24">
        {!availability.canOrder && (
          <div className="mb-8 text-left">
            <OrderingPausedBanner availability={availability} />
          </div>
        )}
        <div className="mx-auto flex h-18 w-18 items-center justify-center rounded-full border border-[#C6A267]/35 bg-[#C6A267]/12 text-[#E97824]">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <h1 className="mt-6 font-serif text-4xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
          {messages.cart.emptyTitle}
        </h1>
        <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[#655c52] dark:text-[#a89f93]">
          {messages.cart.emptySubtitle}
        </p>
        <Link
          href="/menu"
          className="mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-[#E97824] px-7 text-sm font-semibold text-white shadow-lg shadow-[#E97824]/25 transition-all hover:bg-[#d46515]"
        >
          <span>{messages.cart.browseMenu}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
            {totalCount} {totalCount === 1 ? messages.common.item : messages.common.items} {messages.cart.itemsSelected}
          </p>
          <h1 className="mt-1 font-serif text-4xl font-semibold tracking-tight text-[#171717] dark:text-[#F8F3EA]">
            {messages.cart.title}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            haptic("warning");
            clearCart();
            showToast(messages.cart.bagCleared, "info");
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#171717]/12 px-3.5 py-2 text-xs font-semibold text-[#655c52] transition-colors hover:border-[#E97824]/50 hover:text-[#E97824] dark:border-[#F8F3EA]/12 dark:text-[#a89f93]"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>{messages.cart.clearBag}</span>
        </button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {!availability.canOrder && (
          <div className="lg:col-span-12">
            <OrderingPausedBanner availability={availability} />
          </div>
        )}
        {/* Cart Line Items */}
        <div className="space-y-3.5 lg:col-span-7">
          <AnimatePresence initial={false}>
            {items.map((item) => {
              const unitLabel = formatUSD(item.priceCents) || "$0.00";
              const lineTotalLabel =
                formatUSD(calculateLineTotalCents(item.priceCents, item.quantity)) ||
                "$0.00";
              const isEditing = editingKey === item.lineKey;

              return (
                <motion.div
                  key={item.lineKey}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.22 }}
                  className="flex gap-3.5 rounded-3xl border border-[#171717]/10 bg-white p-3.5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] sm:gap-4 sm:p-4"
                >
                  <Link
                    href={`/product/${item.slug}`}
                    className="relative h-22 w-22 shrink-0 overflow-hidden rounded-2xl bg-[#1b1917] sm:h-26 sm:w-26"
                  >
                    <ProductImage
                      src={item.image}
                      alt={tProduct(item).name}
                      categoryId={item.categoryId}
                      imageSource={item.imageSource}
                      sizes="104px"
                    />
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/product/${item.slug}`}
                        className="line-clamp-2 font-serif text-lg font-semibold leading-snug text-[#171717] transition-colors hover:text-[#E97824] dark:text-[#F8F3EA] sm:text-xl"
                      >
                        {tProduct(item).name}
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          haptic("light");
                          removeItem(item.lineKey);
                        }}
                        aria-label={`${messages.cart.remove} ${tProduct(item).name}`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#8d8277] transition-colors hover:bg-[#E97824]/12 hover:text-[#E97824]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <p className="mt-0.5 text-xs text-[#756b60] dark:text-[#9e9589]">
                      {unitLabel} {messages.cart.each}
                    </p>

                    {/* Editable Special Instructions */}
                    {isEditing ? (
                      <div className="mt-2 space-y-2">
                        <textarea
                          rows={2}
                          maxLength={240}
                          value={draftNote}
                          onChange={(e) => setDraftNote(e.target.value)}
                          placeholder={messages.cart.instructionsPlaceholder}
                          aria-label={`${messages.cart.instructions}: ${tProduct(item).name}`}
                          className="w-full rounded-xl border border-[#E97824]/60 bg-[#F8F3EA]/70 p-2 text-xs text-[#171717] focus:outline-none dark:bg-[#171717] dark:text-[#F8F3EA]"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] text-[#756b60]">
                            {draftNote.length}/240
                          </span>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingKey(null);
                                setDraftNote("");
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-[#171717]/15 px-2.5 py-1 text-[11px] font-semibold text-[#655c52] dark:border-[#F8F3EA]/15 dark:text-[#a89f93]"
                            >
                              <X className="h-3 w-3" /> {messages.common.cancel}
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEditing(item.lineKey)}
                              className="inline-flex items-center gap-1 rounded-full bg-[#E97824] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#d46515]"
                            >
                              <Check className="h-3 w-3" /> {messages.common.save}
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        {item.specialInstructions ? (
                          <p className="line-clamp-2 rounded-xl bg-[#F8F3EA] px-2.5 py-1 text-[11px] text-[#4e473f] dark:bg-[#171717] dark:text-[#c7beb3]">
                            {messages.common.notePrefix} {item.specialInstructions}
                          </p>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => startEditing(item)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C6A267] transition-colors hover:text-[#E97824]"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>
                            {item.specialInstructions ? messages.cart.editNote : messages.cart.addNote}
                          </span>
                        </button>
                      </div>
                    )}

                    <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                      <div className="inline-flex items-center gap-2 rounded-full border border-[#171717]/12 bg-[#F8F3EA]/70 p-1 dark:border-[#F8F3EA]/12 dark:bg-[#171717]">
                        <button
                          type="button"
                          onClick={() => {
                            haptic("light");
                            decrementItem(item.lineKey);
                          }}
                          aria-label={messages.common.decreaseItemAria.replace("{name}", tProduct(item).name)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#171717] shadow-xs transition-colors hover:text-[#E97824] dark:bg-[#242220] dark:text-[#F8F3EA] sm:h-9 sm:w-9"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <motion.span
                          key={item.quantity}
                          initial={{ scale: 0.8 }}
                          animate={{ scale: 1 }}
                          className="min-w-[22px] text-center text-xs font-bold tabular-nums"
                        >
                          {item.quantity}
                        </motion.span>
                        <button
                          type="button"
                          onClick={() => {
                            haptic("light");
                            incrementItem(item.lineKey);
                          }}
                          disabled={item.quantity >= 99}
                          aria-label={messages.common.increaseItemAria.replace("{name}", tProduct(item).name)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#171717] shadow-xs transition-colors hover:text-[#E97824] disabled:opacity-40 dark:bg-[#242220] dark:text-[#F8F3EA] sm:h-9 sm:w-9"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <span className="text-sm font-bold tabular-nums text-[#171717] dark:text-[#F8F3EA] sm:text-base">
                        {lineTotalLabel}
                      </span>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        {/* Summary Card */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 space-y-5 rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-md dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] sm:p-6">
            <h2 className="font-serif text-2xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
              {messages.cart.summary}
            </h2>

            <div className="space-y-3 border-y border-[#171717]/10 py-4 text-sm dark:border-[#F8F3EA]/10">
              <div className="flex items-center justify-between">
                <span className="text-[#655c52] dark:text-[#a89f93]">
                  {messages.common.subtotal} ({totalCount} {totalCount === 1 ? messages.common.item : messages.common.items})
                </span>
                <span className="font-semibold tabular-nums text-[#171717] dark:text-[#F8F3EA]">
                  {subtotalLabel}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#756b60] dark:text-[#9e9589]">
                  {messages.cart.feesLabel}
                </span>
                <span className="font-medium text-[#C6A267]">
                  {messages.cart.feesPending}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-2xl bg-[#C6A267]/10 p-3 text-xs leading-relaxed text-[#4e473f] dark:text-[#d4cbc0]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#C6A267]" />
              <span>{messages.cart.localPersistNote}</span>
            </div>

            {availability.canOrder ? (
              <Link
                href="/checkout"
                className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-[#E97824] px-6 text-sm font-semibold text-white shadow-lg shadow-[#E97824]/25 transition-all hover:bg-[#d46515] active:scale-[0.98]"
              >
                <span>{messages.cart.proceedToCheckout}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="inline-flex h-13 w-full cursor-not-allowed items-center justify-center gap-2 rounded-full bg-[#171717]/15 px-6 text-sm font-semibold text-[#756b60] dark:bg-[#F8F3EA]/12 dark:text-[#9e9589]"
              >
                <span>
                  {DISABLED_CHECKOUT_LABELS[availability.reason || "paused"]?.[
                    String(locale || "en").toLowerCase().slice(0, 2)
                  ] || DISABLED_CHECKOUT_LABELS.paused.en}
                </span>
              </button>
            )}

            <Link
              href="/menu"
              className="block text-center text-xs font-semibold text-[#655c52] transition-colors hover:text-[#E97824] dark:text-[#a89f93]"
            >
              {messages.cart.addMore}
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
