import { requireAdminPage } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminOrdersClient } from "@/components/admin/AdminOrdersClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Orders — Tashkent Grill House Admin",
};

export default async function AdminOrdersPage() {
  const session = await requireAdminPage(PERMISSIONS.orders);

  return (
    <AdminShell session={session}>
      <AdminOrdersClient role={session.role} />
    </AdminShell>
  );
}
