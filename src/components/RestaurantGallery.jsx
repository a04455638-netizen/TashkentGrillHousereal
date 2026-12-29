"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { X, ChevronLeft, ChevronRight, Expand } from "lucide-react";
import { GALLERY_CATEGORIES, RESTAURANT_GALLERY } from "@/data/gallery";
import { useLanguage } from "@/components/LanguageProvider";

export function RestaurantGallery() {
  const { messages } = useLanguage();
  const g = messages.gallery;
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [activeIndex, setActiveIndex] = useState(null);
  const pointerStartX = useRef(null);

  const visiblePhotos =
    selectedCategory === "all"
      ? RESTAURANT_GALLERY
      : RESTAURANT_GALLERY.filter((item) => item.category === selectedCategory);

  const activePhoto =
    activeIndex !== null && visiblePhotos[activeIndex]
      ? visiblePhotos[activeIndex]
      : null;

  const closeViewer = useCallback(() => setActiveIndex(null), []);

  const showPrev = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null || visiblePhotos.length === 0) return null;
      return (prev - 1 + visiblePhotos.length) % visiblePhotos.length;
    });
  }, [visiblePhotos.length]);

  const showNext = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null || visiblePhotos.length === 0) return null;
      return (prev + 1) % visiblePhotos.length;
    });
  }, [visiblePhotos.length]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") closeViewer();
      if (event.key === "ArrowLeft") showPrev();
      if (event.key === "ArrowRight") showNext();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeIndex, closeViewer, showPrev, showNext]);

  const handlePointerDown = (event) => {
    pointerStartX.current = event.clientX;
  };

  const handlePointerUp = (event) => {
    if (pointerStartX.current === null) return;
    const delta = event.clientX - pointerStartX.current;
    pointerStartX.current = null;
    if (Math.abs(delta) < 50) return;
    if (delta > 0) showPrev();
    else showNext();
  };

  return (
    <section
      id="gallery"
      className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
      aria-labelledby="gallery-heading"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
            {g.eyebrow}
          </p>
          <h2
            id="gallery-heading"
            className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#171717] dark:text-[#F8F3EA] sm:text-4xl"
          >
            {g.title}
          </h2>
          <p className="mt-1.5 max-w-xl text-sm text-[#655c52] dark:text-[#a89f93]">
            {g.subtitle}
          </p>
        </div>

        {/* Filter Chips */}
        <div
          role="tablist"
          aria-label={g.ariaLabel}
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0"
        >
          {GALLERY_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setActiveIndex(null);
                }}
                className={`relative isolate shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "text-white"
                    : "border border-[#171717]/12 bg-white text-[#4e473f] hover:border-[#C6A267]/50 dark:border-[#F8F3EA]/12 dark:bg-[#201f1e] dark:text-[#d4cbc0]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="gallery-filter-pill"
                    className="absolute inset-0 z-0 rounded-full bg-[#171717] dark:bg-[#E97824]"
                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                  />
                )}
                <span className="relative z-10">{g[`cat_${cat.id}`] || cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Responsive Gallery Grid */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visiblePhotos.map((photo, index) => {
          const isWide = photo.category === "branding";
          const title = g[`${photo.id}_title`] || photo.title;
          const categoryLabel = g[`${photo.id}_label`] || photo.categoryLabel;
          return (
            <motion.button
              key={photo.id}
              type="button"
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.22, delay: Math.min(index * 0.03, 0.12) }}
              onClick={() => setActiveIndex(index)}
              aria-label={g.viewFullscreen.replace("{title}", title)}
              className={`group relative overflow-hidden rounded-3xl border border-[#171717]/10 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#C6A267]/55 hover:shadow-xl dark:border-[#F8F3EA]/10 ${
                isWide
                  ? "sm:col-span-2 lg:col-span-3 flex min-h-[200px] flex-col items-center justify-center bg-white p-8 dark:bg-[#201f1e]"
                  : "aspect-[4/3] bg-[#1a1816]"
              }`}
            >
              {isWide ? (
                <>
                  <div className="relative h-16 w-full max-w-[320px] sm:h-20 sm:max-w-[380px]">
                    <Image
                      src={photo.src}
                      alt={title}
                      fill
                      sizes="(max-width: 640px) 320px, 380px"
                      className="object-contain object-center transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
                    {categoryLabel}
                  </p>
                  <p className="mt-1 font-serif text-xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
                    {title}
                  </p>
                </>
              ) : (
                <>
                  <Image
                    src={photo.src}
                    alt={title}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className={
                      photo.fit === "contain"
                        ? "object-contain object-center p-3 sm:p-5 transition-transform duration-500 group-hover:scale-[1.02]"
                        : "object-cover object-center transition-transform duration-500 group-hover:scale-105"
                    }
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#171717]/85 via-transparent to-transparent opacity-90 transition-opacity group-hover:opacity-100" />
                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
                      {categoryLabel}
                    </p>
                    <p className="mt-0.5 font-serif text-xl font-semibold text-[#F8F3EA]">
                      {title}
                    </p>
                  </div>
                </>
              )}
              <span className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#171717]/75 text-[#F8F3EA] backdrop-blur-sm transition-transform group-hover:scale-110">
                <Expand className="h-3.5 w-3.5" />
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* Fullscreen Lightbox Viewer with Swipe & Keyboard Controls */}
      <AnimatePresence>
        {activePhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-modal="true"
            aria-label={g[`${activePhoto.id}_title`] || activePhoto.title}
            className="fixed inset-0 z-50 flex flex-col justify-between bg-[#0f0f0f]/96 p-4 text-[#F8F3EA] backdrop-blur-md sm:p-6"
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
                  {g[`${activePhoto.id}_label`] || activePhoto.categoryLabel} · {activeIndex + 1} / {visiblePhotos.length}
                </p>
                <h3 className="font-serif text-xl font-semibold sm:text-2xl">
                  {g[`${activePhoto.id}_title`] || activePhoto.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeViewer}
                aria-label={g.closeViewer}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#F8F3EA]/20 bg-white/10 text-[#F8F3EA] transition-colors hover:border-[#E97824] hover:bg-[#E97824]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Active Image */}
            <div className="relative my-4 flex flex-1 items-center justify-center overflow-hidden">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  showPrev();
                }}
                aria-label={g.prevPhoto}
                className="absolute left-2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#F8F3EA]/20 bg-[#171717]/75 text-[#F8F3EA] backdrop-blur-sm transition-colors hover:border-[#E97824] hover:bg-[#E97824] sm:left-4"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <motion.div
                key={activePhoto.id}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.24 }}
                className={`relative h-full w-full max-w-5xl overflow-hidden rounded-2xl`}
              >
                <Image
                  src={activePhoto.src}
                  alt={g[`${activePhoto.id}_title`] || activePhoto.title}
                  fill
                  sizes="100vw"
                  className="object-contain object-center select-none"
                  draggable={false}
                />
              </motion.div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  showNext();
                }}
                aria-label={g.nextPhoto}
                className="absolute right-2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#F8F3EA]/20 bg-[#171717]/75 text-[#F8F3EA] backdrop-blur-sm transition-colors hover:border-[#E97824] hover:bg-[#E97824] sm:right-4"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            {/* Caption */}
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs leading-relaxed text-[#d4cbc0] sm:text-sm">
                {g[`${activePhoto.id}_caption`] || activePhoto.caption}
              </p>
              <p className="mt-1 text-[10px] text-[#8d8479]">
                {g.swipeHint}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
