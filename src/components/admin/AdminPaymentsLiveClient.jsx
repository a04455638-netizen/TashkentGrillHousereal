"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ShieldCheck,
  Search,
  RefreshCw,
  ZoomIn,
  ZoomOut,
  X,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RotateCcw,
  FileImage,
  History,
  Loader2,
} from "lucide-react";
import { formatUSD } from "@/lib/format";
import { formatChicagoDateTime } from "@/lib/admin/timezone";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { useToast } from "@/components/ToastProvider";

const STATUS_TABS = [
  { id: "PENDING_REVIEW", label: "Pending Review" },
  { id: "APPROVED", label: "Approved" },
  { id: "REJECTED", label: "Rejected" },
  { id: "RECHECK_REQUIRED", label: "Recheck Required" },
  { id: "ALL", label: "All Payments" },
];

const REJECT_REASONS = [
  "Amount does not match order total",
  "Receipt image is unreadable or incomplete",
  "Transfer not found in bank account",
  "Duplicate or previously used receipt",
  "Wrong recipient account",
];

function badgeClass(status) {
  switch (status) {
    case "APPROVED":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30";
    case "PENDING_REVIEW":
      return "bg-[#E97824]/15 text-[#c95e12] dark:text-[#f29b59] border-[#E97824]/35";
    case "REJECTED":
      return "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30";
    case "RECHECK_REQUIRED":
      return "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35";
    default:
      return "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border-zinc-500/25";
  }
}

export function AdminPaymentsLiveClient({ role }) {
  const { showToast } = useToast();
  const [payments, setPayments] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("PENDING_REVIEW");
  const [query, setQuery] = useState("");
  const [viewerUrl, setViewerUrl] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [confirmState, setConfirmState] = useState({}); // { [paymentId]: boolean }
  const [rejectModal, setRejectModal] = useState(null); // { payment, action: 'reject'|'recheck' }
  const [rejectReason, setRejectReason] = useState(REJECT_REASONS[0]);
  const [submittingId, setSubmittingId] = useState(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/payments", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast(data.error || "Failed to load payments.", "error");
        return;
      }
      setPayments(data.payments || []);
      setAuditLogs(data.auditLogs || []);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadPayments();
    let supabase = null;
    let channel = null;
    try {
      supabase = createBrowserSupabaseClient();
      if (!supabase) return;
      channel = supabase
        .channel(`admin-payments-rt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, () => {
          loadPayments();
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
  }, [loadPayments]);

  // Duplicate SHA-256 hash detection across all loaded receipts
  const hashCounts = useMemo(() => {
    const counts = {};
    for (const p of payments) {
      for (const r of p.payment_receipts || []) {
        if (r.sha256_hash) counts[r.sha256_hash] = (counts[r.sha256_hash] || 0) + 1;
      }
    }
    return counts;
  }, [payments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return payments.filter((p) => {
      if (tab !== "ALL" && p.status !== tab) return false;
      if (q) {
        const hay = `${p.orders?.order_number || ""} ${p.orders?.contact_name || ""} ${p.id} ${p.latest_submission_id || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payments, tab, query]);

  async function submitReview({ payment, action, reason = "" }) {
    if (!payment.latest_submission_id) {
      showToast("No valid receipt submission ID found for this payment.", "error");
      return;
    }
    if (action === "approve" && !confirmState[payment.id]) {
      showToast("Please confirm bank receipt before approving.", "error");
      return;
    }
    setSubmittingId(payment.id);
    try {
      const res = await fetch("/api/admin/payments/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: payment.order_id,
          submissionId: payment.latest_submission_id,
          action,
          reason,
          confirmedFundsReceived: action === "approve",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast(data.error || "Payment review action failed.", "error");
        return;
      }
      showToast(
        action === "approve"
          ? "Payment approved & order sent to kitchen once."
          : action === "reject"
          ? "Payment rejected. Customer may re-upload receipt."
          : "Marked for recheck. Customer notified."
      );
      setRejectModal(null);
      setConfirmState((s) => ({ ...s, [payment.id]: false }));
      await loadPayments();
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
            Private Signed Receipts · Realtime Sync · {role}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">
            Payment Verification
          </h1>
          <p className="mt-1 text-xs text-[#756b60] dark:text-[#a89f93]">
            Always verify actual funds in the restaurant bank account before approving.
          </p>
        </div>

        <button
          type="button"
          onClick={loadPayments}
          className="inline-flex items-center gap-2 rounded-2xl border border-[#171717]/12 bg-white px-4 py-2.5 text-xs font-bold hover:border-[#E97824] dark:border-[#F8F3EA]/12 dark:bg-[#201f1e]"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {/* Tabs + Search */}
      <div className="space-y-3 rounded-3xl border border-[#171717]/10 bg-white p-4 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((t) => {
            const count =
              t.id === "ALL" ? payments.length : payments.filter((p) => p.status === t.id).length;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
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
            placeholder="Search by Order ID, customer name, or submission ID..."
            className="w-full rounded-2xl border border-[#171717]/12 bg-[#F8F3EA]/60 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/12 dark:bg-[#171717]"
          />
        </div>
      </div>

      {/* Queue */}
      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {[1, 2].map((k) => (
            <div key={k} className="h-64 animate-pulse rounded-3xl bg-white/60 dark:bg-[#201f1e]/60" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#171717]/20 bg-white/60 p-12 text-center dark:border-[#F8F3EA]/20 dark:bg-[#201f1e]/60">
          <ShieldCheck className="mx-auto h-10 w-10 text-[#C6A267]" />
          <p className="mt-3 font-serif text-xl font-semibold">No payments in this queue</p>
          <p className="mt-1 text-xs text-[#756b60]">
            Real bank transfer receipt submissions from customers will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {filtered.map((payment) => {
            const receipts = [...(payment.payment_receipts || [])].sort(
              (a, b) => new Date(b.created_at) - new Date(a.created_at)
            );
            const latestReceipt = receipts[0];
            const isDuplicate = latestReceipt?.sha256_hash && hashCounts[latestReceipt.sha256_hash] > 1;
            const canReview = ["PENDING_REVIEW", "RECHECK_REQUIRED"].includes(payment.status);
            const orderCancelled = payment.orders?.status === "cancelled";

            return (
              <div
                key={payment.id}
                className="flex flex-col overflow-hidden rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-mono text-base font-bold">
                        {payment.orders?.order_number || payment.order_id?.slice(0, 8)}
                      </p>
                      {payment.is_test && (
                        <span className="rounded-full border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                          🧪 TEST
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#756b60] dark:text-[#a89f93]">
                      {payment.orders?.contact_name || "Customer"} · {formatChicagoDateTime(payment.updated_at)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-[#E97824]">{formatUSD(payment.amount_cents)}</p>
                    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${badgeClass(payment.status)}`}>
                      {payment.status}
                    </span>
                  </div>
                </div>

                {isDuplicate && (
                  <div className="mt-3 flex items-center gap-2 rounded-2xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-400">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Warning: Identical receipt file hash detected on another submission!
                  </div>
                )}

                {orderCancelled && (
                  <div className="mt-3 rounded-2xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-400">
                    Order is cancelled — approval blocked.
                  </div>
                )}

                {/* Receipt Preview */}
                <div className="mt-4 overflow-hidden rounded-2xl border border-[#171717]/10 bg-[#F8F3EA] dark:border-[#F8F3EA]/10 dark:bg-[#171717]">
                  {latestReceipt?.signedUrl ? (
                    <button
                      type="button"
                      onClick={() => {
                        setViewerUrl(latestReceipt.signedUrl);
                        setZoom(1);
                      }}
                      className="group relative block aspect-[4/3] w-full overflow-hidden"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={latestReceipt.signedUrl}
                        alt="Private payment receipt"
                        className="h-full w-full object-contain transition group-hover:scale-[1.02]"
                      />
                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/75 px-3 py-1 text-[11px] font-semibold text-white">
                        <ZoomIn className="h-3.5 w-3.5" /> Zoom Receipt
                      </span>
                    </button>
                  ) : (
                    <div className="flex h-36 flex-col items-center justify-center text-xs text-[#756b60]">
                      <FileImage className="h-6 w-6 text-[#C6A267]" />
                      <span className="mt-1">No private receipt image uploaded yet</span>
                    </div>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-[#655c52] dark:text-[#a89f93]">
                  <p className="truncate">
                    <strong>Submission:</strong> {payment.latest_submission_id || "—"}
                  </p>
                  <p>
                    <strong>Attempts:</strong> {payment.payment_attempts?.length || receipts.length}
                  </p>
                  {payment.reviewed_by && (
                    <p className="col-span-2 truncate">
                      <strong>Reviewed by:</strong> {payment.reviewed_by} ({formatChicagoDateTime(payment.reviewed_at)})
                    </p>
                  )}
                  {payment.rejection_reason && (
                    <p className="col-span-2 text-red-600 dark:text-red-400">
                      <strong>Reason:</strong> {payment.rejection_reason}
                    </p>
                  )}
                </div>

                {canReview && !orderCancelled && latestReceipt && (
                  <div className="mt-4 space-y-3 border-t border-[#171717]/10 pt-4 dark:border-[#F8F3EA]/10">
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-[#F8F3EA]/70 p-3 text-xs font-medium dark:bg-[#171717]">
                      <input
                        type="checkbox"
                        checked={Boolean(confirmState[payment.id])}
                        onChange={(e) =>
                          setConfirmState((prev) => ({ ...prev, [payment.id]: e.target.checked }))
                        }
                        className="mt-0.5 h-4 w-4 accent-[#E97824]"
                      />
                      <span>
                        {payment.is_test
                          ? "I confirm this is a SIMULATED TEST approval (no real funds received; order will NOT enter the real kitchen)."
                          : "I confirm that the payment has been received in the restaurant's bank account."}
                      </span>
                    </label>

                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        disabled={!confirmState[payment.id] || submittingId === payment.id}
                        onClick={() => submitReview({ payment, action: "approve" })}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
                      >
                        {submittingId === payment.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={submittingId === payment.id}
                        onClick={() => {
                          setRejectModal({ payment, action: "reject" });
                          setRejectReason(REJECT_REASONS[0]);
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-40"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                      <button
                        type="button"
                        disabled={submittingId === payment.id}
                        onClick={() => {
                          setRejectModal({ payment, action: "recheck" });
                          setRejectReason("Payment has not appeared yet. Please check your bank transaction status.");
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-40"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Recheck
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Immutable Audit History */}
      <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#C6A267]" />
          <h2 className="font-serif text-xl font-semibold">Audit History</h2>
        </div>
        {auditLogs.length === 0 ? (
          <p className="mt-3 text-xs text-[#756b60]">No payment audit actions logged yet.</p>
        ) : (
          <div className="mt-3 max-h-64 overflow-y-auto divide-y divide-[#171717]/8 text-xs dark:divide-[#F8F3EA]/8">
            {auditLogs.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <span className="font-bold uppercase text-[#E97824]">{log.action}</span>{" "}
                  <span className="text-[#655c52] dark:text-[#a89f93]">
                    {log.actor_id || log.actor || "system"} · {log.actor_type}
                  </span>
                </div>
                <span className="text-[11px] text-[#756b60]">{formatChicagoDateTime(log.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Fullscreen Zoomable Receipt Viewer */}
      <AnimatePresence>
        {viewerUrl && (
          <div className="fixed inset-0 z-50 flex flex-col bg-black/95">
            <div className="flex items-center justify-between p-4 text-white">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.75, z - 0.25))}
                  className="rounded-full bg-white/15 p-2 hover:bg-white/25"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="h-5 w-5" />
                </button>
                <span className="w-12 text-center text-xs font-bold">{Math.round(zoom * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
                  className="rounded-full bg-white/15 p-2 hover:bg-white/25"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="h-5 w-5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setViewerUrl(null)}
                className="rounded-full bg-white/15 p-2 hover:bg-white/25"
                aria-label="Close receipt viewer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={viewerUrl}
                alt="Zoomed payment receipt"
                style={{ transform: `scale(${zoom})`, transformOrigin: "center" }}
                className="max-h-full max-w-full object-contain transition-transform"
              />
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Reject / Recheck Modal */}
      <AnimatePresence>
        {rejectModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setRejectModal(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-[#201f1e]"
            >
              <h3 className="font-serif text-xl font-semibold">
                {rejectModal.action === "reject" ? "Reject Payment" : "Request Recheck"}
              </h3>
              <p className="mt-1 text-xs text-[#756b60]">
                The customer will see this reason immediately and can re-upload proof without creating a duplicate order.
              </p>
              {rejectModal.action === "reject" && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {REJECT_REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRejectReason(r)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                        rejectReason === r
                          ? "bg-[#171717] text-white dark:bg-[#E97824]"
                          : "bg-[#F8F3EA] text-[#4e473f] dark:bg-[#171717] dark:text-[#d4cbc0]"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              )}
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="mt-3 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 p-3 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
              />
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setRejectModal(null)}
                  className="flex-1 rounded-xl border border-[#171717]/15 py-2.5 text-xs font-semibold dark:border-[#F8F3EA]/15"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submittingId === rejectModal.payment.id}
                  onClick={() =>
                    submitReview({
                      payment: rejectModal.payment,
                      action: rejectModal.action,
                      reason: rejectReason,
                    })
                  }
                  className={`flex-1 rounded-xl py-2.5 text-xs font-bold text-white ${
                    rejectModal.action === "reject" ? "bg-red-600" : "bg-amber-500"
                  }`}
                >
                  Confirm
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
