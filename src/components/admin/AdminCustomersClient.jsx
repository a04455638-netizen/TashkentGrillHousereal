"use client";

import { useState, useEffect, useMemo } from "react";
import { Search, Users, Phone, ChevronDown, ChevronUp } from "lucide-react";
import { formatUSD } from "@/lib/format";
import { formatChicagoDateTime } from "@/lib/admin/timezone";
import { useToast } from "@/components/ToastProvider";
import { useAdminLocale } from "@/components/admin/AdminShell";

export function AdminCustomersClient() {
  const { showToast } = useToast();
  const { t } = useAdminLocale();
  const cTxt = t.customers;
  const [aggregated, setAggregated] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/admin/customers", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          showToast(data.error || "Unable to load customers.", "error");
          return;
        }
        setCustomers(data.customers || []);
        setAggregated(data.aggregated || []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [showToast]);

  const rows = useMemo(() => {
    const map = new Map();
    for (const c of customers) {
      map.set(c.id, {
        key: c.id,
        name: c.full_name || "Customer",
        phone: c.phone || "—",
        telegramUsername: c.telegram_username || null,
        totalOrders: 0,
        totalApprovedCents: 0,
        lastOrderAt: c.created_at,
        orders: [],
      });
    }
    for (const a of aggregated) {
      const existing = map.get(a.key);
      if (existing) {
        existing.totalOrders = a.totalOrders;
        existing.totalApprovedCents = a.totalApprovedCents;
        existing.lastOrderAt = a.lastOrderAt;
        existing.orders = a.orders;
      } else {
        map.set(a.key, { ...a, telegramUsername: null });
      }
    }
    const q = query.trim().toLowerCase();
    return Array.from(map.values())
      .filter((r) => {
        if (!q) return true;
        return `${r.name} ${r.phone} ${r.telegramUsername || ""}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.totalOrders - a.totalOrders);
  }, [customers, aggregated, query]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
          {cTxt.eyebrow}
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">{cTxt.title}</h1>
        <p className="mt-1 text-xs text-[#756b60]">
          {cTxt.recordsCount.replace("{count}", String(rows.length))}
        </p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c9184]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={cTxt.searchPlaceholder}
          className="w-full rounded-2xl border border-[#171717]/12 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/12 dark:bg-[#201f1e]"
        />
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-3xl bg-white/60 dark:bg-[#201f1e]/60" />
      ) : rows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#171717]/20 bg-white/60 p-12 text-center dark:border-[#F8F3EA]/20 dark:bg-[#201f1e]/60">
          <Users className="mx-auto h-10 w-10 text-[#C6A267]" />
          <p className="mt-3 font-serif text-xl font-semibold">{cTxt.emptyTitle}</p>
          <p className="mt-1 text-xs text-[#756b60]">
            {cTxt.emptySubtitle}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((c) => {
            const isOpen = expanded === c.key;
            return (
              <div
                key={c.key}
                className="overflow-hidden rounded-3xl border border-[#171717]/10 bg-white shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]"
              >
                <button
                  type="button"
                  onClick={() => setExpanded(isOpen ? null : c.key)}
                  className="flex w-full flex-wrap items-center justify-between gap-4 p-4 text-left hover:bg-[#F8F3EA]/40 dark:hover:bg-white/5"
                >
                  <div>
                    <h3 className="font-serif text-xl font-semibold">{c.name}</h3>
                    <p className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-[#756b60]">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3 text-[#C6A267]" /> {c.phone}
                      </span>
                      {c.telegramUsername && (
                        <span className="font-semibold text-[#E97824]">@{c.telegramUsername}</span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-5 text-right text-xs">
                    <div>
                      <p className="text-[10px] uppercase text-[#756b60]">{cTxt.ordersCol}</p>
                      <p className="text-base font-bold">{c.totalOrders}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-[#756b60]">{cTxt.spendCol}</p>
                      <p className="text-base font-bold text-[#E97824]">
                        {formatUSD(c.totalApprovedCents) || "$0.00"}
                      </p>
                    </div>
                    {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-[#171717]/10 bg-[#F8F3EA]/50 p-4 dark:border-[#F8F3EA]/10 dark:bg-[#171717]">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#C6A267]">
                      {cTxt.historyLabel} {formatChicagoDateTime(c.lastOrderAt)}
                    </p>
                    {c.orders.length === 0 ? (
                      <p className="mt-2 text-xs text-[#756b60]">{cTxt.noOrders}</p>
                    ) : (
                      <ul className="mt-2 divide-y divide-[#171717]/8 text-xs dark:divide-[#F8F3EA]/8">
                        {c.orders.map((o) => (
                          <li key={o.id} className="flex items-center justify-between py-2">
                            <span className="font-mono font-bold">{o.order_number}</span>
                            <span className="text-[#756b60]">{formatChicagoDateTime(o.created_at)}</span>
                            <span>{t.statuses[o.status] || o.status}</span>
                            <span className="font-bold text-[#E97824]">{formatUSD(o.total_cents)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
