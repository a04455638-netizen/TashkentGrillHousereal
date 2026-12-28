"use client";

import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  ReceiptText,
  ArrowRight,
  Trash2,
  AlertTriangle,
  Store,
  Truck,
  Clock,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useOrdersStore } from "@/stores/ordersStore";
import { useHasHydrated } from "@/hooks/useHasHydrated";
import { useTelegram } from "@/components/TelegramProvider";
import {
  OrderStatusTracker,
  getStatusLabel,
} from "@/components/OrderStatusTracker";
import { calculateLineTotalCents, formatUSD } from "@/lib/format";
import { PAYMENT_STATUSES, PAYMENT_STATUS_META } from "@/lib/payments";
import { useToast } from "@/components/ToastProvider";

export function OrdersClient() {
  const hydrated = useHasHydrated();
  const orders = useOrdersStore((state) => state.orders);
  const updateDemoOrderStatus = useOrdersStore(
    (state) => state.updateDemoOrderStatus
  );
  const deleteDemoOrder = useOrdersStore((state) => state.deleteDemoOrder);
  const clearDemoOrders = useOrdersStore((state) => state.clearDemoOrders);
  const { haptic } = useTelegram();
  const { showToast } = useToast();
  const { messages } = useLanguage();

  if (!hydrated) {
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
        </div>
        {orders.length > 0 && (
          <button
            type="button"
            onClick={() => {
              haptic("warning");
              clearDemoOrders();
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#171717]/12 px-3.5 py-2 text-xs font-semibold text-[#655c52] hover:border-[#E97824] hover:text-[#E97824] dark:border-[#F8F3EA]/12 dark:text-[#a89f93]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Demo History</span>
          </button>
        )}
      </div>

      {orders.length === 0 ? (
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
          {/* Demo Banner */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#E97824]/40 bg-[#E97824]/10 p-3.5 text-xs text-[#4e473f] dark:text-[#dfd6cb]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E97824]" />
            <span>
              <strong>Local Demo Orders Only:</strong> Stored in your browser
              until Supabase is connected. Use the simulator buttons on any card
              to preview every animated order status transition.
            </span>
          </div>

          <AnimatePresence initial={false}>
            {orders.map((order) => (
              <motion.article
                key={order.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="space-y-5 rounded-[32px] border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] sm:p-6"
              >
                {/* Header Row */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#171717]/8 pb-4 dark:border-[#F8F3EA]/8">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-serif text-2xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
                        {order.id}
                      </h2>
                      <span className="rounded-full bg-[#E97824]/12 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#E97824]">
                        {getStatusLabel(order.status)}
                      </span>
                      <span className="rounded-full border border-[#C6A267]/40 bg-[#C6A267]/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#C6A267]">
                        Payment:{" "}
                        {PAYMENT_STATUS_META[order.paymentStatus]?.label ||
                          "Awaiting Payment"}
                      </span>
                      <span className="rounded-full border border-[#171717]/15 bg-[#171717]/5 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#655c52] dark:border-[#F8F3EA]/15 dark:text-[#a89f93]">
                        {order.kitchenSent ? "Kitchen Notified" : "Held (Unpaid)"}
                      </span>
                    </div>
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#655c52] dark:text-[#a89f93]">
                      <span className="inline-flex items-center gap-1 capitalize">
                        {order.fulfillmentType === "delivery" ? (
                          <Truck className="h-3.5 w-3.5 text-[#C6A267]" />
                        ) : (
                          <Store className="h-3.5 w-3.5 text-[#C6A267]" />
                        )}
                        {order.fulfillmentType}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-[#C6A267]" />
                        {order.requestedTime || "ASAP (demo)"}
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      haptic("light");
                      deleteDemoOrder(order.id);
                    }}
                    aria-label={`Delete demo order ${order.id}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#8d8277] transition-colors hover:bg-[#E97824]/12 hover:text-[#E97824]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Payment Verification Action Bar */}
                {order.paymentStatus !== PAYMENT_STATUSES.CANCELLED && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C6A267]/30 bg-[#F8F3EA]/65 px-4 py-3 text-xs dark:bg-[#171717]/70">
                    <span className="text-[#4e473f] dark:text-[#d4cbc0]">
                      {
                        PAYMENT_STATUS_META[order.paymentStatus]
                          ?.customerMessage
                      }
                    </span>
                    <Link
                      href={`/payment/${encodeURIComponent(order.id)}`}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#E97824] px-4 text-xs font-semibold text-white hover:bg-[#d46515]"
                    >
                      <span>
                        {order.paymentStatus === PAYMENT_STATUSES.APPROVED
                          ? "View Receipt Status"
                          : order.paymentStatus === PAYMENT_STATUSES.REJECTED
                          ? "Upload New Receipt"
                          : order.paymentStatus ===
                            PAYMENT_STATUSES.RECHECK_REQUIRED
                          ? "Upload Evidence"
                          : order.paymentStatus ===
                            PAYMENT_STATUSES.PENDING_REVIEW
                          ? "Review Payment"
                          : "Pay & Upload Receipt"}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                )}

                {/* Animated Status Tracker */}
                <OrderStatusTracker
                  status={order.status}
                  fulfillmentType={order.fulfillmentType}
                  onSimulateStatus={(nextStatus) => {
                    const res = updateDemoOrderStatus(order.id, nextStatus);
                    if (res && !res.ok) {
                      haptic("warning");
                      showToast(res.error, "info");
                      return;
                    }
                    haptic("selection");
                  }}
                />

                {/* Order Items & Contact Details */}
                <div className="grid gap-4 border-t border-[#171717]/8 pt-4 text-xs dark:border-[#F8F3EA]/8 sm:grid-cols-2">
                  <div className="space-y-2">
                    <p className="font-semibold uppercase tracking-[0.14em] text-[#C6A267]">
                      Items ({order.itemCount})
                    </p>
                    <ul className="space-y-1.5 text-[#4e473f] dark:text-[#d4cbc0]">
                      {(order.items || []).map((line) => (
                        <li key={line.lineKey} className="flex justify-between gap-2">
                          <span>
                            {line.quantity} × {line.name}
                            {line.specialInstructions && (
                              <span className="block text-[11px] text-[#756b60]">
                                Note: {line.specialInstructions}
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 font-semibold tabular-nums">
                            {formatUSD(
                              calculateLineTotalCents(
                                line.priceCents,
                                line.quantity
                              )
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex justify-between border-t border-[#171717]/8 pt-2 text-sm font-bold text-[#171717] dark:border-[#F8F3EA]/8 dark:text-[#F8F3EA]">
                      <span>Subtotal</span>
                      <span className="tabular-nums text-[#E97824]">
                        {formatUSD(order.subtotalCents)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2 text-[#4e473f] dark:text-[#d4cbc0]">
                    <p className="font-semibold uppercase tracking-[0.14em] text-[#C6A267]">
                      Details
                    </p>
                    <p>
                      <span className="font-semibold">Guest:</span>{" "}
                      {order.contact?.fullName}
                    </p>
                    <p>
                      <span className="font-semibold">Phone:</span>{" "}
                      {order.contact?.phone}
                    </p>
                    {order.deliveryAddress && (
                      <p>
                        <span className="font-semibold">Delivery:</span>{" "}
                        {order.deliveryAddress.street}
                        {order.deliveryAddress.apartment
                          ? `, ${order.deliveryAddress.apartment}`
                          : ""}
                        , {order.deliveryAddress.city},{" "}
                        {order.deliveryAddress.state}{" "}
                        {order.deliveryAddress.zip}
                      </p>
                    )}
                    {order.notes && (
                      <p>
                        <span className="font-semibold">Order notes:</span>{" "}
                        {order.notes}
                      </p>
                    )}
                    <p className="text-[11px] text-[#756b60]">
                      Taxes, tips &amp; delivery charges TBD (not calculated in
                      demo).
                    </p>
                  </div>
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
