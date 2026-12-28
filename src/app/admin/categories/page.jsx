import { requireAdminPage } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminCategoriesClient } from "@/components/admin/AdminCategoriesClient";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Categories — Tashkent Grill House Admin",
};

export default async function AdminCategoriesPage() {
  const session = await requireAdminPage(PERMISSIONS.categories);
  const admin = createAdminSupabaseClient();

  const [{ data: categories }, { data: products }] = await Promise.all([
    admin.from("categories").select("*").order("sort_order", { ascending: true }),
    admin.from("products").select("id, category_id"),
  ]);

  const counts = {};
  for (const p of products || []) {
    counts[p.category_id] = (counts[p.category_id] || 0) + 1;
  }

  return (
    <AdminShell session={session}>
      <AdminCategoriesClient initialCategories={categories || []} productCounts={counts} />
    </AdminShell>
  );
}
