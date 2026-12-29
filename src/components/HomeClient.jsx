"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowRight,
  MapPin,
  Flame,
  Smartphone,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import { ProductImage } from "@/components/ProductImage";
import { ProductCard } from "@/components/ProductCard";
import { BrandMark } from "@/components/BrandMark";
import { RestaurantGallery } from "@/components/RestaurantGallery";
import { useTelegram } from "@/components/TelegramProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { RESTAURANT_INFO } from "@/data/restaurant";

export function HomeClient({ categories, featuredItems, countsByCategory }) {
  const { isTelegram } = useTelegram();
  const { messages, tCategory } = useLanguage();
  const categoryMap = Object.fromEntries(
    categories.map((cat) => [cat.id, tCategory(cat).name])
  );

  return (
    <div className="space-y-14 pb-8 sm:space-y-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#171717] text-[#F8F3EA]">
        <div className="absolute inset-0">
          <ProductImage
            src="/images/hero/hero-feast.webp"
            alt={messages.home.heroAlt}
            categoryId="from-the-grill"
            imageSource="ai-generated"
            priority
            sizes="100vw"
            className="scale-[1.01] object-center opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#171717] via-[#171717]/65 to-[#171717]/40" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#171717]/90 via-[#171717]/45 to-transparent" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="max-w-2xl space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C6A267]/45 bg-[#171717]/70 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267] backdrop-blur-md">
              <MapPin className="h-3.5 w-3.5 text-[#E97824]" />
              <span>{messages.home.eyebrow}</span>
            </div>

            <div className="space-y-3">
              <h1 className="font-serif text-[44px] font-semibold leading-[1.02] tracking-tight text-[#F8F3EA] sm:text-6xl lg:text-7xl">
                {messages.home.titleLine1} <br className="hidden sm:inline" />
                <span className="text-[#C6A267]">{messages.home.titleLine2}</span>
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-[#e6dfd5]/90 sm:text-lg">
                {messages.home.subtitle}
              </p>
            </div>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
              <Link
                href="/menu"
                className="inline-flex h-13 items-center justify-center gap-2 rounded-full bg-[#E97824] px-7 text-sm font-semibold text-white shadow-lg shadow-[#E97824]/30 transition-all hover:-translate-y-0.5 hover:bg-[#d46515] active:scale-[0.98]"
              >
                <span>{messages.common.orderNow}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/menu?category=from-the-grill"
                className="inline-flex h-13 items-center justify-center gap-2 rounded-full border border-[#F8F3EA]/25 bg-[#F8F3EA]/10 px-7 text-sm font-semibold text-[#F8F3EA] backdrop-blur-md transition-all hover:border-[#C6A267]/60 hover:bg-[#F8F3EA]/15"
              >
                <Flame className="h-4 w-4 text-[#E97824]" />
                <span>{messages.common.fromTheGrill}</span>
              </Link>
            </div>

            <p className="flex items-start gap-2 pt-2 text-xs leading-relaxed text-[#d4cbc0]/85 sm:text-sm">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C6A267]" />
              <span>{RESTAURANT_INFO.address.formatted}</span>
            </p>
          </motion.div>
        </div>
      </section>

      {/* Menu Categories */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-end justify-between gap-4 sm:mb-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
              {messages.home.categoriesEyebrow}
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#171717] dark:text-[#F8F3EA] sm:text-4xl">
              {messages.home.categoriesTitle}
            </h2>
          </div>
          <Link
            href="/menu"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-[#E97824] transition-colors hover:text-[#d46515]"
          >
            <span>{messages.common.seeAll}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {categories.map((category, index) => {
            const locCat = tCategory(category);
            return (
              <motion.div
                key={category.id}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.3, delay: Math.min(index * 0.04, 0.24) }}
              >
                <Link
                  href={`/menu?category=${category.slug}`}
                  className="group relative block aspect-[4/3] overflow-hidden rounded-3xl border border-[#171717]/10 bg-[#1c1a18] shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:border-[#C6A267]/55 dark:border-[#F8F3EA]/10"
                >
                  <ProductImage
                    src={category.image}
                    alt={locCat.name}
                    categoryId={category.id}
                    imageSource={category.imageSource}
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    className="opacity-85 group-hover:scale-105 group-hover:opacity-100"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#171717]/92 via-[#171717]/35 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4">
                    <p className="font-serif text-lg font-semibold leading-tight text-[#F8F3EA] sm:text-xl">
                      {locCat.name}
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-[#C6A267]">
                      {messages.common.dishesCount.replace(
                        "{count}",
                        String(countsByCategory[category.id] || 0)
                      )}
                    </p>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Popular / Signature Dishes */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-end justify-between gap-4 sm:mb-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
              {messages.home.popularEyebrow}
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#171717] dark:text-[#F8F3EA] sm:text-4xl">
              {messages.home.popularTitle}
            </h2>
          </div>
          <Link
            href="/menu"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-[#E97824] transition-colors hover:text-[#d46515]"
          >
            <span>{messages.common.fullMenu}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-3">
          {featuredItems.map((item) => (
            <ProductCard
              key={item.id}
              item={item}
              categoryName={categoryMap[item.categoryId]}
            />
          ))}
        </div>
      </section>

      {/* About Us & Our Atmosphere (Full web experience; hidden in Telegram Mini App for fast ordering) */}
      {!isTelegram && (
        <>
          <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-center gap-8 overflow-hidden rounded-[32px] border border-[#C6A267]/30 bg-white p-6 shadow-sm dark:border-[#C6A267]/25 dark:bg-[#201f1e] sm:p-8 lg:grid-cols-12 lg:gap-10">
              <div className="space-y-4 lg:col-span-6">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
                  {messages.home.aboutEyebrow}
                </p>
                <h2 className="font-serif text-3xl font-semibold leading-tight text-[#171717] dark:text-[#F8F3EA] sm:text-4xl">
                  {messages.home.aboutTitle}
                </h2>
                <p className="text-sm leading-relaxed text-[#4e473f] dark:text-[#c7beb3] sm:text-[15px]">
                  {messages.home.aboutBody}
                </p>

                <div className="grid gap-3 pt-2 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[#171717]/8 bg-[#F8F3EA]/70 p-3.5 dark:border-[#F8F3EA]/8 dark:bg-[#171717]/60">
                    <UtensilsCrossed className="h-4 w-4 text-[#E97824]" />
                    <h3 className="mt-2 text-xs font-semibold text-[#171717] dark:text-[#F8F3EA]">
                      {messages.home.menuDishesTitle}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#655c52] dark:text-[#9e9589]">
                      {messages.home.menuDishesSub}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#171717]/8 bg-[#F8F3EA]/70 p-3.5 dark:border-[#F8F3EA]/8 dark:bg-[#171717]/60">
                    <Flame className="h-4 w-4 text-[#E97824]" />
                    <h3 className="mt-2 text-xs font-semibold text-[#171717] dark:text-[#F8F3EA]">
                      {messages.home.josperTitle}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#655c52] dark:text-[#9e9589]">
                      {messages.home.josperSub}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#171717]/8 bg-[#F8F3EA]/70 p-3.5 dark:border-[#F8F3EA]/8 dark:bg-[#171717]/60">
                    <Sparkles className="h-4 w-4 text-[#C6A267]" />
                    <h3 className="mt-2 text-xs font-semibold text-[#171717] dark:text-[#F8F3EA]">
                      {messages.home.halalLabel}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#655c52] dark:text-[#9e9589]">
                      {messages.home.halalSub}
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-[#171717]/10 bg-[#1a1816] shadow-lg dark:border-[#F8F3EA]/10">
                  <Image
                    src="/images/restaurant/dining-room-mural.webp"
                    alt={messages.home.diningAlt}
                    fill
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover object-center"
                  />
                </div>
              </div>
            </div>
          </section>

          <RestaurantGallery />
        </>
      )}

      {/* Compact Telegram Mini App highlight when opened inside Telegram */}
      {isTelegram && (
        <section className="mx-auto max-w-7xl px-4">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#C6A267]/30 bg-white px-4 py-3.5 dark:bg-[#201f1e]">
            <div className="flex items-center gap-3">
              <Smartphone className="h-5 w-5 shrink-0 text-[#E97824]" />
              <div className="leading-snug">
                <p className="text-xs font-semibold text-[#171717] dark:text-[#F8F3EA]">
                  {messages.home.tgBannerTitle}
                </p>
                <p className="text-[11px] text-[#655c52] dark:text-[#9e9589]">
                  {messages.home.tgBannerSub}
                </p>
              </div>
            </div>
            <Link
              href="/menu"
              className="shrink-0 rounded-full bg-[#E97824] px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              {messages.nav.menu}
            </Link>
          </div>
        </section>
      )}

      {/* Visit / Contact & Location Banner with Exact Official Logo */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-6 overflow-hidden rounded-[32px] bg-[#171717] px-6 py-8 text-[#F8F3EA] ring-1 ring-[#C6A267]/30 dark:bg-[#22201d] sm:px-10 sm:py-10 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
              {messages.home.halalLabel} · {messages.home.grillLabel}
            </p>
            <h2 className="font-serif text-2xl font-semibold sm:text-3xl">
              {RESTAURANT_INFO.address.street}
            </h2>
            <p className="text-sm text-[#d4cbc0]">
              {RESTAURANT_INFO.address.city}, {RESTAURANT_INFO.address.state}{" "}
              {RESTAURANT_INFO.address.postalCode}, {RESTAURANT_INFO.address.country}
            </p>
            <p className="max-w-lg text-xs leading-relaxed text-[#a89f93]">
              {messages.home.serviceChargeNotice}
            </p>
            <div className="pt-2">
              <Link
                href="/menu"
                className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-[#E97824] px-6 text-sm font-semibold text-white transition-all hover:bg-[#d46515]"
              >
                <span>{messages.common.browseFullMenu}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="flex items-center justify-center lg:col-span-5">
            <BrandMark size="card" />
          </div>
        </div>
      </section>
    </div>
  );
}
