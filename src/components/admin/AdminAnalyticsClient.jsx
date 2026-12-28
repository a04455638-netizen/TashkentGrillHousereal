"use client";

import { BarChart3, TrendingUp, ShoppingBag, Truck } from "lucide-react";
import { formatUSD } from "@/lib/format";

export function AdminAnalyticsClient({ summary, dailySeries, statusCounts, fulfillmentCounts, topDishes }) {
  const maxDaily = Math.max(100, ...dailySeries.map((d) => d.cents));
  const totalFulfillment = Math.max(1, fulfillmentCounts.pickup + fulfillmentCounts.delivery);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
          100% Real Database Metrics · America/Chicago
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">Analytics</h1>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total Orders", value: summary.totalOrders, icon: BarChart3 },
          { label: "Approved Payments", value: summary.approvedCount, icon: TrendingUp },
          { label: "Approved Revenue", value: formatUSD(summary.totalApprovedRevenueCents) || "$0.00", icon: TrendingUp },
          { label: "Avg. Approved Order", value: formatUSD(summary.avgOrderValueCents) || "$0.00", icon: ShoppingBag },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
              <Icon className="h-4 w-4 text-[#C6A267]" />
              <p className="mt-3 text-2xl font-bold tabular-nums">{k.value}</p>
              <p className="mt-0.5 text-xs text-[#756b60]">{k.label}</p>
            </div>
          );
        })}
      </div>

      {/* 14-Day Revenue Chart */}
      <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
        <h2 className="font-serif text-2xl font-semibold">Last 14 Days — Approved Revenue</h2>
        {dailySeries.every((d) => d.cents === 0) ? (
          <div className="mt-6 flex h-52 items-center justify-center rounded-2xl border border-dashed border-[#171717]/15 text-xs text-[#756b60] dark:border-[#F8F3EA]/15">
            No approved payments in the last 14 days yet. Real revenue bars will appear here automatically.
          </div>
        ) : (
          <div className="mt-6 flex h-52 items-end gap-1.5 overflow-x-auto pb-2">
            {dailySeries.map((d) => (
              <div key={d.label} className="flex min-w-[28px] flex-1 flex-col items-center gap-1.5">
                <div
                  title={`${d.label}: ${formatUSD(d.cents)}`}
                  className="w-full rounded-t-lg bg-gradient-to-t from-[#C6A267] to-[#E97824]"
                  style={{ height: `${Math.max(4, Math.round((d.cents / maxDaily) * 170))}px` }}
                />
                <span className="text-[10px] text-[#756b60]">{d.label}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Fulfillment & Status */}
        <section className="space-y-4 rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
          <h2 className="font-serif text-2xl font-semibold">Fulfillment Split</h2>
          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5"><ShoppingBag className="h-3.5 w-3.5 text-[#E97824]" /> Pickup</span>
                <span>{fulfillmentCounts.pickup}</span>
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-[#F8F3EA] dark:bg-[#171717]">
                <div
                  className="h-full rounded-full bg-[#E97824]"
                  style={{ width: `${Math.round((fulfillmentCounts.pickup / totalFulfillment) * 100)}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5"><Truck className="h-3.5 w-3.5 text-[#C6A267]" /> Delivery</span>
                <span>{fulfillmentCounts.delivery}</span>
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-[#F8F3EA] dark:bg-[#171717]">
                <div
                  className="h-full rounded-full bg-[#C6A267]"
                  style={{ width: `${Math.round((fulfillmentCounts.delivery / totalFulfillment) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="border-t border-[#171717]/10 pt-4 dark:border-[#F8F3EA]/10">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#C6A267]">Orders by Status</h3>
            {Object.keys(statusCounts).length === 0 ? (
              <p className="mt-2 text-xs text-[#756b60]">No orders recorded yet.</p>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                {Object.entries(statusCounts).map(([status, cnt]) => (
                  <div key={status} className="flex justify-between rounded-xl bg-[#F8F3EA]/70 px-3 py-2 dark:bg-[#171717]">
                    <span className="capitalize">{status.replace(/_/g, " ")}</span>
                    <span className="font-bold">{cnt}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Top Dishes */}
        <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
          <h2 className="font-serif text-2xl font-semibold">Most Ordered Dishes</h2>
          {topDishes.length === 0 ? (
            <p className="mt-4 text-xs text-[#756b60]">No order items recorded yet.</p>
          ) : (
            <ul className="mt-4 space-y-2 text-xs">
              {topDishes.map((d) => (
                <li key={d.name} className="flex items-center justify-between rounded-xl bg-[#F8F3EA]/70 px-3 py-2.5 dark:bg-[#171717]">
                  <span className="font-medium">{d.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-[#756b60]">{d.qty} sold</span>
                    <span className="font-bold text-[#E97824]">{formatUSD(d.revenueCents)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
