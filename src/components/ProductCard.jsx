"use client";

import Link from "next/link";
import { Plus, Minus, Clock, Star, Leaf, Flame, Ban } from "lucide-react";
import { motion } from "motion/react";
import { ProductImage } from "@/components/ProductImage";
import { formatUSD } from "@/lib/format";
import { useCartStore } from "@/stores/cartStore";
import { useHasHydrated } from "@/hooks/useHasHydrated";
import { useToast } from "@/components/ToastProvider";
import { useTelegram } from "@/components/TelegramProvider";
import { useLanguage } from "@/components/LanguageProvider";

export function ProductCard({ item, categoryName = null, priority = false }) {
  const hydrated = useHasHydrated();
  const addItem = useCartStore((state) => state.addItem);
  const incrementItem = useCartStore((state) => state.incrementItem);
  const decrementItem = useCartStore((state) => state.decrementItem);
  const defaultLineKey = `${item.id}::`;
  const qtyInCart = useCartStore((state) => {
    const line = state.items.find((entry) => entry.lineKey === defaultLineKey);
    return line ? line.quantity : 0;
  });

  const { showToast } = useToast();
  const { haptic } = useTelegram();
  const { messages, tProduct } = useLanguage();
  const locProduct = tProduct(item);

  const formattedPrice = formatUSD(item.priceCents);
  const isPricePending = !item.priceVerified || formattedPrice === null;
  const isSoldOut = !isPricePending && !item.isAvailable;
  const isOrderable = !isPricePending && item.isAvailable;
  const activeQty = hydrated ? qtyInCart : 0;

  const handleQuickAdd = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isOrderable) {
      haptic("warning");
      showToast(
        isSoldOut ? messages.common.soldOutToast : messages.common.pricePendingToast,
        "info"
      );
      return;
    }
    const result = addItem(item, 1, "");
    if (result.added) {
      haptic("success");
      showToast(`${messages.common.added}: ${locProduct.name}`);
    }
  };

  const handleIncrement = (event) => {
    event.preventDefault();
    event.stopPropagation();
    haptic("light");
    incrementItem(defaultLineKey);
  };

  const handleDecrement = (event) => {
    event.preventDefault();
    event.stopPropagation();
    haptic("light");
    decrementItem(defaultLineKey);
  };

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-[#171717]/10 bg-white shadow-[0_8px_28px_-14px_rgba(23,23,23,0.18)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#C6A267]/50 hover:shadow-[0_18px_38px_-18px_rgba(23,23,23,0.28)] dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] dark:hover:border-[#C6A267]/45"
    >
      <Link
        href={`/product/${item.slug}`}
        className="flex h-full flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#E97824]"
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden">
          <ProductImage
            src={item.image}
            alt={locProduct.name}
            categoryId={item.categoryId}
            imageSource={item.imageSource}
            priority={priority}
            className={
              isSoldOut
                ? "opacity-55 grayscale-[25%] transition-all"
                : "group-hover:scale-105"
            }
          />
          {item.isHit && isOrderable && (
            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#171717]/82 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#C6A267] backdrop-blur-md ring-1 ring-[#C6A267]/45">
              <Star className="h-2.5 w-2.5 fill-[#C6A267]" />
              {messages.common.hit}
            </span>
          )}
          {!item.isHit && item.isFeatured && isOrderable && (
            <span className="absolute left-3 top-3 rounded-full bg-[#171717]/80 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#C6A267] backdrop-blur-md ring-1 ring-[#C6A267]/40">
              {messages.common.signature}
            </span>
          )}
          {isSoldOut && (
            <span className="absolute left-2 top-2 inline-flex max-w-[calc(100%-16px)] items-center gap-1 whitespace-nowrap rounded-full bg-red-600/92 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em] text-white shadow-sm backdrop-blur-md ring-1 ring-white/25 min-[360px]:left-3 min-[360px]:top-3 min-[360px]:px-2.5 min-[360px]:py-1 min-[360px]:text-[10px]">
              <Ban className="h-2.5 w-2.5 shrink-0 min-[360px]:h-3 min-[360px]:w-3" />
              <span className="truncate">{messages.common.soldOut}</span>
            </span>
          )}
          {isPricePending && (
            <span className="absolute left-2 top-2 inline-flex max-w-[calc(100%-16px)] items-center gap-1 whitespace-nowrap rounded-full bg-[#171717]/88 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.06em] text-[#F8F3EA] backdrop-blur-md ring-1 ring-[#F8F3EA]/20 min-[360px]:left-3 min-[360px]:top-3 min-[360px]:px-2.5 min-[360px]:py-1 min-[360px]:text-[10px]">
              <Clock className="h-2.5 w-2.5 shrink-0 text-[#C6A267] min-[360px]:h-3 min-[360px]:w-3" />
              <span className="truncate">{messages.common.pricePendingShort}</span>
            </span>
          )}
          {(item.isVegetarian || item.isSpicy) && (
            <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
              {item.isVegetarian && (
                <span
                  title={messages.common.vegetarian}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#171717]/75 text-emerald-400 backdrop-blur-md"
                >
                  <Leaf className="h-3.5 w-3.5" />
                </span>
              )}
              {item.isSpicy && (
                <span
                  title={messages.common.spicy}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#171717]/75 text-[#E97824] backdrop-blur-md"
                >
                  <Flame className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col p-3.5 sm:p-4">
          {categoryName && (
            <span className="mb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C6A267]">
              {categoryName}
            </span>
          )}
          <h3 className="line-clamp-2 font-serif text-[15px] font-semibold leading-snug text-[#171717] transition-colors group-hover:text-[#E97824] dark:text-[#F8F3EA] min-[360px]:text-[17px] sm:text-[20px]">
            {locProduct.name}
          </h3>

          <div className="mt-auto flex items-center justify-between gap-2 pt-3.5">
            {isPricePending ? (
              <span className="text-xs font-medium text-[#756b60] dark:text-[#9e9589]">
                {messages.common.pricePending}
              </span>
            ) : (
              <span
                className={`text-[15px] font-semibold tracking-tight sm:text-base ${
                  isSoldOut
                    ? "text-[#756b60] dark:text-[#9e9589]"
                    : "text-[#171717] dark:text-[#F8F3EA]"
                }`}
              >
                {formattedPrice}
              </span>
            )}

            {isOrderable && activeQty > 0 ? (
              <div
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#171717] p-0.5 text-[#F8F3EA] shadow-sm dark:bg-[#E97824]"
              >
                <button
                  type="button"
                  onClick={handleDecrement}
                  aria-label={messages.common.decreaseItemAria.replace("{name}", locProduct.name)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-white/15 active:scale-95"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <motion.span
                  key={activeQty}
                  initial={{ scale: 0.78 }}
                  animate={{ scale: 1 }}
                  className="min-w-[20px] text-center text-xs font-bold tabular-nums"
                >
                  {activeQty}
                </motion.span>
                <button
                  type="button"
                  onClick={handleIncrement}
                  aria-label={messages.common.increaseItemAria.replace("{name}", locProduct.name)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-white/15 active:scale-95"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleQuickAdd}
                disabled={!isOrderable}
                aria-label={
                  isOrderable
                    ? messages.common.addItemAria.replace("{name}", locProduct.name)
                    : isSoldOut
                    ? `${locProduct.name} — ${messages.common.soldOut}`
                    : messages.common.unavailablePriceAria.replace("{name}", locProduct.name)
                }
                className={
                  isOrderable
                    ? "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E97824] text-white shadow-sm shadow-[#E97824]/30 transition-all hover:scale-105 hover:bg-[#d46515] active:scale-95"
                    : "inline-flex h-9 w-9 shrink-0 cursor-not-allowed items-center justify-center rounded-full border border-[#171717]/10 bg-[#171717]/5 text-[#756b60] dark:border-[#F8F3EA]/10 dark:bg-[#F8F3EA]/5 dark:text-[#9e9589]"
                }
              >
                {isOrderable ? (
                  <Plus className="h-4 w-4 stroke-[2.5]" />
                ) : isSoldOut ? (
                  <Ban className="h-4 w-4 text-red-500/80" />
                ) : (
                  <Clock className="h-4 w-4" />
                )}
              </button>
            )}
          </div>
        </div>
      </Link>
    </motion.article>
  );
}
