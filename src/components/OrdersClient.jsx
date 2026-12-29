"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  ReceiptText,
  ArrowRight,
  Store,
  Clock,
  RefreshCw,
  CheckCircle2,
  FlaskConical,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useOrdersStore } from "@/stores/ordersStore";
import { useHasHydrated } from "@/hooks/useHasHydrated";
import { useTelegram } from "@/components/TelegramProvider";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { getFreshTelegramInitData, getTelegramWebApp } from "@/lib/telegram";
import {
  OrderStatusTracker,
  getStatusLabel,
} from "@/components/OrderStatusTracker";
import { formatUSD } from "@/lib/format";
import { PAYMENT_STATUSES, PAYMENT_STATUS_META } from "@/lib/payments";
import { RESTAURANT_INFO } from "@/data/restaurant";

const PAYMENT_BADGE_CLASSES = {
  AWAITING_PAYMENT: "border-[#C6A267]/45 bg-[#C6A267]/12 text-[#C6A267]",
  PENDING_REVIEW: "border-[#E97824]/45 bg-[#E97824]/12 text-[#E97824]",
  APPROVED:
    "border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
  REJECTED:
    "border-red-500/45 bg-red-500/12 text-red-700 dark:text-red-400",
  RECHECK_REQUIRED:
    "border-amber-500/45 bg-amber-500/12 text-amber-700 dark:text-amber-300",
  CANCELLED:
    "border-[#171717]/20 bg-[#171717]/8 text-[#756b60] dark:border-[#F8F3EA]/20 dark:text-[#9e9589]",
};

function formatOrderTimestamp(iso) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function OrdersClient() {
  const hydrated = useHasHydrated();
  const cachedOrders = useOrdersStore((state) => state.orders);
  const { initData, isReady: tgReady, haptic } = useTelegram();
  const { messages } = useLanguage();

  const [dbOrders, setDbOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const cachedRefsRef = useRef([]);

  // Keep latest guest access token references without re-creating fetch callback on every render
  useEffect(() => {
    cachedRefsRef.current = (cachedOrders || [])
      .filter((o) => o?.id && o?.orderAccessToken)
      .map((o) => ({
        orderNumber: o.id,
        orderAccessToken: o.orderAccessToken,
      }));
  }, [cachedOrders]);

  const fetchLiveOrders = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await fetch("/api/orders/list", {
          method: "POST",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            telegramInitData: getFreshTelegramInitData(initData),
            orderReferences: cachedRefsRef.current,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.ok) {
          if (!silent) {
            setError(json?.error || "Unable to load live order status.");
          }
          return;
        }
        setDbOrders(Array.isArray(json.orders) ? json.orders : []);
      } catch {
        if (!silent) {
          setError("Network error while syncing orders with Supabase.");
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [initData]
  );

  // Initial fetch, Telegram ready refresh, adaptive polling (7s active / 25s terminal),
  // Realtime, online reconnect, and foreground/reopen listeners
  useEffect(() => {
    if (!hydrated) return;
    fetchLiveOrders({ silent: false });

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        fetchLiveOrders({ silent: true });
      }
    };
    const onFocus = () => fetchLiveOrders({ silent: true });
    const onOnline = () => fetchLiveOrders({ silent: true });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);

    // Telegram Mini App reopen/foreground event
    const tg = getTelegramWebApp();
    const onTgActivated = () => fetchLiveOrders({ silent: true });
    try {
      tg?.onEvent?.("activated", onTgActivated);
    } catch {
      // Safe fallback for older Telegram clients
    }

    // Supabase Realtime live status sync (unique channel name avoids StrictMode/multi-mount collisions)
    let supabase = null;
    let channel = null;
    try {
      supabase = createBrowserSupabaseClient();
      channel = supabase
        ? supabase
            .channel(`customer-orders-live-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
            .on(
              "postgres_changes",
              { event: "*", schema: "public", table: "orders" },
              () => fetchLiveOrders({ silent: true })
            )
            .on(
              "postgres_changes",
              { event: "*", schema: "public", table: "payments" },
              () => fetchLiveOrders({ silent: true })
            )
            .subscribe()
        : null;
    } catch {
      channel = null;
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      try {
        tg?.offEvent?.("activated", onTgActivated);
      } catch {
        // Safe cleanup
      }
      if (supabase && channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [hydrated, tgReady, fetchLiveOrders]);

  // Fast 7s polling whenever any order is still active/unpaid; 25s otherwise
  useEffect(() => {
    if (!hydrated) return;
    const hasActiveOrder = dbOrders.some(
      (o) => o.status !== "completed" && o.status !== "cancelled"
    );
    const pollMs = hasActiveOrder ? 7000 : 25000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchLiveOrders({ silent: true });
      }
    }, pollMs);
    return () => window.clearInterval(timer);
  }, [hydrated, dbOrders, fetchLiveOrders]);

  if (!hydrated || (loading && dbOrders.length === 0)) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-10 w-44 animate-pulse rounded-xl bg-[#171717]/10 dark:bg-[#F8F3EA]/10" />
        <div className="mt-6 h-56 animate-pulse rounded-3xl bg-[#171717]/8 dark:bg-[#F8F3EA]/8" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
            {messages.orders.eyebrow}
          </p>
          <h1 className="mt-1 font-serif text-4xl font-semibold tracking-tight text-[#171717] dark:text-[#F8F3EA]">
            {messages.orders.title}
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[#655c52] dark:text-[#a89f93]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#C6A267]" />
            <span>Live status synced automatically from Supabase</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            haptic("light");
            fetchLiveOrders({ silent: true });
          }}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#171717]/12 bg-white px-4 py-2 text-xs font-semibold text-[#4e473f] transition-colors hover:border-[#E97824] hover:text-[#E97824] disabled:opacity-60 dark:border-[#F8F3EA]/12 dark:bg-[#201f1e] dark:text-[#d4cbc0]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          <span>{refreshing ? "Syncing..." : "Refresh"}</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-2xl border border-red-500/40 bg-red-500/10 p-3.5 text-xs text-red-800 dark:text-red-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {dbOrders.length === 0 ? (
        <div className="mt-8 rounded-[32px] border border-dashed border-[#C6A267]/45 bg-white px-6 py-16 text-center shadow-sm dark:border-[#C6A267]/30 dark:bg-[#201f1e]">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#C6A267]/12 text-[#E97824]">
            <ReceiptText className="h-7 w-7" />
          </div>
          <h2 className="mt-5 font-serif text-3xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
            {messages.orders.emptyTitle}
          </h2>
          <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[#655c52] dark:text-[#a89f93]">
            {messages.orders.emptySubtitle}
          </p>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/menu"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#E97824] px-6 text-sm font-semibold text-white shadow-lg shadow-[#E97824]/25 transition-colors hover:bg-[#d46515]"
            >
              <span>{messages.orders.exploreMenu}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/cart"
              className="inline-flex h-12 items-center justify-center rounded-full border border-[#171717]/15 px-6 text-sm font-semibold text-[#171717] transition-colors hover:border-[#E97824] hover:text-[#E97824] dark:border-[#F8F3EA]/15 dark:text-[#F8F3EA]"
            >
              {messages.orders.openBag}
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <AnimatePresence initial={false}>
            {dbOrders.map((order) => {
              const paymentStatus =
                order.payment_status || PAYMENT_STATUSES.AWAITING_PAYMENT;
              const isApproved = paymentStatus === PAYMENT_STATUSES.APPROVED;
              const isTest = Boolean(order.is_test);
              const needsReceiptAction =
                paymentStatus === PAYMENT_STATUSES.AWAITING_PAYMENT ||
                paymentStatus === PAYMENT_STATUSES.REJECTED ||
                paymentStatus === PAYMENT_STATUSES.RECHECK_REQUIRED;
              const paymentMeta =
                PAYMENT_STATUS_META[paymentStatus] ||
                PAYMENT_STATUS_META.AWAITING_PAYMENT;
              const itemCount = (order.items || []).reduce(
                (sum, line) => sum + (line.quantity || 0),
                0
              );

              return (
                <motion.article
                  key={order.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  className={`space-y-5 rounded-[32px] border bg-white p-5 shadow-sm dark:bg-[#201f1e] sm:p-6 ${
                    isTest
                      ? "border-amber-500/45"
                      : "border-[#171717]/10 dark:border-[#F8F3EA]/10"
                  }`}
                >
                  {/* Header Row with prominent Order ID */}
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#171717]/8 pb-4 dark:border-[#F8F3EA]/8">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-mono text-2xl font-bold tracking-tight text-[#171717] dark:text-[#F8F3EA]">
                          #{order.order_number}
                        </h2>
                        {isTest && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/60 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-amber-800 dark:text-amber-300">
                            <FlaskConical className="h-3 w-3" />
                            TEST ORDER
                          </span>
                        )}
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${
                            PAYMENT_BADGE_CLASSES[paymentStatus] ||
                            PAYMENT_BADGE_CLASSES.AWAITING_PAYMENT
                          }`}
                        >
                          {isApproved
                            ? isTest
                              ? "Payment Approved (Simulated)"
                              : "Payment Approved"
                            : paymentMeta.label}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] ${
                            order.status === "completed"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                              : order.status === "cancelled"
                              ? "bg-red-500/12 text-red-700 dark:text-red-300"
                              : "bg-[#E97824]/12 text-[#E97824]"
                          }`}
                        >
                          {order.status === "completed"
                            ? "Completed"
                            : order.status === "accepted"
                            ? "Order Accepted"
                            : getStatusLabel(order.status)}
                        </span>
                      </div>

                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#655c52] dark:text-[#a89f93]">
                        <span className="inline-flex items-center gap-1">
                          <Store className="h-3.5 w-3.5 text-[#C6A267]" />
                          Pickup Only
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-[#C6A267]" />
                          {order.requested_time || "ASAP Pickup"}
                        </span>
                        {order.created_at && (
                          <span>{formatOrderTimestamp(order.created_at)}</span>
                        )}
                        <span className="font-medium text-[#756b60] dark:text-[#a89f93]">
                          {isTest
                            ? "Blocked from real kitchen"
                            : order.kitchen_sent
                            ? "Sent to kitchen"
                            : paymentStatus === PAYMENT_STATUSES.CANCELLED
                            ? "Cancelled"
                            : "Awaiting payment approval"}
                        </span>
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#756b60]">
                        Total
                      </p>
                      <p className="text-xl font-bold tabular-nums text-[#E97824]">
                        {formatUSD(order.total_cents)}
                      </p>
                    </div>
                  </div>

                  {/* Status / Payment Callout (NO Pay & Upload Receipt or payment instructions after approval!) */}
                  {isApproved ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200">
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <div>
                          <p className="font-bold">
                            {order.status === "completed"
                              ? `Payment Approved · Completed${isTest ? " (Simulated Test)" : ""}`
                              : order.status === "ready"
                              ? `Payment Approved · Ready for Pickup${isTest ? " (Simulated)" : ""}`
                              : order.status === "preparing"
                              ? `Payment Approved · Preparing${isTest ? " (Simulated)" : ""}`
                              : `Payment Approved · Order Accepted${isTest ? " (Simulated Test)" : ""}`}
                          </p>
                          <p className="mt-0.5 opacity-90">
                            {isTest
                              ? order.status === "completed"
                                ? "Simulated test order lifecycle complete. No real funds charged and nothing entered the real kitchen."
                                : "Simulated test order — no real funds charged, no real food prepared, and blocked from the real kitchen."
                              : order.status === "completed"
                              ? "Thank you for ordering from Tashkent Grill House! Your pickup order is complete."
                              : order.status === "ready"
                              ? `Your order is ready for pickup at ${RESTAURANT_INFO.address.formatted}.`
                              : "Your payment is confirmed and your pickup order is moving through preparation."}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : paymentStatus !== PAYMENT_STATUSES.CANCELLED &&
                    order.status !== "completed" &&
                    order.status !== "cancelled" ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C6A267]/30 bg-[#F8F3EA]/65 px-4 py-3 text-xs dark:bg-[#171717]/70">
                      <span className="text-[#4e473f] dark:text-[#d4cbc0]">
                        {paymentMeta.customerMessage}
                        {paymentStatus === PAYMENT_STATUSES.REJECTED &&
                          order.rejection_reason && (
                            <span className="mt-1 block font-semibold text-red-700 dark:text-red-300">
                              Reason: {order.rejection_reason}
                            </span>
                          )}
                      </span>
                      <Link
                        href={`/payment/${encodeURIComponent(order.order_number)}`}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#E97824] px-4 text-xs font-semibold text-white hover:bg-[#d46515]"
                      >
                        <span>
                          {paymentStatus === PAYMENT_STATUSES.REJECTED
                            ? "Upload New Receipt"
                            : paymentStatus === PAYMENT_STATUSES.RECHECK_REQUIRED
                            ? "Upload Evidence"
                            : paymentStatus === PAYMENT_STATUSES.PENDING_REVIEW
                            ? "View Payment Status"
                            : needsReceiptAction
                            ? "Pay & Upload Receipt"
                            : "View Payment Status"}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ) : null}

                  {/* Animated Pickup Progress Timeline (live DB status, no fake simulator) */}
                  {order.status === "cancelled" && order.rejection_reason && (
                    <div className="rounded-2xl border border-red-500/30 bg-red-500/8 px-4 py-2.5 text-xs text-red-800 dark:text-red-300">
                      <span className="font-bold">Reason:</span> {order.rejection_reason}
                    </div>
                  )}
                  <OrderStatusTracker
                    status={order.status}
                    fulfillmentType="pickup"
                    isTest={isTest}
                  />

                  {/* Order Items & Pickup Details */}
                  <div className="grid gap-4 border-t border-[#171717]/8 pt-4 text-xs dark:border-[#F8F3EA]/8 sm:grid-cols-2">
                    <div className="space-y-2">
                      <p className="font-semibold uppercase tracking-[0.14em] text-[#C6A267]">
                        Items ({itemCount})
                      </p>
                      <ul className="space-y-1.5 text-[#4e473f] dark:text-[#d4cbc0]">
                        {(order.items || []).map((line) => (
                          <li key={line.id} className="flex justify-between gap-2">
                            <span>
                              {line.quantity} × {line.name}
                              {line.specialInstructions && (
                                <span className="block text-[11px] text-[#756b60]">
                                  Note: {line.specialInstructions}
                                </span>
                              )}
                            </span>
                            <span className="shrink-0 font-semibold tabular-nums">
                              {formatUSD(line.lineTotalCents)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <div className="flex justify-between border-t border-[#171717]/8 pt-2 text-sm font-bold text-[#171717] dark:border-[#F8F3EA]/8 dark:text-[#F8F3EA]">
                        <span>Subtotal</span>
                        <span className="tabular-nums text-[#E97824]">
                          {formatUSD(order.subtotal_cents)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 text-[#4e473f] dark:text-[#d4cbc0]">
                      <p className="font-semibold uppercase tracking-[0.14em] text-[#C6A267]">
                        Pickup Details
                      </p>
                      <p>
                        <span className="font-semibold">Order ID:</span>{" "}
                        <span className="font-mono font-bold">
                          #{order.order_number}
                        </span>
                      </p>
                      <p>
                        <span className="font-semibold">Guest:</span>{" "}
                        {order.contact_name}
                      </p>
                      <p>
                        <span className="font-semibold">Phone:</span>{" "}
                        {order.contact_phone}
                      </p>
                      <p className="text-[11px] text-[#756b60]">
                        {RESTAURANT_INFO.address.formatted}
                      </p>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
