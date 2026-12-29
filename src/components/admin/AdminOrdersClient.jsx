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
  XCircle,
  Loader2,
  FlaskConical,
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

const CANCEL_REASONS = [
  "Customer requested cancellation",
  "Payment not received",
  "Ordered by mistake",
  "Item out of stock",
];

function getNextActions(order, role) {
  if (order.status === "cancelled" || order.status === "completed") {
    return [];
  }
  const canCancel = role === "owner" || role === "manager";
  const actions = [];

  if (order.payment_status === "APPROVED") {
    const simPrefix = order.is_test ? "Simulate " : "";
    if (order.status === "accepted") actions.push({ status: "preparing", label: `${simPrefix}Preparing` });
    if (order.status === "preparing") actions.push({ status: "ready", label: `${simPrefix}Ready for Pickup` });
    if (order.status === "ready") {
      actions.push({ status: "completed", label: `${simPrefix}Complete Pickup` });
    }
  }

  // Allow Owner & Manager to cancel ANY unpaid or active order (AWAITING_PAYMENT, PENDING_REVIEW, RECHECK_REQUIRED, REJECTED, accepted, preparing, ready)
  if (canCancel) {
    actions.push({ status: "cancelled", label: "Cancel Order", danger: true });
  }
  return actions;
}

export function AdminOrdersClient({ role }) {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(role === "kitchen" ? "accepted" : "all");
  const [scope, setScope] = useState("all"); // "all" | "real" | "test"
  const [query, setQuery] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [printOrder, setPrintOrder] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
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
    let supabase = null;
    let channel = null;
    try {
      supabase = createBrowserSupabaseClient();
      if (!supabase) return;
      channel = supabase
        .channel(`admin-orders-rt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
          loadOrders(true);
        })
        .subscribe();
    } catch {
      channel = null;
    }
    return () => {
      if (supabase && channel) {
        try {
          supabase.removeChannel(channel);
        } catch {
          // Safe cleanup
        }
      }
    };
  }, [loadOrders]);

  const visibleTabs = role === "kitchen"
    ? ORDER_TABS.filter((t) => !["awaiting_payment", "pending_verification"].includes(t.id))
    : ORDER_TABS;

  const scopedOrders = useMemo(() => {
    if (scope === "real") return orders.filter((o) => !o.is_test);
    if (scope === "test") return orders.filter((o) => Boolean(o.is_test));
    return orders;
  }, [orders, scope]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedOrders.filter((o) => {
      if (!matchTab(o, tab)) return false;
      if (q) {
        const hay = `${o.order_number} ${o.contact_name || ""} ${o.contact_phone || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedOrders, tab, query]);

  async function confirmCancelOrder(event) {
    event.preventDefault();
    if (!cancelTarget) return;
    const trimmed = cancelReason.trim();
    if (trimmed.length < 2) {
      showToast("Please enter a cancellation reason.", "error");
      return;
    }
    setCancelling(true);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: cancelTarget.id,
          status: "cancelled",
          reason: trimmed,
        }),
      });
      const data = await res.json().catch(() => ({ ok: false, error: "Invalid server response." }));
      if (!res.ok || !data.ok) {
        showToast(data.error || "Failed to cancel order.", "error");
        return;
      }
      showToast(
        data.customerNotified
          ? `Order #${cancelTarget.order_number} cancelled & customer notified.`
          : `Order #${cancelTarget.order_number} cancelled.`
      );
      setCancelTarget(null);
      setCancelReason("");
      await loadOrders(true);
    } catch {
      showToast("Network error while cancelling order.", "error");
    } finally {
      setCancelling(false);
    }
  }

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

      {/* Scope Filter (All / Real / Test) + Status Tabs + Search */}
      <div className="space-y-3 rounded-3xl border border-[#171717]/10 bg-white p-4 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] print:hidden">
        {role !== "kitchen" && (
          <div className="flex flex-wrap items-center gap-2 border-b border-[#171717]/8 pb-3 dark:border-[#F8F3EA]/8">
            <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#756b60]">
              Orders:
            </span>
            {[
              { id: "all", label: "All", count: orders.length },
              { id: "real", label: "Real", count: orders.filter((o) => !o.is_test).length },
              { id: "test", label: "Test", count: orders.filter((o) => Boolean(o.is_test)).length },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setScope(s.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  scope === s.id
                    ? s.id === "test"
                      ? "bg-amber-500 text-white"
                      : "bg-[#E97824] text-white"
                    : "border border-[#171717]/12 text-[#4e473f] hover:border-[#E97824] dark:border-[#F8F3EA]/12 dark:text-[#d4cbc0]"
                }`}
              >
                {s.id === "test" && <FlaskConical className="h-3 w-3" />}
                {s.label} ({s.count})
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {visibleTabs.map((t) => {
            const count = scopedOrders.filter((o) => matchTab(o, t.id)).length;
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

                  {order.status === "cancelled" &&
                    (Array.isArray(order.payments) ? order.payments[0]?.rejection_reason : order.payments?.rejection_reason) && (
                      <p className="mt-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs text-red-800 dark:text-red-300">
                        <strong>Cancellation Reason:</strong>{" "}
                        {Array.isArray(order.payments)
                          ? order.payments[0].rejection_reason
                          : order.payments.rejection_reason}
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
                          onClick={() => {
                            if (act.status === "cancelled") {
                              setCancelTarget(order);
                              setCancelReason("");
                              return;
                            }
                            updateOrder(
                              order.id,
                              { status: act.status },
                              `Order moved to ${act.status.replace(/_/g, " ")}.`
                            );
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white ${
                            act.danger ? "bg-red-600 hover:bg-red-700" : "bg-[#E97824] hover:bg-[#d46515]"
                          }`}
                        >
                          {act.danger && <XCircle className="h-3.5 w-3.5" />}
                          <span>{act.label}</span>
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

      {/* Cancel Order Confirmation Dialog */}
      {cancelTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-order-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs print:hidden"
          onClick={() => {
            if (!cancelling) {
              setCancelTarget(null);
              setCancelReason("");
            }
          }}
        >
          <form
            onSubmit={confirmCancelOrder}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-3xl border border-[#171717]/12 bg-white p-6 shadow-2xl dark:border-[#F8F3EA]/12 dark:bg-[#201f1e]"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-500/12 text-red-600 dark:text-red-400">
                <XCircle className="h-5 w-5" />
              </div>
              <div>
                <h2
                  id="cancel-order-dialog-title"
                  className="font-serif text-2xl font-semibold text-[#171717] dark:text-[#F8F3EA]"
                >
                  Cancel Order #{cancelTarget.order_number}
                </h2>
                <p className="mt-0.5 text-xs text-[#655c52] dark:text-[#a89f93]">
                  {formatUSD(cancelTarget.total_cents)} · {cancelTarget.payment_status}
                  {cancelTarget.is_test ? " · TEST ORDER" : ""}
                </p>
              </div>
            </div>

            <p className="rounded-2xl border border-red-500/25 bg-red-500/8 p-3 text-xs leading-relaxed text-red-800 dark:text-red-300">
              This will cancel both the order and its payment record atomically,
              block any future receipt uploads or approvals, record the reason in
              audit history, and notify the customer when linked to Telegram.
            </p>

            <div className="space-y-2">
              <label
                htmlFor="cancel-order-reason"
                className="block text-xs font-bold text-[#171717] dark:text-[#F8F3EA]"
              >
                Cancellation Reason *
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CANCEL_REASONS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCancelReason(preset)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      cancelReason === preset
                        ? "bg-red-600 text-white"
                        : "border border-[#171717]/12 text-[#4e473f] hover:border-red-500 dark:border-[#F8F3EA]/12 dark:text-[#d4cbc0]"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <textarea
                id="cancel-order-reason"
                rows={3}
                maxLength={300}
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Enter reason for cancelling this order..."
                className="w-full rounded-2xl border border-[#171717]/15 bg-[#F8F3EA]/50 p-3 text-sm text-[#171717] focus:border-red-500 focus:outline-none dark:border-[#F8F3EA]/15 dark:bg-[#171717] dark:text-[#F8F3EA]"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => {
                  setCancelTarget(null);
                  setCancelReason("");
                }}
                className="rounded-full border border-[#171717]/15 px-4 py-2 text-xs font-semibold text-[#4e473f] hover:bg-[#171717]/5 disabled:opacity-60 dark:border-[#F8F3EA]/15 dark:text-[#d4cbc0]"
              >
                Keep Order
              </button>
              <button
                type="submit"
                disabled={cancelling || cancelReason.trim().length < 2}
                className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-red-700 disabled:opacity-50"
              >
                {cancelling ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" />
                )}
                <span>{cancelling ? "Cancelling..." : "Confirm Cancel Order"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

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
