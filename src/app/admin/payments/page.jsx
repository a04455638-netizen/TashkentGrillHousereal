import { requireAdminPage } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminPaymentsLiveClient } from "@/components/admin/AdminPaymentsLiveClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Payment Verification — Tashkent Grill House Admin",
  description: "Protected live manual bank transfer receipt verification queue.",
};

export default async function AdminPaymentsPage() {
  const session = await requireAdminPage(PERMISSIONS.payments);

  return (
    <AdminShell session={session}>
      <AdminPaymentsLiveClient role={session.role} />
    </AdminShell>
  );
}
