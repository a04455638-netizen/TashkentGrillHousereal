import { notFound } from "next/navigation";
import { ProductDetailClient } from "@/components/ProductDetailClient";
import { fetchMenuFromSupabaseOrLocal } from "@/lib/supabase/menuRepository";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const dynamicParams = true;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { items } = await fetchMenuFromSupabaseOrLocal();
  const item = items.find((entry) => entry.slug === slug);
  if (!item) {
    return { title: "Dish Not Found — Tashkent Grill House" };
  }
  return {
    title: `${item.name} — Tashkent Grill House`,
    description: item.description || `${item.name} at Tashkent Grill House, Naperville, IL.`,
  };
}

export default async function ProductPage({ params }) {
  const { slug } = await params;
  const { categories, items } = await fetchMenuFromSupabaseOrLocal();
  const item = items.find((entry) => entry.slug === slug);
  if (!item) {
    notFound();
  }
  const category = categories.find((c) => c.id === item.categoryId) || null;
  const relatedItems = items
    .filter((c) => c.categoryId === item.categoryId && c.id !== item.id)
    .slice(0, 4);

  return (
    <ProductDetailClient
      item={item}
      category={category}
      relatedItems={relatedItems}
    />
  );
}
