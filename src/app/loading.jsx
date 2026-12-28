import { BrandMark } from "@/components/BrandMark";

export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="flex flex-col items-center gap-4 pb-10">
        <BrandMark size="loading" />
        <div className="h-1.5 w-36 overflow-hidden rounded-full bg-[#171717]/10 dark:bg-[#F8F3EA]/10">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-[#E97824]" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-64 animate-pulse rounded-3xl bg-[#171717]/8 dark:bg-[#F8F3EA]/8"
          />
        ))}
      </div>
    </div>
  );
}
