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
    admin
      .from("orders")
      .select("id, status, payment_status, fulfillment_type, total_cents, is_test, created_at")
      .eq("is_test", false)
      .limit(1000),
    admin
      .from("payments")
      .select("amount_cents, status, is_test, reviewed_at, updated_at, orders!inner(is_test)")
      .eq("is_test", false)
      .eq("orders.is_test", false)
      .limit(1000),
    admin
      .from("order_items")
      .select("product_name_snapshot, quantity, line_total_cents, orders!inner(is_test, payment_status, status)")
      .eq("orders.is_test", false)
      .eq("orders.payment_status", "APPROVED")
      .neq("orders.status", "cancelled")
      .limit(2000),
  ]);

  const allOrders = (orders || []).filter((o) => !o.is_test);
  const approved = (payments || []).filter(
    (p) => p.status === "APPROVED" && !p.is_test && !p.orders?.is_test
  );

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
  const fulfillmentCounts = { pickup: 0 };
  for (const o of allOrders) {
    statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
    fulfillmentCounts.pickup += 1;
  }

  const dishTotals = {};
  for (const item of orderItems || []) {
    if (item.orders?.is_test || item.orders?.payment_status !== "APPROVED" || item.orders?.status === "cancelled") {
      continue;
    }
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
