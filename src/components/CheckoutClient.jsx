"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Store,
  Truck,
  MapPin,
  ArrowLeft,
  Clock,
  CreditCard,
  Banknote,
  Lock,
  ShoppingBag,
  ArrowRight,
} from "lucide-react";
import { useCartStore } from "@/stores/cartStore";
import { useOrdersStore } from "@/stores/ordersStore";
import { useHasHydrated } from "@/hooks/useHasHydrated";
import { useTelegram } from "@/components/TelegramProvider";
import {
  calculateLineTotalCents,
  calculateSubtotalCents,
  formatUSD,
  formatUSPhone,
  isValidUSPhone,
  isValidUSZip,
} from "@/lib/format";
import { buildDemoOrderSummary } from "@/lib/orderService";
import { RESTAURANT_INFO } from "@/data/restaurant";

const US_STATES = [
  "IL", "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI",
  "ID", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS",
  "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK",
  "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV",
  "WI", "WY", "DC",
];

function getPaymentIcon(id) {
  if (id === "online_payment") return CreditCard;
  return Banknote;
}

export function CheckoutClient() {
  const router = useRouter();
  const hydrated = useHasHydrated();
  const items = useCartStore((state) => state.items);
  const clearCart = useCartStore((state) => state.clearCart);
  const createDemoOrder = useOrdersStore((state) => state.createDemoOrder);
  const { user: tgUser, haptic } = useTelegram();

  const fulfillmentConfig = RESTAURANT_INFO.ordering.fulfillment;
  const enabledFulfillments = useMemo(
    () => Object.values(fulfillmentConfig).filter((entry) => entry.enabled),
    [fulfillmentConfig]
  );

  const [fulfillment, setFulfillment] = useState(
    enabledFulfillments[0]?.id || "pickup"
  );
  const [fullName, setFullName] = useState(
    tgUser ? [tgUser.first_name, tgUser.last_name].filter(Boolean).join(" ") : ""
  );
  const [phone, setPhone] = useState("");
  const [street, setStreet] = useState("");
  const [apartment, setApartment] = useState("");
  const [city, setCity] = useState("Naperville");
  const [stateCode, setStateCode] = useState("IL");
  const [zip, setZip] = useState("");
  const [requestedTimeMode, setRequestedTimeMode] = useState("asap");
  const [requestedDate, setRequestedDate] = useState("");
  const [requestedTime, setRequestedTime] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState({});

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-24 animate-pulse rounded-3xl bg-[#171717]/10 dark:bg-[#F8F3EA]/10" />
      </div>
    );
  }

  const subtotalCents = calculateSubtotalCents(items);
  const subtotalLabel = formatUSD(subtotalCents) || "$0.00";
  const paymentOptions = RESTAURANT_INFO.ordering.payments.filter((option) =>
    option.availableFor.includes(fulfillment)
  );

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
          Add verified priced dishes from the menu before previewing checkout.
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
    if (fulfillment === "delivery") {
      if (!street.trim()) {
        nextErrors.street = "Enter a valid US street address.";
      }
      if (!city.trim()) {
        nextErrors.city = "Enter a city.";
      }
      if (!isValidUSZip(zip)) {
        nextErrors.zip = "Enter a valid 5-digit US ZIP code.";
      }
    }
    if (requestedTimeMode === "scheduled") {
      if (!requestedDate || !requestedTime) {
        nextErrors.requestedTime = "Select both a date and time, or choose ASAP.";
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!validate()) {
      haptic("error");
      return;
    }

    const requestedLabel =
      requestedTimeMode === "asap"
        ? "ASAP (demo preview)"
        : `${requestedDate} at ${requestedTime}`;

    const summary = buildDemoOrderSummary({
      items,
      fulfillmentType: fulfillment,
      contact: {
        fullName: fullName.trim(),
        phone: formatUSPhone(phone),
      },
      deliveryAddress:
        fulfillment === "delivery"
          ? {
              street: street.trim(),
              apartment: apartment.trim(),
              city: city.trim(),
              state: stateCode,
              zip: zip.trim(),
            }
          : null,
      notes,
    });

    const saved = createDemoOrder({
      ...summary,
      requestedTime: requestedLabel,
      paymentMethod: "manual_bank_transfer_demo",
      paymentStatusLabel: "Awaiting manual transfer receipt (demo)",
    });

    haptic("success");
    clearCart();
    router.push(`/payment/${encodeURIComponent(saved.id)}`);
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

      {/* Prominent Demo Banner */}
      <div
        role="alert"
        className="mt-4 flex items-start gap-3 rounded-3xl border border-[#E97824]/45 bg-[#E97824]/10 p-4 text-[#171717] dark:bg-[#E97824]/14 dark:text-[#F8F3EA] sm:p-5"
      >
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#E97824]" />
        <div>
          <p className="text-sm font-bold">
            Demo Checkout Only — No Real Order or Payment Is Processed
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#4e473f] dark:text-[#dfd6cb]">
            Until Supabase and payment confirmation are enabled, submitting this
            form creates a local demo order so you can preview the animated order
            status tracker. No kitchen dispatch or charges occur.
          </p>
        </div>
      </div>

      <h1 className="mt-6 font-serif text-4xl font-semibold tracking-tight text-[#171717] dark:text-[#F8F3EA]">
        Demo Checkout
      </h1>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-6 grid gap-8 lg:grid-cols-12"
      >
        <div className="space-y-6 lg:col-span-7">
          {/* 1. Fulfillment Method */}
          <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
              1 · Fulfillment Method
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {enabledFulfillments.map((option) => {
                const Icon = option.id === "delivery" ? Truck : Store;
                const active = fulfillment === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      haptic("selection");
                      setFulfillment(option.id);
                      setErrors((prev) => ({ ...prev, street: null, zip: null, city: null }));
                    }}
                    aria-pressed={active}
                    className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3.5 text-sm font-semibold transition-all ${
                      active
                        ? "border-[#E97824] bg-[#E97824]/10 text-[#E97824]"
                        : "border-[#171717]/12 text-[#4e473f] hover:border-[#C6A267]/50 dark:border-[#F8F3EA]/12 dark:text-[#d4cbc0]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>

            {fulfillment === "pickup" ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-[#F8F3EA] p-3.5 text-xs text-[#4e473f] dark:bg-[#171717] dark:text-[#d4cbc0]">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E97824]" />
                <div>
                  <p className="font-semibold text-[#171717] dark:text-[#F8F3EA]">
                    {RESTAURANT_INFO.name}
                  </p>
                  <p className="mt-0.5">{RESTAURANT_INFO.address.formatted}</p>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-[#756b60] dark:text-[#9e9589]">
                Delivery area, minimum order, and delivery fee are not yet
                configured (no invented fees are added).
              </p>
            )}
          </section>

          {/* 2. Customer Contact & US Address */}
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

            {fulfillment === "delivery" && (
              <div className="space-y-4 border-t border-[#171717]/10 pt-4 dark:border-[#F8F3EA]/10">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C6A267]">
                  US Delivery Address
                </p>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="checkout-street"
                      className="mb-1.5 block text-xs font-semibold text-[#171717] dark:text-[#F8F3EA]"
                    >
                      Street Address *
                    </label>
                    <input
                      id="checkout-street"
                      type="text"
                      autoComplete="street-address"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="1234 Springbrook Dr"
                      className="h-11 w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 px-3.5 text-sm text-[#171717] focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#171717] dark:text-[#F8F3EA]"
                    />
                    {errors.street && (
                      <p className="mt-1 text-xs text-[#E97824]">{errors.street}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-apt"
                      className="mb-1.5 block text-xs font-semibold text-[#171717] dark:text-[#F8F3EA]"
                    >
                      Apt / Suite #
                    </label>
                    <input
                      id="checkout-apt"
                      type="text"
                      value={apartment}
                      onChange={(e) => setApartment(e.target.value)}
                      placeholder="Apt 2B"
                      className="h-11 w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 px-3.5 text-sm text-[#171717] focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#171717] dark:text-[#F8F3EA]"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="checkout-city"
                      className="mb-1.5 block text-xs font-semibold text-[#171717] dark:text-[#F8F3EA]"
                    >
                      City *
                    </label>
                    <input
                      id="checkout-city"
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 px-3.5 text-sm text-[#171717] focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#171717] dark:text-[#F8F3EA]"
                    />
                    {errors.city && (
                      <p className="mt-1 text-xs text-[#E97824]">{errors.city}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-state"
                      className="mb-1.5 block text-xs font-semibold text-[#171717] dark:text-[#F8F3EA]"
                    >
                      State *
                    </label>
                    <select
                      id="checkout-state"
                      value={stateCode}
                      onChange={(e) => setStateCode(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 px-3 text-sm text-[#171717] focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#171717] dark:text-[#F8F3EA]"
                    >
                      {US_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-zip"
                      className="mb-1.5 block text-xs font-semibold text-[#171717] dark:text-[#F8F3EA]"
                    >
                      ZIP Code *
                    </label>
                    <input
                      id="checkout-zip"
                      type="text"
                      inputMode="numeric"
                      value={zip}
                      onChange={(e) =>
                        setZip(e.target.value.replace(/[^\d-]/g, "").slice(0, 10))
                      }
                      placeholder="60564"
                      className="h-11 w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 px-3.5 text-sm text-[#171717] focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#171717] dark:text-[#F8F3EA]"
                    />
                    {errors.zip && (
                      <p className="mt-1 text-xs text-[#E97824]">{errors.zip}</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 3. Requested Time & Order Notes */}
          <section className="space-y-4 rounded-3xl border border-[#171717]/10 bg-white p-5 dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
              3 · Requested {fulfillment === "delivery" ? "Delivery" : "Pickup"} Time &amp; Notes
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
                <span>ASAP (Demo)</span>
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
                <span>Choose Time</span>
              </button>
            </div>

            {requestedTimeMode === "scheduled" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="checkout-date"
                    className="mb-1.5 block text-xs font-semibold text-[#171717] dark:text-[#F8F3EA]"
                  >
                    Requested Date *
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
                    Requested Time *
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

            <p className="text-[11px] text-[#756b60] dark:text-[#9e9589]">
              Official operating hours are awaiting confirmation and are not
              enforced in demo mode.
            </p>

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
                placeholder="Utensils, gate code, or handoff notes..."
                className="w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 p-3 text-sm text-[#171717] focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#171717] dark:text-[#F8F3EA]"
              />
            </div>
          </section>

          {/* 4. Configurable Payment Methods (All Disabled Until Confirmed) */}
          <section className="space-y-3 rounded-3xl border border-[#171717]/10 bg-white p-5 dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
                4 · Payment Method
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#171717]/6 px-2.5 py-0.5 text-[10px] font-semibold text-[#756b60] dark:bg-[#F8F3EA]/8 dark:text-[#a89f93]">
                <Lock className="h-3 w-3" /> Demo Locked
              </span>
            </div>

            <div className="space-y-2.5">
              <div className="rounded-2xl border border-[#C6A267]/45 bg-[#C6A267]/10 p-3.5 text-xs text-[#4e473f] dark:text-[#dfd6cb]">
                <p className="font-semibold text-[#171717] dark:text-[#F8F3EA]">
                  Manual Bank Transfer + Receipt Verification
                </p>
                <p className="mt-1 leading-relaxed">
                  After creating your order, you&apos;ll see the exact amount,
                  restaurant-approved transfer destination, and mandatory receipt
                  upload screen. Orders are held until payment is verified.
                </p>
              </div>
              {paymentOptions.map((option) => {
                const Icon = getPaymentIcon(option.id);
                return (
                  <div
                    key={option.id}
                    aria-disabled="true"
                    className="flex items-start justify-between gap-3 rounded-2xl border border-dashed border-[#171717]/15 bg-[#F8F3EA]/45 p-3.5 opacity-80 dark:border-[#F8F3EA]/15 dark:bg-[#171717]/60"
                  >
                    <div className="flex items-start gap-3">
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#756b60]" />
                      <div>
                        <p className="text-sm font-semibold text-[#171717] dark:text-[#F8F3EA]">
                          {option.label}
                        </p>
                        <p className="mt-0.5 text-xs text-[#655c52] dark:text-[#9e9589]">
                          {option.description}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-[#C6A267]/35 bg-[#C6A267]/12 px-2.5 py-0.5 text-[10px] font-semibold text-[#C6A267]">
                      {option.statusLabel}
                    </span>
                  </div>
                );
              })}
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
                      {formatUSD(
                        calculateLineTotalCents(item.priceCents, item.quantity)
                      )}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            <div className="space-y-2.5 border-t border-[#171717]/10 pt-4 text-sm dark:border-[#F8F3EA]/10">
              <div className="flex items-center justify-between">
                <span className="text-[#655c52] dark:text-[#a89f93]">
                  Subtotal
                </span>
                <span className="text-base font-bold tabular-nums text-[#171717] dark:text-[#F8F3EA]">
                  {subtotalLabel}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#756b60] dark:text-[#9e9589]">
                  Taxes, tips &amp; delivery charges
                </span>
                <span className="font-medium text-[#C6A267]">
                  TBD (not calculated)
                </span>
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-[#E97824] px-6 text-sm font-semibold text-white shadow-lg shadow-[#E97824]/25 transition-all hover:bg-[#d46515] active:scale-[0.98]"
            >
              <span>Create Order &amp; Continue to Payment</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <p className="text-center text-[11px] leading-relaxed text-[#756b60] dark:text-[#9e9589]">
              Demo mode only. No real order is sent and no payment is charged.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
