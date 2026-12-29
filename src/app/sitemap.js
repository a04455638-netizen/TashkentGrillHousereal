import { fetchMenuFromSupabaseOrLocal } from "@/lib/supabase/menuRepository";

export const revalidate = 3600;

export default async function sitemap() {
  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "https://tashkent-grill-housereal.vercel.app")
  ).replace(/\/$/, "");

  const { items } = await fetchMenuFromSupabaseOrLocal();

  const staticRoutes = [
    {
      url: `${baseUrl}/`,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/menu`,
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];

  const productRoutes = (items || []).map((item) => ({
    url: `${baseUrl}/product/${item.slug}`,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...staticRoutes, ...productRoutes];
}
