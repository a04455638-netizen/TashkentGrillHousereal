"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Plus,
  UtensilsCrossed,
  ShieldCheck,
  ClipboardList,
  PauseCircle,
  PlayCircle,
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
  Users,
  Activity,
} from "lucide-react";
import { formatUSD } from "@/lib/format";
import { formatChicagoDateTime } from "@/lib/admin/timezone";
import { useAdminLocale } from "@/components/admin/AdminShell";
import { canAccess } from "@/lib/admin/roles";
import { useToast } from "@/components/ToastProvider";
import { useOrderingAvailability } from "@/hooks/useOrderingAvailability";

export function AdminDashboardClient({
  stats,
  recentOrders,
  recentPayments,
  topDishes,
  initialPaused,
  initialOrderingStatus,
  initialPickupEnabled = true,
  role,
}) {
  const { t } = useAdminLocale();
  const { showToast } = useToast();
  const { availability, refresh: refreshAvailability } = useOrderingAvailability();
  const [chartRange, setChartRange] = useState("daily");
  const [isOpen, setIsOpen] = useState(
    initialOrderingStatus?.isOpen !== undefined ? Boolean(initialOrderingStatus.isOpen) : true
  );
  const [paused, setPaused] = useState(
    initialOrderingStatus?.paused !== undefined ? Boolean(initialOrderingStatus.paused) : Boolean(initialPaused)
  );
  const [pickupEnabled, setPickupEnabled] = useState(Boolean(initialPickupEnabled));
  const [savingPause, setSavingPause] = useState(false);

  const effectiveIsOpen = availability.loaded ? availability.isOpen : isOpen;
  const effectivePaused = availability.loaded ? availability.paused : paused;
  const effectivePickupEnabled = availability.loaded ? availability.pickupEnabled : pickupEnabled;

  const series = stats.revenueSeries?.[chartRange] || [];
  const maxVal = Math.max(100, ...series.map((s) => s.valueCents));

  const togglePause = async () => {
    setSavingPause(true);
    try {
      const nextPaused = !effectivePaused;
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target: "restaurant",
          key: "ordering_status",
          is_public: true,
          value: {
            isOpen: effectiveIsOpen,
            paused: nextPaused,
            updatedAt: new Date().toISOString(),
          },
          description: "Restaurant open/paused ordering state",
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        showToast(d.error || t.dashboard.updateStatusError, "error");
        return;
      }
      setIsOpen(effectiveIsOpen);
      setPaused(nextPaused);
      setPickupEnabled(effectivePickupEnabled);
      await refreshAvailability();
      showToast(nextPaused ? t.dashboard.orderingPausedToast : t.dashboard.orderingResumedToast);
    } finally {
      setSavingPause(false);
    }
  };

  const d = t.dashboard;
  const showFinancials = canAccess(role, "payments") || canAccess(role, "analytics");
  const showOrdersSummary = canAccess(role, "orders");
  const showMenuActions = canAccess(role, "menu");
  const showSystemLink = canAccess(role, "system");

  const kpis = [
    ...(showOrdersSummary
      ? [{ label: d.todayOrders, value: stats.todayOrders, icon: ClipboardList }]
      : []),
    ...(showFinancials
      ? [
          { label: d.todayRevenue, value: formatUSD(stats.todayRevenueCents) || "$0.00", icon: TrendingUp },
          { label: d.weeklyRevenue, value: formatUSD(stats.weekRevenueCents) || "$0.00", icon: TrendingUp },
          { label: d.monthlyRevenue, value: formatUSD(stats.monthRevenueCents) || "$0.00", icon: TrendingUp },
          { label: d.pendingPayments, value: stats.pendingPayments, icon: ShieldCheck, highlight: stats.pendingPayments > 0 },
        ]
      : []),
    ...(showOrdersSummary
      ? [
          { label: d.activeOrders, value: stats.activeOrders, icon: Clock },
          { label: d.completedOrders, value: stats.completedOrders, icon: CheckCircle2 },
        ]
      : []),
    ...(showFinancials
      ? [
          { label: d.cancelledOrders, value: stats.cancelledOrders, icon: XCircle },
          { label: d.totalCustomers, value: stats.totalCustomers, icon: Users },
        ]
      : []),
    { label: d.availableProducts, value: `${stats.availableProducts} / ${stats.totalProducts}`, icon: UtensilsCrossed },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Status */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
            {d.eyebrow}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">
            {d.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold ${
              !effectiveIsOpen
                ? "border-red-500/40 bg-red-500/12 text-red-700 dark:text-red-300"
                : effectivePaused || !effectivePickupEnabled
                ? "border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                : "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                !effectiveIsOpen
                  ? "bg-red-500"
                  : effectivePaused || !effectivePickupEnabled
                  ? "bg-amber-500"
                  : "bg-emerald-500"
              }`}
            />
            {!effectiveIsOpen
              ? t.common.restaurantClosed
              : effectivePaused
              ? t.common.orderingPaused
              : !effectivePickupEnabled
              ? t.common.pickupDisabled
              : t.common.openForOrders}
          </span>

          {showSystemLink && (
            <Link
              href="/admin/system"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#171717]/12 bg-white px-3.5 py-1.5 text-xs font-semibold hover:border-[#E97824] dark:border-[#F8F3EA]/12 dark:bg-[#201f1e]"
            >
              <Activity className="h-3.5 w-3.5 text-emerald-500" />
              <span>{d.systemHealth}</span>
            </Link>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {showMenuActions && (
          <>
            <Link
              href="/admin/menu?new=1"
              className="flex items-center justify-center gap-2 rounded-2xl bg-[#E97824] px-4 py-3.5 text-xs font-bold text-white shadow-md shadow-[#E97824]/25 hover:bg-[#d46515]"
            >
              <Plus className="h-4 w-4" />
              <span>{t.quickActions.addDish}</span>
            </Link>
            <Link
              href="/admin/menu"
              className="flex items-center justify-center gap-2 rounded-2xl border border-[#171717]/12 bg-white px-4 py-3.5 text-xs font-bold hover:border-[#E97824] dark:border-[#F8F3EA]/12 dark:bg-[#201f1e]"
            >
              <UtensilsCrossed className="h-4 w-4 text-[#C6A267]" />
              <span>{t.quickActions.manageMenu}</span>
            </Link>
          </>
        )}
        {showFinancials && (
          <Link
            href="/admin/payments"
            className="flex items-center justify-center gap-2 rounded-2xl border border-[#171717]/12 bg-white px-4 py-3.5 text-xs font-bold hover:border-[#E97824] dark:border-[#F8F3EA]/12 dark:bg-[#201f1e]"
          >
            <ShieldCheck className="h-4 w-4 text-[#E97824]" />
            <span>{t.quickActions.reviewPayments}</span>
          </Link>
        )}
        {showOrdersSummary && (
          <Link
            href="/admin/orders"
            className="flex items-center justify-center gap-2 rounded-2xl border border-[#171717]/12 bg-white px-4 py-3.5 text-xs font-bold hover:border-[#E97824] dark:border-[#F8F3EA]/12 dark:bg-[#201f1e]"
          >
            <ClipboardList className="h-4 w-4 text-[#C6A267]" />
            <span>{t.quickActions.viewOrders}</span>
          </Link>
        )}
        {(role === "owner" || role === "developer") && (
          <button
            type="button"
            disabled={savingPause}
            onClick={togglePause}
            className="col-span-2 flex items-center justify-center gap-2 rounded-2xl border border-[#171717]/12 bg-[#171717] px-4 py-3.5 text-xs font-bold text-[#F8F3EA] hover:bg-[#E97824] disabled:opacity-60 sm:col-span-1"
          >
            {effectivePaused ? <PlayCircle className="h-4 w-4" /> : <PauseCircle className="h-4 w-4" />}
            <span>{effectivePaused ? t.quickActions.resumeOrdering : t.quickActions.pauseOrdering}</span>
          </button>
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className={`rounded-3xl border bg-white p-4 shadow-sm dark:bg-[#201f1e] ${
                kpi.highlight
                  ? "border-[#E97824]"
                  : "border-[#171717]/10 dark:border-[#F8F3EA]/10"
              }`}
            >
              <Icon className="h-4 w-4 text-[#C6A267]" />
              <p className="mt-3 text-2xl font-bold tabular-nums">{kpi.value}</p>
              <p className="mt-0.5 text-[11px] font-medium text-[#756b60] dark:text-[#a89f93]">
                {kpi.label}
              </p>
            </div>
          );
        })}
      </div>

      {/* Revenue Chart + Most Ordered Dishes (owner/manager only) */}
      {showFinancials && (
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-semibold">{d.approvedRevenue}</h2>
              <p className="text-xs text-[#756b60]">{d.approvedRevenueSub}</p>
            </div>
            <div className="flex gap-1 rounded-full bg-[#F8F3EA] p-1 dark:bg-[#171717]">
              {["daily", "weekly", "monthly"].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setChartRange(r)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    chartRange === r
                      ? "bg-[#171717] text-[#F8F3EA] dark:bg-[#E97824] dark:text-white"
                      : "text-[#655c52] dark:text-[#a89f93]"
                  }`}
                >
                  {d[r] || r}
                </button>
              ))}
            </div>
          </div>

          {series.every((dItem) => dItem.valueCents === 0) ? (
            <div className="mt-8 flex h-48 items-center justify-center rounded-2xl border border-dashed border-[#171717]/15 text-xs text-[#756b60] dark:border-[#F8F3EA]/15">
              {d.noPaymentsPeriod}
            </div>
          ) : (
            <div className="mt-6 flex h-48 items-end gap-2">
              {series.map((bar) => (
                <div key={bar.label} className="flex flex-1 flex-col items-center gap-1.5">
                  <div
                    title={`${bar.label}: ${formatUSD(bar.valueCents)}`}
                    className="w-full rounded-t-lg bg-gradient-to-t from-[#C6A267] to-[#E97824] transition-all"
                    style={{ height: `${Math.max(4, Math.round((bar.valueCents / maxVal) * 160))}px` }}
                  />
                  <span className="truncate text-[10px] text-[#756b60]">{bar.label}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] lg:col-span-4">
          <h2 className="font-serif text-2xl font-semibold">{d.mostOrdered}</h2>
          {topDishes.length === 0 ? (
            <p className="mt-6 text-xs text-[#756b60]">{d.noItemsYet}</p>
          ) : (
            <ul className="mt-4 space-y-2.5 text-sm">
              {topDishes.map((dish) => (
                <li key={dish.name} className="flex items-center justify-between gap-2 rounded-xl bg-[#F8F3EA]/70 px-3 py-2 dark:bg-[#171717]">
                  <span className="truncate font-medium">{dish.name}</span>
                  <span className="shrink-0 font-bold text-[#E97824]">{dish.qty}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      )}

      {/* Recent Orders & Recent Payments (owner/manager only) */}
      {showFinancials && (
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold">{d.recentOrders}</h2>
            <Link href="/admin/orders" className="text-xs font-semibold text-[#E97824]">{t.common.seeAll}</Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="mt-4 text-xs text-[#756b60]">{d.noOrdersYet}</p>
          ) : (
            <ul className="mt-4 divide-y divide-[#171717]/8 text-xs dark:divide-[#F8F3EA]/8">
              {recentOrders.map((o) => (
                <li key={o.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-mono font-bold">{o.order_number}</p>
                    <p className="text-[#756b60]">{formatChicagoDateTime(o.created_at)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#E97824]">{formatUSD(o.total_cents)}</p>
                    <p className="text-[#756b60]">{t.statuses[o.status] || o.status}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold">{d.recentPayments}</h2>
            <Link href="/admin/payments" className="text-xs font-semibold text-[#E97824]">{t.common.seeAll}</Link>
          </div>
          {recentPayments.length === 0 ? (
            <p className="mt-4 text-xs text-[#756b60]">{d.noPaymentsYet}</p>
          ) : (
            <ul className="mt-4 divide-y divide-[#171717]/8 text-xs dark:divide-[#F8F3EA]/8">
              {recentPayments.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-mono font-bold">{p.orders?.order_number || p.id.slice(0, 8)}</p>
                    <p className="text-[#756b60]">{formatChicagoDateTime(p.updated_at)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{formatUSD(p.amount_cents)}</p>
                    <p className="text-[10px] font-semibold uppercase text-[#C6A267]">{t.statuses[p.status] || p.status}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      )}
    </div>
  );
}
