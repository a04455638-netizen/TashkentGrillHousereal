import { HomeClient } from "@/components/HomeClient";
import { fetchMenuFromSupabaseOrLocal } from "@/lib/supabase/menuRepository";

export const revalidate = 60;

export default async function HomePage() {
  const { categories, items } = await fetchMenuFromSupabaseOrLocal();
  const featuredItems = items.filter((item) => item.isFeatured && item.isAvailable);
  const countsByCategory = {};
  for (const item of items) {
    countsByCategory[item.categoryId] = (countsByCategory[item.categoryId] || 0) + 1;
  }

  return (
    <HomeClient
      categories={categories}
      featuredItems={featuredItems}
      countsByCategory={countsByCategory}
    />
  );
}
