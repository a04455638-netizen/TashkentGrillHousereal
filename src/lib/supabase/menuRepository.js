import { getCategoriesSync, getMenuItemsSync } from "@/lib/menuService";
import { isSupabasePublicConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Drop-in server menu repository.
 * Queries live Supabase `categories` and `products` tables when configured,
 * otherwise falls back gracefully to local structured data (demo mode).
 */

function mapDbCategory(row) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    nameUz: row.name_uz || null,
    nameRu: row.name_ru || null,
    shortName: row.name,
    description: row.description || "",
    descriptionUz: row.description_uz || null,
    descriptionRu: row.description_ru || null,
    sortOrder: row.sort_order ?? 0,
    image: row.image_url || `/images/menu/placeholders/${row.id}.svg`,
    imageSource: row.image_source || "placeholder",
  };
}

function mapDbProduct(row) {
  const image = row.image_url || `/images/menu/placeholders/${row.category_id}.svg`;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    nameUz: row.name_uz || null,
    nameRu: row.name_ru || null,
    description: row.description || "",
    descriptionUz: row.description_uz || null,
    descriptionRu: row.description_ru || null,
    descriptionVerified: Boolean(row.description_verified),
    priceCents: row.price_cents,
    categoryId: row.category_id,
    image,
    gallery: Array.isArray(row.gallery) && row.gallery.length > 0 ? row.gallery : [image],
    imageSource: row.image_source || "placeholder",
    isPublished: Boolean(row.is_published),
    isAvailable: Boolean(row.is_published && row.is_available && row.price_verified && row.price_cents !== null),
    isFeatured: Boolean(row.is_featured),
    priceVerified: Boolean(row.price_verified && row.price_cents !== null),
    isHit: Boolean(row.is_hit),
    isVegetarian: Boolean(row.is_vegetarian),
    isSpicy: Boolean(row.is_spicy),
    reviewFlag: row.review_flag || null,
  };
}

export async function fetchMenuFromSupabaseOrLocal() {
  if (!isSupabasePublicConfigured()) {
    return {
      source: "local",
      connected: false,
      categories: getCategoriesSync(),
      items: getMenuItemsSync(),
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const [{ data: categories, error: catErr }, { data: products, error: prodErr }] =
      await Promise.all([
        supabase
          .from("categories")
          .select("*")
          .eq("is_active", true)
          .order("sort_order", { ascending: true }),
        supabase
          .from("products")
          .select("*")
          .eq("is_published", true)
          .order("name", { ascending: true }),
      ]);

    if (catErr || prodErr || !categories?.length) {
      return {
        source: "local-fallback",
        connected: false,
        categories: getCategoriesSync(),
        items: getMenuItemsSync(),
      };
    }

    return {
      source: "supabase",
      connected: true,
      categories: categories.map(mapDbCategory),
      items: (products || []).map(mapDbProduct),
    };
  } catch {
    return {
      source: "local-fallback",
      connected: false,
      categories: getCategoriesSync(),
      items: getMenuItemsSync(),
    };
  }
}
