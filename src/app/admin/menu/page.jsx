import { Suspense } from "react";
import { requireAdminPage } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminMenuClient } from "@/components/admin/AdminMenuClient";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Menu Management — Tashkent Grill House Admin",
};

export default async function AdminMenuPage() {
  const session = await requireAdminPage(PERMISSIONS.menu);
  const admin = createAdminSupabaseClient();

  const [{ data: products }, { data: categories }] = await Promise.all([
    admin.from("products").select("*").order("name", { ascending: true }),
    admin.from("categories").select("*").order("sort_order", { ascending: true }),
  ]);

  return (
    <AdminShell session={session}>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-white/60 dark:bg-[#201f1e]/60" />}>
        <AdminMenuClient
          initialProducts={products || []}
          initialCategories={categories || []}
          role={session.role}
        />
      </Suspense>
    </AdminShell>
  );
}
