"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Search,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ShieldCheck,
  Settings2,
  History,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  Save,
} from "lucide-react";
import { useOrdersStore } from "@/stores/ordersStore";
import { useHasHydrated } from "@/hooks/useHasHydrated";
import { useToast } from "@/components/ToastProvider";
import { formatUSD } from "@/lib/format";
import {
  PAYMENT_STATUSES,
  PAYMENT_STATUS_META,
  REJECTION_REASONS,
  formatBytes,
} from "@/lib/payments";

const TABS = [
  { id: "PENDING_REVIEW", label: "Pending" },
  { id: "APPROVED", label: "Approved" },
  { id: "REJECTED", label: "Rejected" },
  { id: "RECHECK_REQUIRED", label: "Recheck" },
  { id: "ALL", label: "All" },
];

export function AdminPaymentsClient() {
  const hydrated = useHasHydrated();
  const orders = useOrdersStore((state) => state.orders);
  const paymentSettings = useOrdersStore((state) => state.paymentSettings);
  const globalAuditLogs = useOrdersStore((state) => state.globalAuditLogs);
  const receiptPreviews = useOrdersStore((state) => state.receiptPreviews);
  const reviewDemoPayment = useOrdersStore((state) => state.reviewDemoPayment);
  const updatePaymentSettings = useOrdersStore(
    (state) => state.updatePaymentSettings
  );
  const { showToast } = useToast();

  const [tab, setTab] = useState("PENDING_REVIEW");
  const [search, setSearch] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [fundsConfirmed, setFundsConfirmed] = useState(false);
  const [rejectReason, setRejectReason] = useState(REJECTION_REASONS[0].label);

  // Payment Destination Settings form state
  const [methodLabel, setMethodLabel] = useState(paymentSettings.methodLabel);
  const [recipientName, setRecipientName] = useState(
    paymentSettings.recipientName
  );
  const [destinationDetails, setDestinationDetails] = useState(
    paymentSettings.destinationDetails
  );
  const [instructions, setInstructions] = useState(paymentSettings.instructions);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      const statusMatches = tab === "ALL" || order.paymentStatus === tab;
      if (!statusMatches) return false;
      if (!q) return true;
      return (
        order.id.toLowerCase().includes(q) ||
        (order.paymentId || "").toLowerCase().includes(q) ||
        (order.contact?.fullName || "").toLowerCase().includes(q)
      );
    });
  }, [orders, tab, search]);

  const activeOrder =
    orders.find((o) => o.id === selectedOrderId) || filteredOrders[0] || null;
  const activePreview =
    activeOrder?.latestSubmissionId &&
    receiptPreviews[activeOrder.latestSubmissionId]
      ? receiptPreviews[activeOrder.latestSubmissionId]
      : null;

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-10 w-64 animate-pulse rounded-xl bg-[#171717]/10 dark:bg-[#F8F3EA]/10" />
      </div>
    );
  }

  const counts = {
    PENDING_REVIEW: orders.filter(
      (o) => o.paymentStatus === PAYMENT_STATUSES.PENDING_REVIEW
    ).length,
    APPROVED: orders.filter((o) => o.paymentStatus === PAYMENT_STATUSES.APPROVED)
      .length,
    REJECTED: orders.filter((o) => o.paymentStatus === PAYMENT_STATUSES.REJECTED)
      .length,
    RECHECK_REQUIRED: orders.filter(
      (o) => o.paymentStatus === PAYMENT_STATUSES.RECHECK_REQUIRED
    ).length,
    ALL: orders.length,
  };

  const handleAction = (orderId, action) => {
    const res = reviewDemoPayment(orderId, {
      action,
      submissionId: activeOrder?.latestSubmissionId,
      reason: action === "reject" ? rejectReason : "",
      reviewer: "Admin Panel (Demo)",
      actorType: "admin_web",
      confirmedFundsReceived: action === "approve" ? fundsConfirmed : false,
    });
    if (!res.ok) {
      showToast(res.error, "error");
      return;
    }
    setFundsConfirmed(false);
    showToast(`Payment updated: ${res.nextPaymentStatus}`);
  };

  const handleSaveSettings = (event) => {
    event.preventDefault();
    updatePaymentSettings({
      methodLabel: methodLabel.trim(),
      recipientName: recipientName.trim(),
      destinationDetails: destinationDetails.trim(),
      instructions: instructions.trim(),
    });
    showToast("Demo payment destination settings saved locally.");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Admin Demo Warning */}
      <div
        role="alert"
        className="flex items-start gap-3 rounded-3xl border border-[#E97824]/45 bg-[#E97824]/10 p-4 text-xs text-[#4e473f] dark:text-[#dfd6cb]"
      >
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#E97824]" />
        <div>
          <p className="text-sm font-bold text-[#171717] dark:text-[#F8F3EA]">
            Payment Management Admin Panel — Demo Mode
          </p>
          <p className="mt-0.5 leading-relaxed">
            In Phase 5, this route will be strictly gated by Supabase Auth +{" "}
            <code className="font-mono">admin_users</code> RLS and serve private
            signed URLs from bucket{" "}
            <code className="font-mono">payment-receipts</code>. Never enter real
            banking credentials in demo mode.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
            Admin · Private Verification
          </p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
            Payment Management
          </h1>
        </div>
        <Link
          href="/orders"
          className="inline-flex h-10 items-center rounded-full border border-[#171717]/15 px-4 text-xs font-semibold text-[#171717] hover:border-[#E97824] hover:text-[#E97824] dark:border-[#F8F3EA]/15 dark:text-[#F8F3EA]"
        >
          Customer Orders View
        </Link>
      </div>

      {/* Tabs & Search */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setSelectedOrderId(null);
                  setZoom(1);
                }}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#171717] text-[#F8F3EA] dark:bg-[#E97824] dark:text-white"
                    : "border border-[#171717]/12 bg-white text-[#4e473f] dark:border-[#F8F3EA]/12 dark:bg-[#201f1e] dark:text-[#d4cbc0]"
                }`}
              >
                {t.label} ({counts[t.id] || 0})
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#756b60]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Order ID..."
            aria-label="Search payments by Order ID"
            className="h-10 w-full rounded-full border border-[#171717]/12 bg-white pl-10 pr-4 text-xs text-[#171717] focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#201f1e] dark:text-[#F8F3EA]"
          />
        </div>
      </div>

      {/* Main Split View: Payment Queue + Receipt Viewer */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Queue */}
        <div className="space-y-3 lg:col-span-5">
          {filteredOrders.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#171717]/15 bg-white/70 p-10 text-center text-sm text-[#756b60] dark:border-[#F8F3EA]/15 dark:bg-[#201f1e]/60">
              No payments match this filter.
            </div>
          ) : (
            filteredOrders.map((order) => {
              const isSelected = activeOrder?.id === order.id;
              const pMeta = PAYMENT_STATUS_META[order.paymentStatus];
              const latestAttempt = order.paymentAttempts?.[0];
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => {
                    setSelectedOrderId(order.id);
                    setZoom(1);
                    setFundsConfirmed(false);
                  }}
                  className={`w-full rounded-2xl border p-4 text-left transition-all ${
                    isSelected
                      ? "border-[#E97824] bg-white shadow-md dark:bg-[#201f1e]"
                      : "border-[#171717]/10 bg-white/75 hover:border-[#C6A267]/50 dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]/75"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-[#171717] dark:text-[#F8F3EA]">
                      {order.id}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#C6A267]">
                      {pMeta?.label || order.paymentStatus}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#655c52] dark:text-[#a89f93]">
                    {order.contact?.fullName} ·{" "}
                    <strong className="text-[#E97824]">
                      {formatUSD(order.subtotalCents)}
                    </strong>
                  </p>
                  {latestAttempt?.duplicateFlagged && (
                    <p className="mt-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                      Duplicate receipt hash flagged
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Receipt Inspector with Zoom & Review Actions */}
        <div className="lg:col-span-7">
          {!activeOrder ? (
            <div className="flex h-full min-h-[260px] items-center justify-center rounded-3xl border border-dashed border-[#171717]/15 bg-white/60 p-8 text-sm text-[#756b60] dark:border-[#F8F3EA]/15 dark:bg-[#201f1e]/60">
              Select a payment submission to inspect its receipt.
            </div>
          ) : (
            <div className="space-y-5 rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#171717]/8 pb-4 dark:border-[#F8F3EA]/8">
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
                    {activeOrder.id} · {formatUSD(activeOrder.subtotalCents)}
                  </h2>
                  <p className="text-xs text-[#655c52] dark:text-[#a89f93]">
                    {activeOrder.paymentId} · {activeOrder.contact?.fullName} ·{" "}
                    {activeOrder.contact?.phone}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 rounded-full border border-[#171717]/12 p-1 dark:border-[#F8F3EA]/12">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
                    aria-label="Zoom out receipt"
                    className="rounded-full p-1.5 hover:bg-[#171717]/8 dark:hover:bg-white/10"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <span className="px-2 text-[11px] font-bold tabular-nums">
                    {zoom}×
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.5).toFixed(1))))}
                    aria-label="Zoom in receipt"
                    className="rounded-full p-1.5 hover:bg-[#171717]/8 dark:hover:bg-white/10"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    aria-label="Reset zoom"
                    className="rounded-full p-1.5 hover:bg-[#171717]/8 dark:hover:bg-white/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Receipt Image Viewer */}
              <div className="max-h-80 overflow-auto rounded-2xl border border-[#171717]/10 bg-[#171717] p-2">
                {activePreview ? (
                  <div
                    className="origin-top-left transition-transform duration-200"
                    style={{
                      transform: `scale(${zoom})`,
                      width: `${100 / zoom}%`,
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activePreview}
                      alt={`Receipt for ${activeOrder.id}`}
                      className="w-full rounded-lg object-contain"
                    />
                  </div>
                ) : (
                  <div className="flex h-48 flex-col items-center justify-center gap-2 text-center text-xs text-[#9e9589]">
                    <Clock className="h-6 w-6 text-[#C6A267]" />
                    <p>
                      {activeOrder.latestSubmissionId
                        ? "Session preview cleared on refresh (metadata preserved below)."
                        : "No receipt uploaded yet."}
                    </p>
                  </div>
                )}
              </div>

              {/* Attempts Metadata */}
              {activeOrder.paymentAttempts?.length > 0 && (
                <div className="space-y-1.5 rounded-2xl bg-[#F8F3EA]/70 p-3.5 text-xs dark:bg-[#171717]">
                  <p className="font-semibold text-[#C6A267]">
                    Latest Attempt: {activeOrder.paymentAttempts[0].submissionId}
                  </p>
                  <p className="text-[#4e473f] dark:text-[#d4cbc0]">
                    File: {activeOrder.paymentAttempts[0].fileName} (
                    {formatBytes(activeOrder.paymentAttempts[0].fileSizeBytes)}) ·{" "}
                    {activeOrder.paymentAttempts[0].mimeType}
                  </p>
                  <p className="truncate font-mono text-[10px] text-[#756b60]">
                    SHA-256: {activeOrder.paymentAttempts[0].sha256Hash || "n/a"}
                  </p>
                </div>
              )}

              {/* Actions */}
              {activeOrder.paymentStatus !== PAYMENT_STATUSES.APPROVED &&
                activeOrder.paymentStatus !== PAYMENT_STATUSES.CANCELLED && (
                  <div className="space-y-3 border-t border-[#171717]/8 pt-4 dark:border-[#F8F3EA]/8">
                    <label className="flex items-start gap-2 rounded-xl bg-[#F8F3EA] p-3 text-xs text-[#4e473f] dark:bg-[#171717] dark:text-[#d4cbc0]">
                      <input
                        type="checkbox"
                        checked={fundsConfirmed}
                        onChange={(e) => setFundsConfirmed(e.target.checked)}
                        className="mt-0.5 accent-[#E97824]"
                      />
                      <span>
                        I confirm that funds were actually received in the
                        restaurant bank account (required before approval).
                      </span>
                    </label>

                    <div className="grid gap-2 sm:grid-cols-3">
                      <button
                        type="button"
                        disabled={
                          !fundsConfirmed ||
                          activeOrder.paymentStatus !==
                            PAYMENT_STATUSES.PENDING_REVIEW
                        }
                        onClick={() => handleAction(activeOrder.id, "approve")}
                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </button>

                      <button
                        type="button"
                        disabled={
                          activeOrder.paymentStatus !==
                          PAYMENT_STATUSES.PENDING_REVIEW
                        }
                        onClick={() => handleAction(activeOrder.id, "recheck")}
                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-amber-600 px-4 text-xs font-semibold text-white hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <AlertCircle className="h-3.5 w-3.5" /> Recheck
                      </button>

                      <button
                        type="button"
                        disabled={
                          activeOrder.paymentStatus !==
                          PAYMENT_STATUSES.PENDING_REVIEW
                        }
                        onClick={() => handleAction(activeOrder.id, "reject")}
                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>

                    <select
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      aria-label="Select rejection reason"
                      className="h-10 w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/60 px-3 text-xs text-[#171717] dark:border-[#F8F3EA]/12 dark:bg-[#171717] dark:text-[#F8F3EA]"
                    >
                      {REJECTION_REASONS.map((r) => (
                        <option key={r.id} value={r.label}>
                          Rejection reason: {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

              {activeOrder.paymentStatus === PAYMENT_STATUSES.APPROVED && (
                <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/12 p-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>
                    Approved by {activeOrder.reviewedBy} · Kitchen sent:{" "}
                    {activeOrder.kitchenSent ? "Yes (once)" : "No"}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Payment Destination Settings & Audit History */}
      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSaveSettings}
          className="space-y-4 rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] sm:p-6"
        >
          <div className="flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-[#C6A267]" />
            <h2 className="font-serif text-2xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
              Payment Destination Settings
            </h2>
          </div>
          <p className="text-xs text-[#655c52] dark:text-[#a89f93]">
            Demo-only local preview for configuring manual transfer details
            (moves to Supabase <code className="font-mono">payment_settings</code>{" "}
            in Phase 5).
          </p>

          <div>
            <label className="mb-1 block text-xs font-semibold">
              Method Label
            </label>
            <input
              type="text"
              value={methodLabel}
              onChange={(e) => setMethodLabel(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 px-3 text-sm dark:border-[#F8F3EA]/12 dark:bg-[#171717]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Recipient Name
            </label>
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 px-3 text-sm dark:border-[#F8F3EA]/12 dark:bg-[#171717]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Payment Destination (Account / Zelle / Transfer Handle)
            </label>
            <input
              type="text"
              value={destinationDetails}
              onChange={(e) => setDestinationDetails(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 px-3 text-sm dark:border-[#F8F3EA]/12 dark:bg-[#171717]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Customer Transfer Instructions
            </label>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 p-3 text-sm dark:border-[#F8F3EA]/12 dark:bg-[#171717]"
            />
          </div>

          <button
            type="submit"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#E97824] px-5 text-xs font-semibold text-white hover:bg-[#d46515]"
          >
            <Save className="h-3.5 w-3.5" /> Save Demo Settings
          </button>
        </form>

        {/* Admin Activity Audit Log */}
        <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] sm:p-6">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[#C6A267]" />
            <h2 className="font-serif text-2xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
              Admin Activity History
            </h2>
          </div>

          {globalAuditLogs.length === 0 ? (
            <p className="mt-4 text-xs text-[#756b60]">
              No payment audit events recorded yet.
            </p>
          ) : (
            <ul className="mt-4 max-h-80 space-y-2.5 overflow-y-auto pr-1 text-xs">
              {globalAuditLogs.map((log) => (
                <li
                  key={log.id}
                  className="rounded-2xl bg-[#F8F3EA]/70 p-3 dark:bg-[#171717]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#E97824]">
                      {log.action}
                    </span>
                    <span className="text-[10px] text-[#756b60]">
                      {log.orderId || "settings"}
                    </span>
                  </div>
                  <p className="mt-1 text-[#4e473f] dark:text-[#d4cbc0]">
                    {log.note}
                  </p>
                  <p className="mt-1 text-[10px] text-[#8d8277]">
                    Actor: {log.actorType} ·{" "}
                    {new Date(log.createdAt).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
