import { requireAdminPage } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminSystemClient } from "@/components/admin/AdminSystemClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "System Health — Tashkent Grill House Admin",
};

export default async function AdminSystemPage() {
  const session = await requireAdminPage(PERMISSIONS.system);
  return (
    <AdminShell session={session}>
      <AdminSystemClient />
    </AdminShell>
  );
}
