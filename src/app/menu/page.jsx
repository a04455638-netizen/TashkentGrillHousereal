import { Suspense } from "react";
import { MenuBrowser } from "@/components/MenuBrowser";
import { fetchMenuFromSupabaseOrLocal } from "@/lib/supabase/menuRepository";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title: "Menu — Tashkent Grill House",
  description:
    "Explore appetizers, soups, kids menu, main courses, charcoal grill selections, salads, sides, and desserts.",
};

function MenuSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="h-10 w-48 animate-pulse rounded-xl bg-[#171717]/10 dark:bg-[#F8F3EA]/10" />
      <div className="mt-6 h-12 max-w-xl animate-pulse rounded-full bg-[#171717]/10 dark:bg-[#F8F3EA]/10" />
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="aspect-[4/5] animate-pulse rounded-3xl bg-[#171717]/8 dark:bg-[#F8F3EA]/8"
          />
        ))}
      </div>
    </div>
  );
}

export default async function MenuPage() {
  const { categories, items } = await fetchMenuFromSupabaseOrLocal();

  return (
    <Suspense fallback={<MenuSkeleton />}>
      <MenuBrowser categories={categories} items={items} />
    </Suspense>
  );
}
