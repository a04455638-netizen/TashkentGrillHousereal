"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Search,
  RefreshCw,
  Bell,
  BellOff,
  Printer,
  Clock,
  Phone,
  ClipboardList,
  ShieldCheck,
} from "lucide-react";
import { formatUSD } from "@/lib/format";
import { formatChicagoDateTime } from "@/lib/admin/timezone";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { useToast } from "@/components/ToastProvider";

const ORDER_TABS = [
  { id: "all", label: "All" },
  { id: "awaiting_payment", label: "Awaiting Payment" },
  { id: "pending_verification", label: "Pending Verification" },
  { id: "accepted", label: "Payment Approved" },
  { id: "preparing", label: "Preparing" },
  { id: "ready", label: "Ready for Pickup" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

function matchTab(order, tabId) {
  if (tabId === "all") return true;
  if (tabId === "awaiting_payment") return order.payment_status === "AWAITING_PAYMENT" && order.status !== "cancelled";
  if (tabId === "pending_verification") return order.payment_status === "PENDING_REVIEW" || order.payment_status === "RECHECK_REQUIRED";
  return order.status === tabId;
}

function getNextActions(order, role) {
  if (order.payment_status !== "APPROVED" || order.status === "cancelled" || order.status === "completed") {
    return [];
  }
  const simPrefix = order.is_test ? "Simulate " : "";
  const actions = [];
  if (order.status === "accepted") actions.push({ status: "preparing", label: `${simPrefix}Preparing` });
  if (order.status === "preparing") actions.push({ status: "ready", label: `${simPrefix}Ready for Pickup` });
  if (order.status === "ready") {
    actions.push({ status: "completed", label: `${simPrefix}Complete Pickup` });
  }
  if (role !== "kitchen" && ["accepted", "preparing", "ready"].includes(order.status)) {
    actions.push({ status: "cancelled", label: "Cancel", danger: true });
  }
  return actions;
}

export function AdminOrdersClient({ role }) {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(role === "kitchen" ? "accepted" : "all");
  const [query, setQuery] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [printOrder, setPrintOrder] = useState(null);
  const prevCountRef = useRef(0);

  const playChime = useCallback(() => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(784, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    } catch {
      // ignore audio context block
    }
  }, []);

  const loadOrders = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/admin/orders", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (!silent) showToast(data.error || "Failed to load orders.", "error");
        return;
      }
      const list = data.orders || [];
      if (soundEnabled && prevCountRef.current > 0 && list.length > prevCountRef.current) {
        playChime();
      }
      prevCountRef.current = list.length;
      setOrders(list);
    } finally {
      setLoading(false);
    }
  }, [showToast, soundEnabled, playChime]);

  useEffect(() => {
    loadOrders();
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;
    const channel = supabase
      .channel("admin-orders-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
        loadOrders(true);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadOrders]);

  const visibleTabs = role === "kitchen"
    ? ORDER_TABS.filter((t) => !["awaiting_payment", "pending_verification"].includes(t.id))
    : ORDER_TABS;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (!matchTab(o, tab)) return false;
      if (q) {
        const hay = `${o.order_number} ${o.contact_name || ""} ${o.contact_phone || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, tab, query]);

  async function updateOrder(orderId, payload, okMsg) {
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, ...payload }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      showToast(data.error || "Failed to update order.", "error");
      return;
    }
    if (data.warning) {
      showToast(data.warning, "info");
    } else {
      showToast(okMsg);
    }
    await loadOrders(true);
  }

  function handlePrint(order) {
    setPrintOrder(order);
    window.setTimeout(() => {
      window.print();
    }, 120);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
            {role === "kitchen" ? "Paid Orders Only · Kitchen Display" : "Realtime Order Management"}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">Orders</h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-bold ${
              soundEnabled
                ? "border-[#E97824] bg-[#E97824]/15 text-[#E97824]"
                : "border-[#171717]/12 bg-white dark:border-[#F8F3EA]/12 dark:bg-[#201f1e]"
            }`}
          >
            {soundEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
            <span>{soundEnabled ? "Sound On" : "Sound Off"}</span>
          </button>
          <button
            type="button"
            onClick={() => loadOrders()}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-[#171717]/12 bg-white px-3.5 py-2.5 text-xs font-bold dark:border-[#F8F3EA]/12 dark:bg-[#201f1e]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="space-y-3 rounded-3xl border border-[#171717]/10 bg-white p-4 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] print:hidden">
        <div className="flex flex-wrap gap-2">
          {visibleTabs.map((t) => {
            const count = orders.filter((o) => matchTab(o, t.id)).length;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  tab === t.id
                    ? "bg-[#171717] text-[#F8F3EA] dark:bg-[#E97824] dark:text-white"
                    : "border border-[#171717]/12 text-[#4e473f] dark:border-[#F8F3EA]/12 dark:text-[#d4cbc0]"
                }`}
              >
                {t.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c9184]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by order number, customer name, or phone..."
            className="w-full rounded-2xl border border-[#171717]/12 bg-[#F8F3EA]/60 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/12 dark:bg-[#171717]"
          />
        </div>
      </div>

      {/* List */}
      <div className="print:hidden">
        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((k) => (
              <div key={k} className="h-40 animate-pulse rounded-3xl bg-white/60 dark:bg-[#201f1e]/60" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#171717]/20 bg-white/60 p-12 text-center dark:border-[#F8F3EA]/20 dark:bg-[#201f1e]/60">
            <ClipboardList className="mx-auto h-10 w-10 text-[#C6A267]" />
            <p className="mt-3 font-serif text-xl font-semibold">No orders in this status</p>
            <p className="mt-1 text-xs text-[#756b60]">
              Only approved paid orders are allowed into kitchen preparation.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {filtered.map((order) => {
              const nextActions = getNextActions(order, role);
              return (
                <div
                  key={order.id}
                  className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-mono text-base font-bold">{order.order_number}</p>
                        {order.is_test && (
                          <span className="rounded-full border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                            🧪 TEST
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#756b60] dark:text-[#a89f93]">
                        {formatChicagoDateTime(order.created_at)} ·{" "}
                        <span className="font-semibold">Pickup</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-bold text-[#E97824]">{formatUSD(order.total_cents)}</p>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#171717]/8 px-2.5 py-0.5 text-[10px] font-bold uppercase dark:bg-white/10">
                        <ShieldCheck className="h-3 w-3 text-[#C6A267]" />
                        {order.payment_status}
                      </span>
                    </div>
                  </div>

                  {role !== "kitchen" && (
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#4e473f] dark:text-[#d4cbc0]">
                      <span className="font-semibold">{order.contact_name}</span>
                      {order.contact_phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3 text-[#C6A267]" /> {order.contact_phone}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Items */}
                  <ul className="mt-3 space-y-1.5 rounded-2xl bg-[#F8F3EA]/70 p-3 text-xs dark:bg-[#171717]">
                    {(order.order_items || []).map((item) => (
                      <li key={item.id} className="flex justify-between gap-2">
                        <div>
                          <span className="font-bold text-[#E97824]">{item.quantity}×</span>{" "}
                          <span className="font-medium">{item.product_name_snapshot}</span>
                          {item.special_instructions && (
                            <p className="ml-5 text-[11px] italic text-[#756b60]">
                              Note: {item.special_instructions}
                            </p>
                          )}
                        </div>
                        {role !== "kitchen" && (
                          <span className="shrink-0 font-semibold">{formatUSD(item.line_total_cents)}</span>
                        )}
                      </li>
                    ))}
                  </ul>

                  {order.order_notes && (
                    <p className="mt-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs">
                      <strong>Order Note:</strong> {order.order_notes}
                    </p>
                  )}

                  {/* ETA + Actions */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#171717]/10 pt-3 dark:border-[#F8F3EA]/10">
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[#C6A267]" />
                      <select
                        aria-label="Estimated prep time"
                        value={order.estimated_prep_minutes || ""}
                        onChange={(e) =>
                          updateOrder(
                            order.id,
                            { estimated_prep_minutes: Number(e.target.value) },
                            `Prep time set to ${e.target.value} min.`
                          )
                        }
                        className="rounded-lg border border-[#171717]/12 bg-transparent px-2 py-1 text-[11px] font-semibold dark:border-[#F8F3EA]/12"
                      >
                        <option value="">ETA...</option>
                        {[15, 20, 30, 45, 60, 90].map((m) => (
                          <option key={m} value={m}>{m} min</option>
                        ))}
                      </select>

                      {order.payment_status === "APPROVED" && !order.is_test && (
                        <button
                          type="button"
                          onClick={() => handlePrint(order)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#171717]/12 px-2.5 py-1 text-[11px] font-semibold hover:border-[#E97824] dark:border-[#F8F3EA]/12"
                        >
                          <Printer className="h-3.5 w-3.5" /> Ticket
                        </button>
                      )}
                      {order.is_test && (
                        <span className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                          Kitchen Blocked
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {nextActions.map((act) => (
                        <button
                          key={act.status}
                          type="button"
                          onClick={() =>
                            updateOrder(
                              order.id,
                              { status: act.status },
                              `Order moved to ${act.status.replace(/_/g, " ")}.`
                            )
                          }
                          className={`rounded-xl px-3.5 py-2 text-xs font-bold text-white ${
                            act.danger ? "bg-red-600 hover:bg-red-700" : "bg-[#E97824] hover:bg-[#d46515]"
                          }`}
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Printable Kitchen Ticket */}
      {printOrder && (
        <div className="hidden print:block print:p-4 print:text-black">
          <h2 className="text-lg font-bold">TASHKENT GRILL HOUSE — KITCHEN TICKET</h2>
          <p className="font-mono text-sm">Order: {printOrder.order_number}</p>
          <p className="text-xs">Type: {printOrder.fulfillment_type} | {formatChicagoDateTime(printOrder.created_at)}</p>
          <hr className="my-2 border-black" />
          <ul className="space-y-1 text-sm">
            {(printOrder.order_items || []).map((item) => (
              <li key={item.id}>
                <strong>{item.quantity}× {item.product_name_snapshot}</strong>
                {item.special_instructions ? ` — ${item.special_instructions}` : ""}
              </li>
            ))}
          </ul>
          {printOrder.order_notes && (
            <>
              <hr className="my-2 border-black" />
              <p className="text-xs"><strong>Notes:</strong> {printOrder.order_notes}</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
