import Image from "next/image";

/**
 * Official Tashkent Grill House transparent PNG logo.
 * Preserves full transparency and exact trimmed proportions (1909 × 431).
 * No backgrounds, borders, rings, or shadows.
 */
export function BrandMark({ size = "header", className = "" }) {
  const sizeClasses = {
    header: "w-[138px] min-[360px]:w-[164px] sm:w-[228px]",
    mobile: "w-[164px]",
    footer: "w-[180px] sm:w-[244px]",
    loading: "w-[190px] sm:w-[258px]",
    card: "w-[180px] sm:w-[244px]",
  };

  return (
    <div
      className={`relative aspect-[1909/431] shrink-0 ${sizeClasses[size] || sizeClasses.header} ${className}`}
    >
      <Image
        src="/images/brand/tashkent-logo.png"
        alt="Tashkent Grill House"
        width={1909}
        height={431}
        sizes="(max-width: 640px) 190px, 260px"
        priority={size === "header" || size === "loading"}
        className="h-full w-full object-contain object-left"
      />
    </div>
  );
}
