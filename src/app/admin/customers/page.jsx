import { requireAdminPage } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminCustomersClient } from "@/components/admin/AdminCustomersClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Customers — Tashkent Grill House Admin",
};

export default async function AdminCustomersPage() {
  const session = await requireAdminPage(PERMISSIONS.customers);
  return (
    <AdminShell session={session}>
      <AdminCustomersClient />
    </AdminShell>
  );
}
