"use client";

import Image from "next/image";
import { useState } from "react";
import { UtensilsCrossed } from "lucide-react";
import { getImageSourceLabel } from "@/lib/format";
import { useLanguage } from "@/components/LanguageProvider";

/**
 * Optimized Next.js Image wrapper with graceful fallback to a localized
 * category placeholder card if an image is missing or fails to load.
 */
export function ProductImage({
  src,
  alt,
  categoryId = "main-courses",
  imageSource = "placeholder",
  priority = false,
  sizes = "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw",
  className = "",
  showSourceTag = false,
}) {
  const { tCategory } = useLanguage();
  const fallbackSrc = `/images/menu/placeholders/${categoryId}.svg`;
  const [imgSrc, setImgSrc] = useState(src || fallbackSrc);
  const [didFallback, setDidFallback] = useState(false);

  const isSvg = !imgSrc || imgSrc.endsWith(".svg");
  const effectiveSource = didFallback ? "placeholder" : imageSource;

  if (isSvg) {
    const locCatName = tCategory({ id: categoryId, slug: categoryId, name: categoryId })?.name || "Tashkent Grill House";
    return (
      <div
        role="img"
        aria-label={alt || locCatName}
        className={`relative flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#23201c] via-[#1b1917] to-[#141312] p-4 text-center ${className}`}
      >
        <div className="pointer-events-none absolute inset-3 rounded-2xl border border-[#C6A267]/20" />
        <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#C6A267]/35 bg-[#C6A267]/10 text-[#C6A267]">
          <UtensilsCrossed className="h-5 w-5" />
        </div>
        <p className="mt-3 line-clamp-2 max-w-[85%] text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
          {locCatName}
        </p>
        <p className="mt-1 font-serif text-xs tracking-wide text-[#F8F3EA]/55">
          Tashkent Grill House
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#1b1917]">
      <Image
        src={imgSrc}
        alt={alt}
        fill
        priority={priority}
        sizes={sizes}
        onError={() => {
          if (!didFallback) {
            setDidFallback(true);
            setImgSrc(fallbackSrc);
          }
        }}
        className={`object-cover transition-transform duration-500 ease-out ${className}`}
      />
      {showSourceTag && effectiveSource === "restaurant" && (
        <span className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-full bg-[#171717]/80 px-2.5 py-1 text-[10px] font-medium tracking-wide text-[#C6A267] backdrop-blur-sm ring-1 ring-[#C6A267]/45">
          {getImageSourceLabel(effectiveSource)}
        </span>
      )}
    </div>
  );
}
