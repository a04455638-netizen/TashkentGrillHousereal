"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Store,
  MapPin,
  ArrowLeft,
  Clock,
  Lock,
  ShoppingBag,
  ArrowRight,
  FlaskConical,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { useCartStore } from "@/stores/cartStore";
import { useOrdersStore } from "@/stores/ordersStore";
import { useHasHydrated } from "@/hooks/useHasHydrated";
import { useTelegram } from "@/components/TelegramProvider";
import { useToast } from "@/components/ToastProvider";
import {
  calculateLineTotalCents,
  calculateSubtotalCents,
  formatUSD,
  formatUSPhone,
  isValidUSPhone,
} from "@/lib/format";
import { RESTAURANT_INFO } from "@/data/restaurant";
import { getFreshTelegramInitData } from "@/lib/telegram";
import { useLanguage } from "@/components/LanguageProvider";
import { useOrderingAvailability } from "@/hooks/useOrderingAvailability";
import { OrderingPausedBanner } from "@/components/OrderingPausedBanner";
import { getAvailabilityBlockedMessage } from "@/lib/availability";

export function CheckoutClient() {
  const router = useRouter();
  const hydrated = useHasHydrated();
  const items = useCartStore((state) => state.items);
  const clearCart = useCartStore((state) => state.clearCart);
  const saveOrderReference = useOrdersStore((state) => state.saveOrderReference);
  const { user: tgUser, initData, isReady: tgReady, haptic } = useTelegram();
  const { locale } = useLanguage();
  const { availability, refresh: refreshAvailability } = useOrderingAvailability();
  const { showToast } = useToast();
  const idempotencyRef = useRef(
    `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  );

  const [fullName, setFullName] = useState(
    tgUser ? [tgUser.first_name, tgUser.last_name].filter(Boolean).join(" ") : ""
  );
  const [phone, setPhone] = useState("");
  const [requestedTimeMode, setRequestedTimeMode] = useState("asap");
  const [requestedDate, setRequestedDate] = useState("");
  const [requestedTime, setRequestedTime] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [payMode, setPayMode] = useState({
    loaded: false,
    testModeEnabled: false,
    canSimulate: false,
    isLivePaymentConfigured: false,
  });

  useEffect(() => {
    const liveInitData = getFreshTelegramInitData(initData);
    fetch("/api/payments/mode", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ telegramInitData: liveInitData }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok) {
          setPayMode({
            loaded: true,
            testModeEnabled: Boolean(d.testModeEnabled),
            canSimulate: Boolean(d.canSimulate),
            isLivePaymentConfigured: Boolean(d.isLivePaymentConfigured),
          });
        } else {
          setPayMode((p) => ({ ...p, loaded: true }));
        }
      })
      .catch(() => setPayMode((p) => ({ ...p, loaded: true })));
  }, [initData, tgReady]);

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-24 animate-pulse rounded-3xl bg-[#171717]/10 dark:bg-[#F8F3EA]/10" />
      </div>
    );
  }

  const subtotalCents = calculateSubtotalCents(items);
  const subtotalLabel = formatUSD(subtotalCents) || "$0.00";

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#C6A267]/15 text-[#E97824]">
          <ShoppingBag className="h-7 w-7" />
        </div>
        <h1 className="mt-5 font-serif text-3xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
          Nothing to check out yet
        </h1>
        <p className="mt-2 text-sm text-[#655c52] dark:text-[#a89f93]">
          Add verified priced dishes from the menu before checking out.
        </p>
        <Link
          href="/menu"
          className="mt-6 inline-flex h-11 items-center rounded-full bg-[#E97824] px-6 text-sm font-semibold text-white hover:bg-[#d46515]"
        >
          Browse Menu
        </Link>
      </div>
    );
  }

  const validate = () => {
    const nextErrors = {};
    if (!fullName.trim() || fullName.trim().length < 2) {
      nextErrors.fullName = "Please enter your full name.";
    }
    if (!isValidUSPhone(phone)) {
      nextErrors.phone = "Enter a valid 10-digit US phone number.";
    }
    if (requestedTimeMode === "scheduled") {
      if (!requestedDate || !requestedTime) {
        nextErrors.requestedTime = "Select both a pickup date and time, or choose ASAP.";
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  /**
   * Real Server-Side Order Creation via POST /api/orders -> create_order_atomic.
   * NEVER invents fake order IDs or silently falls back to localStorage demo orders.
   * NEVER navigates until Supabase confirms insertion and returns order_number.
   */
  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError(null);
    if (!validate()) {
      haptic("error");
      return;
    }

    setSubmitting(true);
    try {
      // Recheck live availability right before creating an order (handles previously opened checkout tabs!)
      const liveAvail = await refreshAvailability();
      if (liveAvail && !liveAvail.canOrder) {
        const msg = getAvailabilityBlockedMessage(liveAvail.reason || "paused", locale);
        setSubmitError(msg);
        haptic("error");
        showToast(msg, "error");
        return;
      }

      const requestedLabel =
        requestedTimeMode === "asap"
          ? "ASAP Pickup"
          : `${requestedDate} at ${requestedTime}`;

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locale,
          idempotencyKey: idempotencyRef.current,
          fulfillmentType: "pickup",
          contact: {
            fullName: fullName.trim(),
            phone: formatUSPhone(phone),
          },
          requestedTime: requestedLabel,
          notes,
          telegramInitData: getFreshTelegramInitData(initData),
          items: items.map((i) => ({
            id: i.id,
            quantity: i.quantity,
            specialInstructions: i.specialInstructions || "",
          })),
        }),
      });

      const json = await res.json().catch(() => ({ ok: false, error: "Invalid server response." }));
      if (!res.ok || !json?.ok || !json?.data?.order_number) {
        const msg = json?.error || "Could not create order in database. Your bag is saved.";
        setSubmitError(msg);
        haptic("error");
        showToast(msg, "error");
        return;
      }

      const dbOrder = json.data;

      // Cache real Supabase order reference locally so Payment screen can authenticate via orderAccessToken
      saveOrderReference({
        id: dbOrder.order_number,
        dbOrderId: dbOrder.order_id,
        paymentId: dbOrder.payment_id,
        orderAccessToken: dbOrder.order_access_token,
        isTest: Boolean(dbOrder.is_test),
        fulfillmentType: "pickup",
        itemCount: items.reduce((s, i) => s + i.quantity, 0),
        subtotalCents: dbOrder.total_cents,
        contact: {
          fullName: dbOrder.is_test ? `[TEST] ${fullName.trim()}` : fullName.trim(),
          phone: formatUSPhone(phone),
        },
        notes: notes.trim(),
        items,
        requestedTime: requestedLabel,
        paymentStatus: dbOrder.payment_status || "AWAITING_PAYMENT",
        status: "pending",
        kitchenSent: false,
      });

      haptic("success");
      clearCart();
      router.push(`/payment/${encodeURIComponent(dbOrder.order_number)}`);
    } catch {
      const msg = "Network error while creating your order. Your bag is preserved — please try again.";
      setSubmitError(msg);
      haptic("error");
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  /**
   * Authorized Test Payment Mode shortcut: creates real isolated is_test=true order
   * + watermarked TEST receipt image & dispatches immediately to @TashkentGrillAdminBot.
   */
  const handleSimulatePayment = async () => {
    setSubmitError(null);
    if (!validate()) {
      haptic("error");
      return;
    }
    setSimulating(true);
    try {
      const liveAvail = await refreshAvailability();
      if (liveAvail && !liveAvail.canOrder) {
        const msg = getAvailabilityBlockedMessage(liveAvail.reason || "paused", locale);
        setSubmitError(msg);
        haptic("error");
        showToast(msg, "error");
        return;
      }

      const requestedLabel =
        requestedTimeMode === "asap"
          ? "ASAP Pickup"
          : `${requestedDate} at ${requestedTime}`;

      const res = await fetch("/api/payments/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locale,
          idempotencyKey: `sim-${idempotencyRef.current}`,
          contact: { fullName: fullName.trim(), phone: formatUSPhone(phone) },
          requestedTime: requestedLabel,
          notes,
          telegramInitData: getFreshTelegramInitData(initData),
          items: items.map((i) => ({
            id: i.id,
            quantity: i.quantity,
            specialInstructions: i.specialInstructions || "",
          })),
        }),
      });
      const data = await res.json().catch(() => ({ ok: false, error: "Invalid server response." }));
      if (!res.ok || !data.ok || !data.orderNumber) {
        const msg = data.error || "Test simulation failed. Your bag is saved.";
        setSubmitError(msg);
        haptic("error");
        showToast(msg, "error");
        return;
      }

      saveOrderReference({
        id: data.orderNumber,
        dbOrderId: data.orderId,
        orderAccessToken: data.orderAccessToken,
        isTest: true,
        fulfillmentType: "pickup",
        itemCount: items.reduce((s, i) => s + i.quantity, 0),
        subtotalCents: data.amountCents,
        contact: { fullName: `[TEST] ${fullName.trim()}`, phone: formatUSPhone(phone) },
        notes: `[TEST ORDER] ${notes}`.trim(),
        items,
        requestedTime: requestedLabel,
        paymentStatus: "PENDING_REVIEW",
        latestSubmissionId: data.submissionId,
        status: "pending",
        kitchenSent: false,
      });

      haptic("success");
      showToast(
        data.adminBotDispatched
          ? "Test receipt sent to Admin Telegram Bot!"
          : "Test order & receipt created in database."
      );
      clearCart();
      router.push(`/payment/${encodeURIComponent(data.orderNumber)}`);
    } catch {
      const msg = "Network error simulating test payment. Your bag is preserved.";
      setSubmitError(msg);
      showToast(msg, "error");
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <Link
        href="/cart"
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#655c52] transition-colors hover:text-[#E97824] dark:text-[#a89f93]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Bag</span>
      </Link>

      {/* Prominent Pause / Closed / Pickup Disabled Banner */}
      {!availability.canOrder && (
        <div className="mt-4">
          <OrderingPausedBanner availability={availability} />
        </div>
      )}

      {/* Clear TEST MODE Banner */}
      {payMode.testModeEnabled && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 rounded-3xl border-2 border-amber-500/70 bg-amber-500/15 p-4 text-[#171717] dark:text-[#F8F3EA]"
        >
          <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="text-sm font-bold uppercase tracking-wide">
              🧪 TEST MODE ACTIVE — No Real Payments
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#4e473f] dark:text-[#e5dcd0]">
              {payMode.canSimulate
                ? "Authorized tester verified. Creating an order saves a real isolated TEST record in the database (excluded from real revenue & kitchen). Upload a test receipt or click Simulate Payment below."
                : "Test Payment Mode is active for authorized testers only. Real payments are not configured yet."}
            </p>
          </div>
        </div>
      )}

      {/* Database / Server Error Banner */}
      {submitError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 rounded-3xl border border-red-500/50 bg-red-500/10 p-4 text-sm text-red-800 dark:text-red-300"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">Could not create order</p>
            <p className="mt-0.5 text-xs">{submitError}</p>
          </div>
        </div>
      )}

      {/* Pickup Notice Banner */}
      <div className="mt-4 flex items-start gap-3 rounded-3xl border border-[#E97824]/45 bg-[#E97824]/10 p-4 text-[#171717] dark:bg-[#E97824]/14 dark:text-[#F8F3EA] sm:p-5">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#E97824]" />
        <div>
          <p className="text-sm font-bold">
            Pickup Only — Manual Transfer Verification
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#4e473f] dark:text-[#dfd6cb]">
            All orders are prepared fresh for in-store pickup in Naperville. Your
            final total is calculated on the server and saved before moving to the
            receipt upload screen.
          </p>
        </div>
      </div>

      <h1 className="mt-6 font-serif text-4xl font-semibold tracking-tight text-[#171717] dark:text-[#F8F3EA]">
        Pickup Checkout
      </h1>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-6 grid gap-8 lg:grid-cols-12"
      >
        <div className="space-y-6 lg:col-span-7">
          {/* 1. Pickup Location */}
          <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
                1 · Pickup Location
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E97824]/12 px-3 py-1 text-[11px] font-bold text-[#E97824]">
                <Store className="h-3.5 w-3.5" />
                Pickup Only
              </span>
            </div>

            <div className="mt-4 flex items-start gap-3 rounded-2xl bg-[#F8F3EA] p-4 text-xs text-[#4e473f] dark:bg-[#171717] dark:text-[#d4cbc0]">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#E97824]" />
              <div>
                <p className="text-sm font-semibold text-[#171717] dark:text-[#F8F3EA]">
                  {RESTAURANT_INFO.name}
                </p>
                <p className="mt-1 text-sm">{RESTAURANT_INFO.address.formatted}</p>
              </div>
            </div>
          </section>

          {/* 2. Customer Contact Details */}
          <section className="space-y-4 rounded-3xl border border-[#171717]/10 bg-white p-5 dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
              2 · Contact Details
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="checkout-name"
                  className="mb-1.5 block text-xs font-semibold text-[#171717] dark:text-[#F8F3EA]"
                >
                  Full Name *
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="First and last name"
                  className="h-11 w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 px-3.5 text-sm text-[#171717] focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#171717] dark:text-[#F8F3EA]"
                />
                {errors.fullName && (
                  <p className="mt-1 text-xs text-[#E97824]">{errors.fullName}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-phone"
                  className="mb-1.5 block text-xs font-semibold text-[#171717] dark:text-[#F8F3EA]"
                >
                  US Phone Number *
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  value={phone}
                  onChange={(e) => setPhone(formatUSPhone(e.target.value))}
                  placeholder="(630) 555-0199"
                  className="h-11 w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 px-3.5 text-sm text-[#171717] focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#171717] dark:text-[#F8F3EA]"
                />
                {errors.phone && (
                  <p className="mt-1 text-xs text-[#E97824]">{errors.phone}</p>
                )}
              </div>
            </div>
          </section>

          {/* 3. Pickup Time & Notes */}
          <section className="space-y-4 rounded-3xl border border-[#171717]/10 bg-white p-5 dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
              3 · Requested Pickup Time &amp; Notes
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRequestedTimeMode("asap")}
                aria-pressed={requestedTimeMode === "asap"}
                className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-semibold transition-all sm:text-sm ${
                  requestedTimeMode === "asap"
                    ? "border-[#E97824] bg-[#E97824]/10 text-[#E97824]"
                    : "border-[#171717]/12 text-[#4e473f] dark:border-[#F8F3EA]/12 dark:text-[#d4cbc0]"
                }`}
              >
                <Clock className="h-4 w-4" />
                <span>ASAP Pickup</span>
              </button>
              <button
                type="button"
                onClick={() => setRequestedTimeMode("scheduled")}
                aria-pressed={requestedTimeMode === "scheduled"}
                className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-semibold transition-all sm:text-sm ${
                  requestedTimeMode === "scheduled"
                    ? "border-[#E97824] bg-[#E97824]/10 text-[#E97824]"
                    : "border-[#171717]/12 text-[#4e473f] dark:border-[#F8F3EA]/12 dark:text-[#d4cbc0]"
                }`}
              >
                <Clock className="h-4 w-4" />
                <span>Choose Pickup Time</span>
              </button>
            </div>

            {requestedTimeMode === "scheduled" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="checkout-date"
                    className="mb-1.5 block text-xs font-semibold text-[#171717] dark:text-[#F8F3EA]"
                  >
                    Pickup Date *
                  </label>
                  <input
                    id="checkout-date"
                    type="date"
                    value={requestedDate}
                    onChange={(e) => setRequestedDate(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 px-3 text-sm text-[#171717] focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#171717] dark:text-[#F8F3EA]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="checkout-time"
                    className="mb-1.5 block text-xs font-semibold text-[#171717] dark:text-[#F8F3EA]"
                  >
                    Pickup Time *
                  </label>
                  <input
                    id="checkout-time"
                    type="time"
                    value={requestedTime}
                    onChange={(e) => setRequestedTime(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 px-3 text-sm text-[#171717] focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#171717] dark:text-[#F8F3EA]"
                  />
                </div>
                {errors.requestedTime && (
                  <p className="text-xs text-[#E97824] sm:col-span-2">
                    {errors.requestedTime}
                  </p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="checkout-notes"
                className="mb-1.5 block text-xs font-semibold text-[#171717] dark:text-[#F8F3EA]"
              >
                Order Notes{" "}
                <span className="font-normal text-[#756b60]">(optional)</span>
              </label>
              <textarea
                id="checkout-notes"
                rows={2}
                maxLength={300}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Utensils, allergies, or pickup notes..."
                className="w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 p-3 text-sm text-[#171717] focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#171717] dark:text-[#F8F3EA]"
              />
            </div>
          </section>

          {/* 4. Payment Method */}
          <section className="space-y-3 rounded-3xl border border-[#171717]/10 bg-white p-5 dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
                4 · Payment Method
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#171717]/6 px-2.5 py-0.5 text-[10px] font-semibold text-[#756b60] dark:bg-[#F8F3EA]/8 dark:text-[#a89f93]">
                <Lock className="h-3 w-3" /> Manual Verification
              </span>
            </div>

            <div className="rounded-2xl border border-[#C6A267]/45 bg-[#C6A267]/10 p-3.5 text-xs text-[#4e473f] dark:text-[#dfd6cb]">
              <p className="font-semibold text-[#171717] dark:text-[#F8F3EA]">
                {payMode.testModeEnabled && !payMode.isLivePaymentConfigured
                  ? "Simulated Test Transfer + Receipt Upload"
                  : "Manual Bank Transfer + Mandatory Receipt Verification"}
              </p>
              <p className="mt-1 leading-relaxed">
                After creating your order in our database, you&apos;ll receive a
                unique Order ID and upload a receipt image for verification.
                Unpaid orders are never sent to the kitchen.
              </p>
            </div>
          </section>
        </div>

        {/* Order Summary */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 space-y-5 rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-md dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] sm:p-6">
            <h2 className="font-serif text-2xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
              Order Summary
            </h2>

            <ul className="max-h-72 divide-y divide-[#171717]/8 overflow-y-auto pr-1 dark:divide-[#F8F3EA]/8">
              {items.map((item) => (
                <li key={item.lineKey} className="py-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-[#171717] dark:text-[#F8F3EA]">
                        {item.quantity} × {item.name}
                      </p>
                      {item.specialInstructions && (
                        <p className="mt-0.5 text-[11px] text-[#756b60] dark:text-[#9e9589]">
                          Note: {item.specialInstructions}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums text-[#171717] dark:text-[#F8F3EA]">
                      {formatUSD(calculateLineTotalCents(item.priceCents, item.quantity))}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            <div className="space-y-2.5 border-t border-[#171717]/10 pt-4 text-sm dark:border-[#F8F3EA]/10">
              <div className="flex items-center justify-between">
                <span className="text-[#655c52] dark:text-[#a89f93]">Subtotal</span>
                <span className="text-base font-bold tabular-nums text-[#171717] dark:text-[#F8F3EA]">
                  {subtotalLabel}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#756b60] dark:text-[#9e9589]">Fulfillment</span>
                <span className="font-semibold text-[#171717] dark:text-[#F8F3EA]">
                  Pickup Only
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#756b60] dark:text-[#9e9589]">Taxes &amp; fees</span>
                <span className="font-medium text-[#C6A267]">
                  Confirmed at restaurant
                </span>
              </div>
            </div>

            {payMode.testModeEnabled && payMode.canSimulate && (
              <button
                type="button"
                disabled={simulating || submitting || !availability.canOrder}
                onClick={handleSimulatePayment}
                className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-full border-2 border-amber-500 bg-amber-500/15 px-6 text-sm font-bold text-amber-900 transition-all hover:bg-amber-500 hover:text-white disabled:cursor-not-allowed disabled:opacity-50 dark:text-amber-300 dark:hover:text-[#171717]"
              >
                {simulating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FlaskConical className="h-4 w-4" />
                )}
                <span>{simulating ? "Sending Test Receipt..." : "Simulate Payment (Test Mode)"}</span>
              </button>
            )}

            <button
              type="submit"
              disabled={submitting || simulating || !availability.canOrder}
              className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-[#E97824] px-6 text-sm font-semibold text-white shadow-lg shadow-[#E97824]/25 transition-all hover:bg-[#d46515] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              <span>
                {submitting
                  ? "Creating Order..."
                  : "Create Order & Continue to Payment"}
              </span>
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
}
