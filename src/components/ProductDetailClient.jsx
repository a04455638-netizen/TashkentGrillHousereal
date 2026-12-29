"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Minus,
  Plus,
  ShoppingBag,
  Clock,
  Info,
  Check,
  Star,
  Leaf,
  Flame,
  Ban,
} from "lucide-react";
import { RESTAURANT_INFO } from "@/data/restaurant";
import { ProductImage } from "@/components/ProductImage";
import { ProductCard } from "@/components/ProductCard";
import { useCartStore } from "@/stores/cartStore";
import { useToast } from "@/components/ToastProvider";
import { useTelegram } from "@/components/TelegramProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  calculateLineTotalCents,
  formatUSD,
} from "@/lib/format";

export function ProductDetailClient({ item, category, relatedItems }) {
  const router = useRouter();
  const addItem = useCartStore((state) => state.addItem);
  const { showToast } = useToast();
  const { haptic } = useTelegram();
  const { messages, tCategory, tProduct } = useLanguage();
  const locItem = tProduct(item);
  const locCat = category ? tCategory(category) : null;

  const gallery =
    Array.isArray(item.gallery) && item.gallery.length > 0
      ? item.gallery
      : [item.image];
  const [activeImage, setActiveImage] = useState(gallery[0]);
  const [quantity, setQuantity] = useState(1);
  const [instructions, setInstructions] = useState("");
  const [justAdded, setJustAdded] = useState(false);

  const unitPriceFormatted = formatUSD(item.priceCents);
  const isPricePending = !item.priceVerified || unitPriceFormatted === null;
  const isSoldOut = !isPricePending && !item.isAvailable;
  const isOrderable = !isPricePending && item.isAvailable;
  const lineTotalFormatted = isOrderable
    ? formatUSD(calculateLineTotalCents(item.priceCents, quantity))
    : null;

  const handleAdd = () => {
    if (!isOrderable) return;
    const result = addItem(item, quantity, instructions);
    if (result.added) {
      haptic("success");
      setJustAdded(true);
      showToast(`${messages.common.added}: ${quantity} × ${locItem.name}`);
      window.setTimeout(() => setJustAdded(false), 1600);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      {/* Breadcrumb & Back */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 rounded-full border border-[#171717]/12 bg-white px-4 py-2 text-xs font-semibold text-[#171717] transition-colors hover:border-[#E97824]/50 hover:text-[#E97824] dark:border-[#F8F3EA]/12 dark:bg-[#201f1e] dark:text-[#F8F3EA]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{messages.common.back}</span>
        </button>

        {category && (
          <Link
            href={`/menu?category=${category.slug}`}
            className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C6A267] hover:text-[#E97824]"
          >
            {locCat?.name}
          </Link>
        )}
      </div>

      {/* Main Layout */}
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Image Panel (supports multiple real photos in product gallery) */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="lg:col-span-6"
        >
          <div className="relative aspect-[4/3] overflow-hidden rounded-[32px] border border-[#171717]/10 bg-[#1b1917] shadow-lg dark:border-[#F8F3EA]/10">
            <ProductImage
              key={activeImage}
              src={activeImage}
              alt={item.name}
              categoryId={item.categoryId}
              imageSource={item.imageSource}
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className={isSoldOut ? "opacity-55 grayscale-[25%]" : ""}
            />
            {isSoldOut && (
              <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-red-600/92 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-white shadow-md backdrop-blur-md ring-1 ring-white/25">
                <Ban className="h-3.5 w-3.5" />
                {messages.common.soldOut}
              </span>
            )}
            {item.isFeatured && isOrderable && (
              <span className="absolute left-4 top-4 rounded-full bg-[#171717]/80 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C6A267] backdrop-blur-md ring-1 ring-[#C6A267]/40">
                {messages.common.signatureDish}
              </span>
            )}
          </div>

          {gallery.length > 1 && (
            <div className="mt-3 flex gap-2.5">
              {gallery.map((imgPath, idx) => {
                const selected = activeImage === imgPath;
                return (
                  <button
                    key={imgPath}
                    type="button"
                    onClick={() => {
                      haptic("selection");
                      setActiveImage(imgPath);
                    }}
                    aria-label={`View photo ${idx + 1} of ${item.name}`}
                    className={`relative aspect-[4/3] w-24 overflow-hidden rounded-2xl border-2 transition-all ${
                      selected
                        ? "border-[#E97824] shadow-md"
                        : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <ProductImage
                      src={imgPath}
                      alt={`${item.name} photo ${idx + 1}`}
                      categoryId={item.categoryId}
                      imageSource={item.imageSource}
                      sizes="96px"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </motion.div>

        {/* Details & Ordering Panel */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05 }}
          className="flex flex-col lg:col-span-6"
        >
          <div className="space-y-4">
            <div>
              {category && (
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
                  {locCat?.name}
                </p>
              )}
              <h1 className="mt-1 font-serif text-3xl font-semibold leading-tight text-[#171717] dark:text-[#F8F3EA] sm:text-5xl">
                {locItem.name}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {isPricePending ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-[#C6A267]/40 bg-[#C6A267]/12 px-4 py-1.5 text-sm font-semibold text-[#C6A267]">
                  <Clock className="h-4 w-4" />
                  {messages.common.pricePending}
                </span>
              ) : isSoldOut ? (
                <>
                  <span className="text-2xl font-bold tracking-tight text-[#756b60] dark:text-[#9e9589] sm:text-3xl">
                    {unitPriceFormatted}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/12 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.12em] text-red-700 dark:text-red-300">
                    <Ban className="h-3.5 w-3.5" />
                    {messages.common.soldOut}
                  </span>
                </>
              ) : (
                <span className="text-2xl font-bold tracking-tight text-[#E97824] sm:text-3xl">
                  {unitPriceFormatted}
                </span>
              )}
            </div>

            <div className="rounded-2xl border border-[#171717]/10 bg-white p-4 dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#756b60] dark:text-[#9e9589]">
                  {messages.product.menuDescription}
                </p>
                {item.isHit && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#C6A267]/15 px-2 py-0.5 text-[10px] font-semibold text-[#C6A267]">
                    <Star className="h-2.5 w-2.5 fill-[#C6A267]" /> {messages.common.hit}
                  </span>
                )}
                {item.isVegetarian && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                    <Leaf className="h-2.5 w-2.5" /> {messages.common.vegetarian}
                  </span>
                )}
                {item.isSpicy && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E97824]/15 px-2 py-0.5 text-[10px] font-semibold text-[#E97824]">
                    <Flame className="h-2.5 w-2.5" /> {messages.common.spicy}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4e473f] dark:text-[#d4cbc0]">
                {locItem.description}
              </p>
              <p className="mt-3 flex items-start gap-2 border-t border-[#171717]/8 pt-2.5 text-[11px] text-[#756b60] dark:border-[#F8F3EA]/8 dark:text-[#9e9589]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C6A267]" />
                <span>{RESTAURANT_INFO.allergenNotice}</span>
              </p>
            </div>
          </div>

          {/* Quantity & Special Instructions */}
          <div className="mt-6 space-y-5">
            {isOrderable ? (
              <>
                <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#171717]/10 bg-white px-4 py-3 dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
                  <span className="text-sm font-semibold text-[#171717] dark:text-[#F8F3EA]">
                    {messages.product.quantity}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        haptic("light");
                        setQuantity((q) => Math.max(1, q - 1));
                      }}
                      disabled={quantity <= 1}
                      aria-label="Decrease quantity"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#171717]/15 text-[#171717] transition-colors hover:border-[#E97824] hover:text-[#E97824] disabled:opacity-40 dark:border-[#F8F3EA]/15 dark:text-[#F8F3EA]"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span
                      aria-live="polite"
                      className="min-w-[28px] text-center text-base font-bold tabular-nums"
                    >
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        haptic("light");
                        setQuantity((q) => Math.min(99, q + 1));
                      }}
                      aria-label="Increase quantity"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#171717]/15 text-[#171717] transition-colors hover:border-[#E97824] hover:text-[#E97824] dark:border-[#F8F3EA]/15 dark:text-[#F8F3EA]"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="special-instructions"
                    className="mb-2 block text-sm font-semibold text-[#171717] dark:text-[#F8F3EA]"
                  >
                    {messages.product.specialInstructions}{" "}
                    <span className="font-normal text-[#756b60] dark:text-[#9e9589]">
                      {messages.common.optional}
                    </span>
                  </label>
                  <textarea
                    id="special-instructions"
                    rows={3}
                    maxLength={240}
                    value={instructions}
                    onChange={(event) => setInstructions(event.target.value)}
                    placeholder={messages.product.instructionsPlaceholder}
                    className="w-full rounded-2xl border border-[#171717]/12 bg-white p-3.5 text-sm text-[#171717] placeholder:text-[#8d8277] focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#201f1e] dark:text-[#F8F3EA] dark:placeholder:text-[#8b8277]"
                  />
                  <p className="mt-1 text-right text-[11px] text-[#756b60] dark:text-[#9e9589]">
                    {instructions.length}/240
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={handleAdd}
                    className={`inline-flex h-14 flex-1 items-center justify-center gap-2.5 rounded-full px-6 text-sm font-semibold text-white shadow-lg transition-all active:scale-[0.98] ${
                      justAdded
                        ? "bg-[#171717] shadow-black/20 dark:bg-[#C6A267] dark:text-[#171717]"
                        : "bg-[#E97824] shadow-[#E97824]/30 hover:bg-[#d46515]"
                    }`}
                  >
                    {justAdded ? (
                      <>
                        <Check className="h-5 w-5" />
                        <span>{messages.common.addedToBag}</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="h-5 w-5" />
                        <span>{messages.product.addToCartWithPrice} · {lineTotalFormatted}</span>
                      </>
                    )}
                  </button>
                  <Link
                    href="/cart"
                    className="inline-flex h-14 items-center justify-center rounded-full border border-[#171717]/15 bg-white px-6 text-sm font-semibold text-[#171717] transition-colors hover:border-[#E97824] hover:text-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#201f1e] dark:text-[#F8F3EA]"
                  >
                    {messages.product.viewBag}
                  </Link>
                </div>
              </>
            ) : isSoldOut ? (
              <div className="rounded-2xl border border-red-500/35 bg-red-500/10 p-5">
                <p className="text-sm font-bold text-red-800 dark:text-red-300">
                  {messages.common.soldOut}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#4e473f] dark:text-[#d4cbc0]">
                  {messages.common.soldOutNote}
                </p>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="mt-4 inline-flex h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-full bg-[#171717]/15 px-5 text-sm font-semibold text-[#756b60] dark:bg-[#F8F3EA]/12 dark:text-[#9e9589]"
                >
                  <Ban className="h-4 w-4" />
                  <span>{messages.common.soldOut}</span>
                </button>
                <Link
                  href="/menu"
                  className="mt-3 inline-flex h-10 items-center rounded-full bg-[#171717] px-5 text-xs font-semibold text-[#F8F3EA] hover:bg-[#E97824] dark:bg-[#F8F3EA] dark:text-[#171717]"
                >
                  {messages.product.browseAvailable}
                </Link>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#C6A267]/35 bg-[#C6A267]/10 p-5">
                <p className="text-sm font-semibold text-[#171717] dark:text-[#F8F3EA]">
                  {messages.product.unavailableTitle}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#4e473f] dark:text-[#d4cbc0]">
                  {messages.product.pricePendingBody}
                </p>
                <Link
                  href="/menu"
                  className="mt-4 inline-flex h-10 items-center rounded-full bg-[#171717] px-5 text-xs font-semibold text-[#F8F3EA] hover:bg-[#E97824] dark:bg-[#F8F3EA] dark:text-[#171717]"
                >
                  {messages.product.browsePriced}
                </Link>
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* Related Dishes */}
      {relatedItems.length > 0 && (
        <section className="mt-16 border-t border-[#171717]/10 pt-10 dark:border-[#F8F3EA]/10">
          <div className="mb-6 flex items-baseline justify-between gap-4">
            <h2 className="font-serif text-2xl font-semibold text-[#171717] dark:text-[#F8F3EA] sm:text-3xl">
              {messages.product.moreFrom} {locCat?.name || messages.product.thisSection}
            </h2>
            {category && (
              <Link
                href={`/menu?category=${category.slug}`}
                className="text-sm font-semibold text-[#E97824] hover:text-[#d46515]"
              >
                {messages.common.seeAll}
              </Link>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
            {relatedItems.map((related) => (
              <ProductCard key={related.id} item={related} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
