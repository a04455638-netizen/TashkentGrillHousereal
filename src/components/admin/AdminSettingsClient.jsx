"use client";

import { useState } from "react";
import { Save, ShieldAlert, Lock, Store, Loader2 } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

export function AdminSettingsClient({ role, initialSettings, initialPaymentSettings }) {
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);

  const [orderingStatus, setOrderingStatus] = useState({
    isOpen: initialSettings?.ordering_status?.isOpen !== undefined ? Boolean(initialSettings.ordering_status.isOpen) : true,
    paused: Boolean(initialSettings?.ordering_status?.paused),
  });

  const [fulfillment, setFulfillment] = useState({
    pickupEnabled:
      initialSettings?.fulfillment?.pickupEnabled !== undefined
        ? Boolean(initialSettings.fulfillment.pickupEnabled)
        : initialSettings?.fulfillment?.pickup?.enabled !== undefined
        ? Boolean(initialSettings.fulfillment.pickup.enabled)
        : true,
    minOrderUsd: initialSettings?.fulfillment?.minOrderUsd ?? "",
    taxRatePercent: initialSettings?.fulfillment?.taxRatePercent ?? "",
  });

  const [hours, setHours] = useState(
    initialSettings?.working_hours?.text || ""
  );

  const [payment, setPayment] = useState({
    is_configured: Boolean(initialPaymentSettings?.is_configured),
    method_label: initialPaymentSettings?.method_label || "",
    recipient_name: initialPaymentSettings?.recipient_name || "",
    destination_details: initialPaymentSettings?.destination_details || "",
    instructions: initialPaymentSettings?.instructions || "",
    test_mode_enabled: Boolean(initialPaymentSettings?.test_mode_enabled),
    test_mode_tester_telegram_ids: initialPaymentSettings?.test_mode_tester_telegram_ids || "",
    test_mode_tester_emails: initialPaymentSettings?.test_mode_tester_emails || "",
  });

  async function saveRestaurantSetting(key, value, msg, isPublic = true) {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: "restaurant", key, value, is_public: isPublic }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast(data.error || "Failed to save setting.", "error");
        return;
      }
      showToast(msg);
    } finally {
      setSaving(false);
    }
  }

  async function savePaymentSettings(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: "payment", ...payment }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast(data.error || "Failed to save payment settings.", "error");
        return;
      }
      showToast("Payment destination settings saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
          USD · America/Chicago Timezone
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">Restaurant Settings</h1>
      </div>

      {/* Open / Pause Ordering */}
      <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
        <div className="flex items-center gap-2">
          <Store className="h-4 w-4 text-[#E97824]" />
          <h2 className="font-serif text-xl font-semibold">Ordering Availability</h2>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#171717]/12 p-4 dark:border-[#F8F3EA]/12">
            <div>
              <p className="text-sm font-semibold">Restaurant Open</p>
              <p className="text-xs text-[#756b60]">Display restaurant as open on website</p>
            </div>
            <input
              type="checkbox"
              checked={orderingStatus.isOpen}
              onChange={(e) => setOrderingStatus({ ...orderingStatus, isOpen: e.target.checked })}
              className="h-5 w-5 accent-[#E97824]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#171717]/12 p-4 dark:border-[#F8F3EA]/12">
            <div>
              <p className="text-sm font-semibold">Temporarily Pause New Orders</p>
              <p className="text-xs text-[#756b60]">Prevent new orders during rush hours</p>
            </div>
            <input
              type="checkbox"
              checked={orderingStatus.paused}
              onChange={(e) => setOrderingStatus({ ...orderingStatus, paused: e.target.checked })}
              className="h-5 w-5 accent-[#E97824]"
            />
          </label>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => saveRestaurantSetting("ordering_status", orderingStatus, "Ordering status updated.")}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#E97824] px-5 py-2.5 text-xs font-bold text-white"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          Save Availability
        </button>
      </section>

      {/* Pickup, Fees & Tax (Never invent values!) */}
      <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
        <h2 className="font-serif text-xl font-semibold">Pickup, Minimum Order &amp; Tax</h2>
        <p className="mt-1 text-xs text-[#756b60]">
          Pickup only — no delivery service is offered. Leave fields blank until officially confirmed.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="flex items-center gap-2.5 rounded-xl border border-[#171717]/12 p-3 text-sm font-medium dark:border-[#F8F3EA]/12">
            <input
              type="checkbox"
              checked={fulfillment.pickupEnabled}
              onChange={(e) => setFulfillment({ ...fulfillment, pickupEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#E97824]"
            />
            Pickup Enabled
          </label>
          <div>
            <label className="text-xs font-semibold">Minimum Order (USD)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="Unconfigured"
              value={fulfillment.minOrderUsd}
              onChange={(e) => setFulfillment({ ...fulfillment, minOrderUsd: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold">Sales Tax (%)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="Unconfigured"
              value={fulfillment.taxRatePercent}
              onChange={(e) => setFulfillment({ ...fulfillment, taxRatePercent: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => saveRestaurantSetting("fulfillment", fulfillment, "Pickup settings saved.")}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#171717] px-5 py-2.5 text-xs font-bold text-[#F8F3EA] hover:bg-[#E97824] dark:bg-[#E97824]"
        >
          <Save className="h-3.5 w-3.5" /> Save Pickup Settings
        </button>
      </section>

      {/* Hours & Timezone */}
      <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
        <h2 className="font-serif text-xl font-semibold">Working Hours & Region</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold">Confirmed Hours</label>
            <input
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              placeholder="Not confirmed yet"
              className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold">Currency / Timezone</label>
            <p className="mt-1 rounded-xl border border-[#171717]/10 bg-[#F8F3EA]/60 px-3.5 py-2 text-sm font-semibold dark:border-[#F8F3EA]/10 dark:bg-[#171717]">
              USD · America/Chicago
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() =>
            saveRestaurantSetting("working_hours", { text: hours, timezone: "America/Chicago" }, "Hours saved.")
          }
          className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#171717]/15 px-4 py-2 text-xs font-bold hover:border-[#E97824] dark:border-[#F8F3EA]/15"
        >
          <Save className="h-3.5 w-3.5" /> Save Hours
        </button>
      </section>

      {/* Owner-Only Manual Bank Transfer Payment Settings */}
      <section className="rounded-3xl border border-[#C6A267]/40 bg-white p-5 shadow-sm dark:bg-[#201f1e]">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-[#C6A267]" />
          <h2 className="font-serif text-xl font-semibold">Payment Settings (Owner Only)</h2>
        </div>

        {role !== "owner" ? (
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-amber-500/10 p-4 text-xs font-medium text-amber-800 dark:text-amber-300">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            Only the Restaurant Owner can view or edit manual bank transfer destination details.
          </div>
        ) : (
          <form onSubmit={savePaymentSettings} className="mt-4 space-y-3">
            <label className="flex items-center gap-2.5 text-sm font-semibold">
              <input
                type="checkbox"
                checked={payment.is_configured}
                onChange={(e) => setPayment({ ...payment, is_configured: e.target.checked })}
                className="h-4 w-4 accent-[#E97824]"
              />
              Enable manual transfer payment method for customers
            </label>

            {/* Owner-Only Test Payment Mode Toggle */}
            <div className={`space-y-3 rounded-2xl border p-4 ${
              payment.test_mode_enabled
                ? "border-amber-500/60 bg-amber-500/10"
                : "border-[#171717]/12 bg-[#F8F3EA]/50 dark:border-[#F8F3EA]/12 dark:bg-[#171717]/60"
            }`}>
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#171717] dark:text-[#F8F3EA]">
                    🧪 Test Payment Mode (No Real Payments)
                  </p>
                  <p className="text-xs text-[#655c52] dark:text-[#a89f93]">
                    Let authorized testers simulate pickup orders with clearly marked test receipts. Test orders never reach the real kitchen and are excluded from real revenue &amp; analytics.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={payment.test_mode_enabled}
                  onChange={(e) => setPayment({ ...payment, test_mode_enabled: e.target.checked })}
                  className="h-5 w-5 shrink-0 accent-[#E97824]"
                />
              </label>

              {payment.test_mode_enabled && (
                <div className="grid gap-3 border-t border-amber-500/30 pt-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold">
                      Authorized Tester Telegram User IDs
                    </label>
                    <input
                      value={payment.test_mode_tester_telegram_ids}
                      onChange={(e) =>
                        setPayment({ ...payment, test_mode_tester_telegram_ids: e.target.value })
                      }
                      placeholder="Comma-separated numeric IDs (admin IDs always allowed)"
                      className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-white px-3.5 py-2 text-xs dark:border-[#F8F3EA]/15 dark:bg-[#201f1e]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">
                      Authorized Tester Emails (optional)
                    </label>
                    <input
                      value={payment.test_mode_tester_emails}
                      onChange={(e) =>
                        setPayment({ ...payment, test_mode_tester_emails: e.target.value })
                      }
                      placeholder="owner@example.com, tester@example.com"
                      className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-white px-3.5 py-2 text-xs dark:border-[#F8F3EA]/15 dark:bg-[#201f1e]"
                    />
                  </div>
                </div>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold">Payment Method Name</label>
                <input
                  value={payment.method_label}
                  onChange={(e) => setPayment({ ...payment, method_label: e.target.value })}
                  placeholder="e.g., Zelle / Bank Transfer"
                  className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Recipient Name</label>
                <input
                  value={payment.recipient_name}
                  onChange={(e) => setPayment({ ...payment, recipient_name: e.target.value })}
                  placeholder="Official account holder name"
                  className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Transfer Destination (Zelle / Bank Account)</label>
                <input
                  value={payment.destination_details}
                  onChange={(e) => setPayment({ ...payment, destination_details: e.target.value })}
                  placeholder="Enter restaurant-approved receiving account details"
                  className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Customer Instructions</label>
                <textarea
                  rows={2}
                  value={payment.instructions}
                  onChange={(e) => setPayment({ ...payment, instructions: e.target.value })}
                  placeholder="Include your Order ID in the memo and upload your receipt screenshot."
                  className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#E97824] px-5 py-2.5 text-xs font-bold text-white"
            >
              <Save className="h-3.5 w-3.5" /> Save Payment Settings
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
