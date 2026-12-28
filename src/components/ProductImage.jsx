"use client";

import Image from "next/image";
import { useState } from "react";
import { getImageSourceLabel } from "@/lib/format";

/**
 * Optimized Next.js Image wrapper with graceful fallback to local category
 * SVG placeholder if an image ever fails to load.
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
  const fallbackSrc = `/images/menu/placeholders/${categoryId}.svg`;
  const [imgSrc, setImgSrc] = useState(src || fallbackSrc);
  const [didFallback, setDidFallback] = useState(false);

  const isSvg = imgSrc.endsWith(".svg");
  const effectiveSource = didFallback ? "placeholder" : imageSource;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#1b1917]">
      <Image
        src={imgSrc}
        alt={alt}
        fill
        priority={priority}
        sizes={sizes}
        unoptimized={isSvg}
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
