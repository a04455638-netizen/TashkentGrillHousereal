import { requireAdminPage } from "@/lib/admin/auth";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { isSameChicagoDay, isWithinLastDays, getChicagoDateKey } from "@/lib/admin/timezone";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const session = await requireAdminPage();
  const role = session.role;
  const admin = createAdminSupabaseClient();

  const canSeeFinancials = role === "owner" || role === "manager";
  const canSeeOrdersSummary = canSeeFinancials || role === "kitchen";

  // Always load non-PII product availability & global ordering status
  const [{ data: products }, { data: pauseSetting }, { data: fulfillmentSetting }] =
    await Promise.all([
      admin.from("products").select("id, is_available"),
      admin.from("restaurant_settings").select("value").eq("key", "ordering_status").maybeSingle(),
      admin.from("restaurant_settings").select("value").eq("key", "fulfillment").maybeSingle(),
    ]);

  let allOrders = [];
  let allPayments = [];
  let approvedPayments = [];
  let topDishes = [];
  let customersCount = 0;

  // Strictly scope privileged queries by role — never leak PII, orders, payments, or tokens to kitchen/developer
  if (canSeeFinancials) {
    const [
      { data: orders },
      { data: payments },
      { data: orderItems },
      { count: custCount },
    ] = await Promise.all([
      admin
        .from("orders")
        .select("id, order_number, status, payment_status, fulfillment_type, total_cents, is_test, created_at")
        .eq("is_test", false)
        .order("created_at", { ascending: false })
        .limit(500),
      admin
        .from("payments")
        .select("id, order_id, amount_cents, status, is_test, reviewed_at, updated_at, orders(order_number, is_test)")
        .eq("is_test", false)
        .order("updated_at", { ascending: false })
        .limit(500),
      admin
        .from("order_items")
        .select("product_name_snapshot, quantity, orders!inner(is_test, payment_status, status)")
        .eq("orders.is_test", false)
        .eq("orders.payment_status", "APPROVED")
        .neq("orders.status", "cancelled")
        .limit(1000),
      admin.from("customers").select("id", { count: "exact", head: true }),
    ]);

    allOrders = (orders || []).filter((o) => !o.is_test);
    allPayments = (payments || []).filter((p) => !p.is_test && !p.orders?.is_test);
    approvedPayments = allPayments.filter((p) => p.status === "APPROVED");
    customersCount = custCount ?? 0;

    const dishCounts = {};
    for (const item of orderItems || []) {
      if (item.orders?.is_test || item.orders?.payment_status !== "APPROVED" || item.orders?.status === "cancelled") {
        continue;
      }
      dishCounts[item.product_name_snapshot] =
        (dishCounts[item.product_name_snapshot] || 0) + (item.quantity || 0);
    }
    topDishes = Object.entries(dishCounts)
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);
  } else if (canSeeOrdersSummary) {
    // Kitchen role: ONLY approved REAL order status counts (zero PII, zero revenue, zero payments)
    const { data: kitchenOrders } = await admin
      .from("orders")
      .select("id, status, created_at")
      .eq("is_test", false)
      .eq("payment_status", "APPROVED")
      .limit(500);
    allOrders = kitchenOrders || [];
  }

  // Compute real daily/weekly/monthly series (empty for non-financial roles)
  const dailyMap = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    dailyMap[getChicagoDateKey(d)] = 0;
  }
  for (const p of approvedPayments) {
    const key = getChicagoDateKey(p.reviewed_at || p.updated_at);
    if (key in dailyMap) dailyMap[key] += p.amount_cents || 0;
  }

  const stats = {
    todayOrders: canSeeOrdersSummary
      ? allOrders.filter((o) => isSameChicagoDay(o.created_at)).length
      : 0,
    todayRevenueCents: canSeeFinancials
      ? approvedPayments
          .filter((p) => isSameChicagoDay(p.reviewed_at || p.updated_at))
          .reduce((s, p) => s + (p.amount_cents || 0), 0)
      : 0,
    weekRevenueCents: canSeeFinancials
      ? approvedPayments
          .filter((p) => isWithinLastDays(p.reviewed_at || p.updated_at, 7))
          .reduce((s, p) => s + (p.amount_cents || 0), 0)
      : 0,
    monthRevenueCents: canSeeFinancials
      ? approvedPayments
          .filter((p) => isWithinLastDays(p.reviewed_at || p.updated_at, 30))
          .reduce((s, p) => s + (p.amount_cents || 0), 0)
      : 0,
    pendingPayments: canSeeFinancials
      ? allPayments.filter((p) => p.status === "PENDING_REVIEW").length
      : 0,
    activeOrders: canSeeOrdersSummary
      ? allOrders.filter((o) => ["accepted", "preparing", "ready"].includes(o.status)).length
      : 0,
    completedOrders: canSeeOrdersSummary
      ? allOrders.filter((o) => o.status === "completed").length
      : 0,
    cancelledOrders: canSeeFinancials
      ? allOrders.filter((o) => o.status === "cancelled").length
      : 0,
    totalCustomers: canSeeFinancials ? customersCount : 0,
    availableProducts: (products || []).filter((p) => p.is_available).length,
    totalProducts: (products || []).length,
    revenueSeries: {
      daily: canSeeFinancials
        ? Object.entries(dailyMap).map(([k, v]) => ({ label: k.slice(5), valueCents: v }))
        : [],
      weekly: canSeeFinancials
        ? [
            {
              label: "Last 7d",
              valueCents: approvedPayments
                .filter((p) => isWithinLastDays(p.reviewed_at || p.updated_at, 7))
                .reduce((s, p) => s + (p.amount_cents || 0), 0),
            },
            {
              label: "8-14d",
              valueCents: approvedPayments
                .filter(
                  (p) =>
                    isWithinLastDays(p.reviewed_at || p.updated_at, 14) &&
                    !isWithinLastDays(p.reviewed_at || p.updated_at, 7)
                )
                .reduce((s, p) => s + (p.amount_cents || 0), 0),
            },
            {
              label: "15-21d",
              valueCents: approvedPayments
                .filter(
                  (p) =>
                    isWithinLastDays(p.reviewed_at || p.updated_at, 21) &&
                    !isWithinLastDays(p.reviewed_at || p.updated_at, 14)
                )
                .reduce((s, p) => s + (p.amount_cents || 0), 0),
            },
            {
              label: "22-28d",
              valueCents: approvedPayments
                .filter(
                  (p) =>
                    isWithinLastDays(p.reviewed_at || p.updated_at, 28) &&
                    !isWithinLastDays(p.reviewed_at || p.updated_at, 21)
                )
                .reduce((s, p) => s + (p.amount_cents || 0), 0),
            },
          ]
        : [],
      monthly: canSeeFinancials
        ? (() => {
            const months = {};
            for (let i = 5; i >= 0; i--) {
              const d = new Date();
              d.setDate(1);
              d.setMonth(d.getMonth() - i);
              const key = getChicagoDateKey(d).slice(0, 7);
              months[key] = 0;
            }
            for (const p of approvedPayments) {
              const key = getChicagoDateKey(p.reviewed_at || p.updated_at).slice(0, 7);
              if (key in months) months[key] += p.amount_cents || 0;
            }
            return Object.entries(months).map(([label, valueCents]) => ({ label, valueCents }));
          })()
        : [],
    },
  };

  return (
    <AdminShell session={session}>
      <AdminDashboardClient
        stats={stats}
        recentOrders={canSeeFinancials ? allOrders.slice(0, 6) : []}
        recentPayments={canSeeFinancials ? allPayments.slice(0, 6) : []}
        topDishes={canSeeFinancials ? topDishes : []}
        initialPaused={Boolean(pauseSetting?.value?.paused)}
        initialOrderingStatus={{
          isOpen: pauseSetting?.value?.isOpen !== undefined ? Boolean(pauseSetting.value.isOpen) : true,
          paused: Boolean(pauseSetting?.value?.paused),
        }}
        initialPickupEnabled={
          fulfillmentSetting?.value?.pickupEnabled !== undefined
            ? Boolean(fulfillmentSetting.value.pickupEnabled)
            : fulfillmentSetting?.value?.pickup?.enabled !== undefined
            ? Boolean(fulfillmentSetting.value.pickup.enabled)
            : true
        }
        role={role}
      />
    </AdminShell>
  );
}
