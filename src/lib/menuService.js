import { CATEGORIES, MENU_ITEMS } from "@/data/menu";

/**
 * Phase 1 Data Access Layer (local structured data).
 *
 * Designed as an async repository interface so Phase 2 can swap the
 * implementation with Supabase queries against `categories` and `products`
 * tables without modifying page or component code.
 */

export function getCategoriesSync() {
  return [...CATEGORIES].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getMenuItemsSync() {
  return [...MENU_ITEMS];
}

export function getCategoryByIdSync(categoryId) {
  return CATEGORIES.find((cat) => cat.id === categoryId) || null;
}

export function getCategoryBySlugSync(slug) {
  return CATEGORIES.find((cat) => cat.slug === slug) || null;
}

export function getFeaturedItemsSync() {
  return MENU_ITEMS.filter((item) => item.isFeatured && item.isAvailable);
}

export function getMenuItemBySlugSync(slug) {
  return MENU_ITEMS.find((item) => item.slug === slug) || null;
}

export function getRelatedItemsSync(item, limit = 4) {
  if (!item) return [];
  return MENU_ITEMS.filter(
    (candidate) =>
      candidate.categoryId === item.categoryId && candidate.id !== item.id
  ).slice(0, limit);
}

export function getMenuCountsByCategorySync() {
  const counts = {};
  for (const item of MENU_ITEMS) {
    counts[item.categoryId] = (counts[item.categoryId] || 0) + 1;
  }
  return counts;
}

export async function getCategories() {
  return getCategoriesSync();
}

export async function getMenuItems({ categoryId = null, query = "" } = {}) {
  const normalizedQuery = query.trim().toLowerCase();
  return MENU_ITEMS.filter((item) => {
    const matchesCategory =
      !categoryId || categoryId === "all" || item.categoryId === categoryId;
    if (!matchesCategory) return false;
    if (!normalizedQuery) return true;
    const category = getCategoryByIdSync(item.categoryId);
    return (
      item.name.toLowerCase().includes(normalizedQuery) ||
      item.slug.toLowerCase().includes(normalizedQuery) ||
      (category?.name.toLowerCase().includes(normalizedQuery) ?? false)
    );
  });
}

export async function getMenuItemBySlug(slug) {
  return getMenuItemBySlugSync(slug);
}

export async function getFeaturedItems() {
  return getFeaturedItemsSync();
}

export async function getPendingPriceItems() {
  return MENU_ITEMS.filter((item) => !item.priceVerified || item.priceCents === null);
}
