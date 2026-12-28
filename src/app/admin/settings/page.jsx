import { requireAdminPage } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminSettingsClient } from "@/components/admin/AdminSettingsClient";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Settings — Tashkent Grill House Admin",
};

export default async function AdminSettingsPage() {
  const session = await requireAdminPage(PERMISSIONS.settings);
  const admin = createAdminSupabaseClient();

  const { data: rows } = await admin.from("restaurant_settings").select("*");
  const settingsMap = Object.fromEntries((rows || []).map((r) => [r.key, r.value]));

  let paymentSettings = null;
  if (session.role === "owner") {
    const { data } = await admin.from("payment_settings").select("*").eq("id", 1).maybeSingle();
    paymentSettings = data || null;
  }

  return (
    <AdminShell session={session}>
      <AdminSettingsClient
        role={session.role}
        initialSettings={settingsMap}
        initialPaymentSettings={paymentSettings}
      />
    </AdminShell>
  );
}
