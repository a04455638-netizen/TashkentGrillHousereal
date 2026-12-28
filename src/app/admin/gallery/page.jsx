import { requireAdminPage } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminGalleryClient } from "@/components/admin/AdminGalleryClient";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Content & Gallery — Tashkent Grill House Admin",
};

export default async function AdminGalleryPage() {
  const session = await requireAdminPage(PERMISSIONS.gallery);
  const admin = createAdminSupabaseClient();

  const { data: settingsRows } = await admin
    .from("restaurant_settings")
    .select("*")
    .in("key", ["gallery", "site_content", "announcement"]);

  const map = Object.fromEntries((settingsRows || []).map((r) => [r.key, r.value]));

  return (
    <AdminShell session={session}>
      <AdminGalleryClient
        initialGallery={map.gallery || { photos: [], banners: [] }}
        initialContent={map.site_content || {}}
        initialAnnouncement={map.announcement || { enabled: false, text: "" }}
      />
    </AdminShell>
  );
}
