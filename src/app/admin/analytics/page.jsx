import { requireAdminPage } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminAnalyticsClient } from "@/components/admin/AdminAnalyticsClient";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getChicagoDateKey } from "@/lib/admin/timezone";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Analytics — Tashkent Grill House Admin",
};

export default async function AdminAnalyticsPage() {
  const session = await requireAdminPage(PERMISSIONS.analytics);
  const admin = createAdminSupabaseClient();

  const [{ data: orders }, { data: payments }, { data: orderItems }] = await Promise.all([
    admin.from("orders").select("id, status, fulfillment_type, total_cents, created_at").limit(1000),
    admin.from("payments").select("amount_cents, status, reviewed_at, updated_at").limit(1000),
    admin.from("order_items").select("product_name_snapshot, quantity, line_total_cents").limit(2000),
  ]);

  const allOrders = orders || [];
  const approved = (payments || []).filter((p) => p.status === "APPROVED");

  const totalApprovedRevenueCents = approved.reduce((s, p) => s + (p.amount_cents || 0), 0);
  const avgOrderValueCents =
    approved.length > 0 ? Math.round(totalApprovedRevenueCents / approved.length) : 0;

  // Last 14 Chicago days revenue
  const dailyMap = {};
  for (let i = 13; i >= 0; i--) {
    dailyMap[getChicagoDateKey(new Date(Date.now() - i * 86400000))] = 0;
  }
  for (const p of approved) {
    const k = getChicagoDateKey(p.reviewed_at || p.updated_at);
    if (k in dailyMap) dailyMap[k] += p.amount_cents || 0;
  }

  const statusCounts = {};
  const fulfillmentCounts = { pickup: 0, delivery: 0 };
  for (const o of allOrders) {
    statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
    if (o.fulfillment_type === "delivery") fulfillmentCounts.delivery += 1;
    else fulfillmentCounts.pickup += 1;
  }

  const dishTotals = {};
  for (const item of orderItems || []) {
    if (!dishTotals[item.product_name_snapshot]) {
      dishTotals[item.product_name_snapshot] = { name: item.product_name_snapshot, qty: 0, revenueCents: 0 };
    }
    dishTotals[item.product_name_snapshot].qty += item.quantity || 0;
    dishTotals[item.product_name_snapshot].revenueCents += item.line_total_cents || 0;
  }
  const topDishes = Object.values(dishTotals).sort((a, b) => b.qty - a.qty).slice(0, 10);

  return (
    <AdminShell session={session}>
      <AdminAnalyticsClient
        summary={{
          totalOrders: allOrders.length,
          approvedCount: approved.length,
          totalApprovedRevenueCents,
          avgOrderValueCents,
        }}
        dailySeries={Object.entries(dailyMap).map(([date, cents]) => ({ label: date.slice(5), cents }))}
        statusCounts={statusCounts}
        fulfillmentCounts={fulfillmentCounts}
        topDishes={topDishes}
      />
    </AdminShell>
  );
}
