import { requireAdminPage } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminStaffClient } from "@/components/admin/AdminStaffClient";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Staff & Permissions — Tashkent Grill House Admin",
};

export default async function AdminStaffPage() {
  const session = await requireAdminPage(PERMISSIONS.staff);
  const admin = createAdminSupabaseClient();

  const { data: staff } = await admin
    .from("admin_users")
    .select("id, auth_user_id, email, telegram_user_id, role, is_active, created_at")
    .order("created_at", { ascending: true });

  return (
    <AdminShell session={session}>
      <AdminStaffClient initialStaff={staff || []} currentAdminId={session.admin.id} />
    </AdminShell>
  );
}
