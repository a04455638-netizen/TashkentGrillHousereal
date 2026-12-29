"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ImagePlus,
  LifeBuoy,
  RefreshCw,
  ShieldCheck,
  Upload,
  XCircle,
  Send,
  AlertCircle,
  MapPin,
} from "lucide-react";
import { useOrdersStore } from "@/stores/ordersStore";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { useHasHydrated } from "@/hooks/useHasHydrated";
import { useTelegram } from "@/components/TelegramProvider";
import { useToast } from "@/components/ToastProvider";
import { formatUSD } from "@/lib/format";
import {
  PAYMENT_STATUSES,
  PAYMENT_STATUS_META,
  REJECTION_REASONS,
  computeFileSha256Browser,
  formatBytes,
  validateReceiptFileClient,
} from "@/lib/payments";
import { RESTAURANT_INFO } from "@/data/restaurant";

const STATUS_BADGE_STYLES = {
  AWAITING_PAYMENT:
    "border-[#C6A267]/45 bg-[#C6A267]/12 text-[#C6A267]",
  PENDING_REVIEW:
    "border-[#E97824]/45 bg-[#E97824]/12 text-[#E97824]",
  APPROVED:
    "border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
  REJECTED:
    "border-red-500/45 bg-red-500/12 text-red-700 dark:text-red-400",
  RECHECK_REQUIRED:
    "border-amber-500/45 bg-amber-500/12 text-amber-700 dark:text-amber-300",
  CANCELLED:
    "border-[#171717]/20 bg-[#171717]/8 text-[#756b60] dark:border-[#F8F3EA]/20 dark:text-[#9e9589]",
};

export function PaymentClient({ orderId }) {
  const hydrated = useHasHydrated();
  const order = useOrdersStore((state) =>
    state.orders.find((entry) => entry.id === orderId) || null
  );
  const paymentSettings = useOrdersStore((state) => state.paymentSettings);
  const receiptPreviews = useOrdersStore((state) => state.receiptPreviews);
  const submitDemoReceipt = useOrdersStore((state) => state.submitDemoReceipt);
  const reviewDemoPayment = useOrdersStore((state) => state.reviewDemoPayment);
  const { haptic, initData } = useTelegram();
  const { showToast } = useToast();
  const [liveStatus, setLiveStatus] = useState(null);

  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [evidenceNote, setEvidenceNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);

  // Demo Admin Bot review preview state
  const [fundsConfirmed, setFundsConfirmed] = useState(false);
  const [rejectReason, setRejectReason] = useState(REJECTION_REASONS[0].label);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Realtime payment/order status sync + 15s fallback polling (when live order token exists)
  useEffect(() => {
    const accessToken = order?.orderAccessToken || "";
    if (!order?.id || (!accessToken && !initData)) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch("/api/orders/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderNumber: order.id,
            orderAccessToken: accessToken,
            telegramInitData: initData || "",
          }),
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled && json?.ok && json.order) {
          setLiveStatus(json.order);
        }
      } catch {
        // Silent retry next cycle
      }
    };

    poll();
    const timer = window.setInterval(poll, 15000);
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      ? supabase
          .channel(`payment-status-${order.id}`)
          .on("postgres_changes", { event: "UPDATE", schema: "public", table: "payments" }, () => poll())
          .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders" }, () => poll())
          .subscribe()
      : null;

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      if (supabase && channel) supabase.removeChannel(channel);
    };
  }, [order?.id, order?.orderAccessToken, initData]);

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-10 w-60 animate-pulse rounded-xl bg-[#171717]/10 dark:bg-[#F8F3EA]/10" />
        <div className="mt-6 h-72 animate-pulse rounded-3xl bg-[#171717]/8 dark:bg-[#F8F3EA]/8" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
          Payment Not Found
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
          Order {orderId} was not found locally
        </h1>
        <p className="mt-2 text-sm text-[#655c52] dark:text-[#a89f93]">
          In demo mode, orders and payment sessions are stored in your browser.
          Create a demo order from checkout to test manual payment verification.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/orders"
            className="inline-flex h-11 items-center rounded-full border border-[#171717]/15 px-5 text-sm font-semibold text-[#171717] dark:border-[#F8F3EA]/15 dark:text-[#F8F3EA]"
          >
            View Orders
          </Link>
          <Link
            href="/menu"
            className="inline-flex h-11 items-center rounded-full bg-[#E97824] px-5 text-sm font-semibold text-white hover:bg-[#d46515]"
          >
            Browse Menu
          </Link>
        </div>
      </div>
    );
  }

  const paymentStatus =
    liveStatus?.payment_status || order.paymentStatus || PAYMENT_STATUSES.AWAITING_PAYMENT;
  const meta =
    PAYMENT_STATUS_META[paymentStatus] || PAYMENT_STATUS_META.AWAITING_PAYMENT;
  const totalFormatted = formatUSD(order.subtotalCents) || "$0.00";
  const canUploadReceipt =
    paymentStatus === PAYMENT_STATUSES.AWAITING_PAYMENT ||
    paymentStatus === PAYMENT_STATUSES.REJECTED ||
    paymentStatus === PAYMENT_STATUSES.RECHECK_REQUIRED;

  const latestPreview =
    (order.latestSubmissionId && receiptPreviews[order.latestSubmissionId]) ||
    null;

  const handleCopyDetails = async () => {
    const text = [
      `Restaurant: ${RESTAURANT_INFO.name}`,
      `Order ID: ${order.id}`,
      `Exact Amount: ${totalFormatted} USD`,
      `Payment Method: ${paymentSettings.methodLabel}`,
      `Recipient: ${paymentSettings.recipientName}`,
      `Destination: ${paymentSettings.destinationDetails}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      haptic("success");
      showToast("Payment details copied");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast("Copy unavailable — please copy details manually", "info");
    }
  };

  const handleFileChosen = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const check = validateReceiptFileClient(file);
    if (!check.valid) {
      setFileError(check.error);
      setSelectedFile(null);
      if (previewUrl?.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      haptic("error");
      return;
    }

    setFileError(null);
    setSelectedFile(file);
    if (previewUrl?.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
    haptic("selection");
  };

  const handleSubmitPayment = async () => {
    if (!selectedFile || isSubmitting || !canUploadReceipt) return;
    setIsSubmitting(true);
    setFileError(null);

    try {
      // 1. Validate actual file signature & hash on the server endpoint
      const formData = new FormData();
      formData.append("orderId", order.id);
      formData.append("paymentId", order.paymentId || "");
      formData.append("customerName", order.contact?.fullName || "Guest");
      formData.append("amountCents", String(order.subtotalCents || 0));
      formData.append("receipt", selectedFile);

      const response = await fetch("/api/payments/receipt", {
        method: "POST",
        body: formData,
      });
      const result = await response.json();

      if (!response.ok || !result.ok) {
        setFileError(result.error || "Receipt validation failed on server.");
        haptic("error");
        setIsSubmitting(false);
        return;
      }

      // 2. Fallback browser hash if server didn't return one
      const hash =
        result.sha256Hash || (await computeFileSha256Browser(selectedFile));

      // 3. Create session preview copy so Admin Bot Preview can display it
      let sessionPreview = previewUrl;
      try {
        sessionPreview = URL.createObjectURL(selectedFile);
      } catch {
        // Fallback to existing preview
      }

      const submission = submitDemoReceipt(
        order.id,
        {
          fileName: selectedFile.name,
          mimeType: result.verifiedMimeType || selectedFile.type,
          fileSizeBytes: result.fileSizeBytes || selectedFile.size,
          sha256Hash: hash,
          note: evidenceNote.trim(),
        },
        sessionPreview
      );

      setSelectedFile(null);
      setPreviewUrl(null);
      setEvidenceNote("");
      haptic("success");

      if (submission.duplicateDetected) {
        showToast(
          "Submitted for review (duplicate receipt hash flagged for admin).",
          "info"
        );
      } else {
        showToast("Receipt submitted for manual verification (demo mode).");
      }
    } catch {
      setFileError("Network error validating receipt. Please try again.");
      haptic("error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSimulatedAdminAction = (action) => {
    const res = reviewDemoPayment(order.id, {
      action,
      submissionId: order.latestSubmissionId,
      reason: action === "reject" ? rejectReason : "",
      reviewer: "Payment Admin Bot (Demo)",
      actorType: "admin_telegram",
      confirmedFundsReceived: action === "approve" ? fundsConfirmed : false,
    });

    if (!res.ok) {
      haptic("error");
      showToast(res.error, "error");
      return;
    }

    haptic("success");
    if (action === "approve") {
      setFundsConfirmed(false);
      showToast("Payment approved! Order accepted & sent to kitchen once (demo).");
    } else if (action === "reject") {
      showToast("Payment rejected — customer can upload a new receipt.", "info");
    } else if (action === "recheck") {
      showToast("Recheck requested — customer notified without deleting order.", "info");
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <Link
        href="/orders"
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#655c52] transition-colors hover:text-[#E97824] dark:text-[#a89f93]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Orders</span>
      </Link>

      {/* Test Mode or Demo Mode Safety Notice */}
      {order.isTest ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 rounded-3xl border-2 border-amber-500/70 bg-amber-500/15 p-4 text-[#171717] dark:text-[#F8F3EA]"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="text-sm font-bold uppercase tracking-wide">
              🧪 TEST ORDER — Simulated Payment Mode
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#4e473f] dark:text-[#dfd6cb]">
              This is an isolated test order. No real money is involved, it is
              excluded from real revenue/analytics, and it will never be sent to
              the real kitchen. Status updates arrive live from the Admin Bot.
            </p>
          </div>
        </div>
      ) : (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 rounded-3xl border border-[#E97824]/45 bg-[#E97824]/10 p-4 text-[#171717] dark:bg-[#E97824]/14 dark:text-[#F8F3EA]"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#E97824]" />
          <div>
            <p className="text-sm font-bold">
              Manual Transfer Verification — Pickup Only
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#4e473f] dark:text-[#dfd6cb]">
              We never ask for card numbers, CVV, PIN, passwords, or OTPs. Upload
              a clear receipt image after completing your transfer.
            </p>
          </div>
        </div>
      )}

      {/* Header & Order Status */}
      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
            Manual Bank Transfer
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#171717] dark:text-[#F8F3EA] sm:text-4xl">
            Payment for {order.id}
          </h1>
          <p className="mt-1 text-xs text-[#655c52] dark:text-[#a89f93]">
            Payment ID: <span className="font-mono">{order.paymentId}</span> ·
            Currency: USD
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] ${
            STATUS_BADGE_STYLES[paymentStatus] || STATUS_BADGE_STYLES.AWAITING_PAYMENT
          }`}
        >
          {paymentStatus === PAYMENT_STATUSES.APPROVED ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : paymentStatus === PAYMENT_STATUSES.REJECTED ? (
            <XCircle className="h-3.5 w-3.5" />
          ) : paymentStatus === PAYMENT_STATUSES.RECHECK_REQUIRED ? (
            <AlertCircle className="h-3.5 w-3.5" />
          ) : (
            <Clock className="h-3.5 w-3.5" />
          )}
          {meta.label}
        </span>
      </div>

      {/* Customer Status Callout */}
      <motion.div
        key={paymentStatus}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className={`mt-6 rounded-3xl border p-5 ${
          STATUS_BADGE_STYLES[paymentStatus] || STATUS_BADGE_STYLES.AWAITING_PAYMENT
        }`}
      >
        <p className="text-sm font-semibold leading-relaxed">
          {meta.customerMessage}
        </p>
        {paymentStatus === PAYMENT_STATUSES.REJECTED && order.rejectionReason && (
          <p className="mt-2 text-xs font-medium opacity-90">
            Reason: {order.rejectionReason}
          </p>
        )}
        {paymentStatus === PAYMENT_STATUSES.APPROVED && (
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/orders"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#171717] px-5 text-xs font-semibold text-[#F8F3EA] hover:bg-[#E97824] dark:bg-[#F8F3EA] dark:text-[#171717]"
            >
              <span>Track Order Status</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
        {(paymentStatus === PAYMENT_STATUSES.RECHECK_REQUIRED ||
          paymentStatus === PAYMENT_STATUSES.REJECTED) && (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setSupportOpen((prev) => !prev)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-current/35 px-4 text-xs font-semibold transition-colors hover:bg-black/5 dark:hover:bg-white/10"
            >
              <LifeBuoy className="h-3.5 w-3.5" />
              <span>Contact Support</span>
            </button>
          </div>
        )}
      </motion.div>

      {/* Payment & Order Status Timeline */}
      <ol className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4" aria-label="Payment status timeline">
        {[
          { label: "Order Created", done: true },
          {
            label: "Receipt Submitted",
            done:
              paymentStatus === PAYMENT_STATUSES.PENDING_REVIEW ||
              paymentStatus === PAYMENT_STATUSES.APPROVED ||
              paymentStatus === PAYMENT_STATUSES.RECHECK_REQUIRED ||
              paymentStatus === PAYMENT_STATUSES.REJECTED,
          },
          {
            label: "Payment Verified",
            done: paymentStatus === PAYMENT_STATUSES.APPROVED,
          },
          {
            label: "Sent to Kitchen",
            done: Boolean(liveStatus?.kitchen_sent || order.kitchenSent),
          },
        ].map((step, idx) => (
          <li
            key={step.label}
            className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-[11px] font-semibold ${
              step.done
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                : "border-[#171717]/10 bg-white/70 text-[#756b60] dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]/70 dark:text-[#9e9589]"
            }`}
          >
            <span
              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                step.done ? "bg-emerald-600 text-white" : "bg-[#171717]/10 dark:bg-white/10"
              }`}
            >
              {step.done ? "✓" : idx + 1}
            </span>
            <span className="truncate">{step.label}</span>
          </li>
        ))}
      </ol>

      <AnimatePresence>
        {supportOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3 flex items-start gap-3 rounded-2xl border border-[#171717]/10 bg-white p-4 text-xs text-[#4e473f] dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] dark:text-[#d4cbc0]">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E97824]" />
              <div>
                <p className="font-semibold text-[#171717] dark:text-[#F8F3EA]">
                  {RESTAURANT_INFO.name} Support
                </p>
                <p className="mt-0.5">{RESTAURANT_INFO.address.formatted}</p>
                <p className="mt-1 text-[#756b60] dark:text-[#9e9589]">
                  Official phone number and Customer Bot handle will be attached
                  once verified in Phase 5. Reference Order ID{" "}
                  <strong className="font-mono">{order.id}</strong>.
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Left Column: Payment Destination & Upload */}
        <div className="space-y-6 lg:col-span-7">
          {/* Payment Destination Card */}
          <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
                  Transfer Destination
                </p>
                <p className="mt-1 text-3xl font-bold tracking-tight text-[#171717] dark:text-[#F8F3EA]">
                  {totalFormatted}{" "}
                  <span className="text-sm font-semibold text-[#756b60]">USD</span>
                </p>
              </div>

              <button
                type="button"
                onClick={handleCopyDetails}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#171717]/12 bg-[#F8F3EA] px-4 text-xs font-semibold text-[#171717] transition-colors hover:border-[#E97824] hover:text-[#E97824] dark:border-[#F8F3EA]/12 dark:bg-[#171717] dark:text-[#F8F3EA]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#E97824]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Details</span>
                  </>
                )}
              </button>
            </div>

            <dl className="mt-5 space-y-3 border-t border-[#171717]/10 pt-4 text-sm dark:border-[#F8F3EA]/10">
              <div className="flex justify-between gap-4">
                <dt className="text-[#756b60] dark:text-[#9e9589]">Order ID (Memo)</dt>
                <dd className="font-mono font-bold text-[#E97824]">{order.id}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#756b60] dark:text-[#9e9589]">Method</dt>
                <dd className="text-right font-medium text-[#171717] dark:text-[#F8F3EA]">
                  {paymentSettings.methodLabel}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#756b60] dark:text-[#9e9589]">Recipient</dt>
                <dd className="text-right font-medium text-[#171717] dark:text-[#F8F3EA]">
                  {paymentSettings.recipientName}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#756b60] dark:text-[#9e9589]">Destination</dt>
                <dd className="text-right font-medium text-[#171717] dark:text-[#F8F3EA]">
                  {paymentSettings.destinationDetails}
                </dd>
              </div>
            </dl>

            <p className="mt-4 rounded-2xl bg-[#F8F3EA] p-3.5 text-xs leading-relaxed text-[#4e473f] dark:bg-[#171717] dark:text-[#c7beb3]">
              {paymentSettings.instructions}
            </p>
          </section>

          {/* Mandatory Receipt Upload */}
          {canUploadReceipt && (
            <section className="space-y-4 rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
                    Required Proof of Transfer
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
                    {paymentStatus === PAYMENT_STATUSES.RECHECK_REQUIRED
                      ? "Upload Additional Evidence"
                      : paymentStatus === PAYMENT_STATUSES.REJECTED
                      ? "Upload Corrected Receipt"
                      : "Upload Payment Receipt"}
                  </h2>
                </div>
                <span className="rounded-full bg-[#E97824]/12 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#E97824]">
                  Required
                </span>
              </div>

              <p className="text-xs text-[#655c52] dark:text-[#a89f93]">
                JPG, JPEG, PNG, or WEBP · Max 8MB · Keep receipt text readable.
                Stored privately in Supabase bucket{" "}
                <code className="font-mono">payment-receipts</code> in Phase 5.
              </p>

              {/* Hidden File Inputs (Camera + Gallery) */}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={handleFileChosen}
                className="hidden"
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChosen}
                className="hidden"
              />

              {previewUrl && selectedFile ? (
                <div className="space-y-3">
                  <div className="relative overflow-hidden rounded-2xl border border-[#C6A267]/40 bg-[#171717]">
                    {/* Use img tag cleanly for local blob object URL preview */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt="Payment receipt preview"
                      className="max-h-96 w-full object-contain"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#655c52] dark:text-[#a89f93]">
                    <span className="truncate font-medium">
                      {selectedFile.name} · {formatBytes(selectedFile.size)}
                    </span>
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#171717]/15 px-3 py-1.5 font-semibold text-[#171717] hover:border-[#E97824] hover:text-[#E97824] dark:border-[#F8F3EA]/15 dark:text-[#F8F3EA]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Replace Receipt</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#C6A267]/45 bg-[#F8F3EA]/65 px-4 py-8 text-center transition-colors hover:border-[#E97824] hover:bg-[#E97824]/5 dark:bg-[#171717]/60"
                  >
                    <Camera className="h-6 w-6 text-[#E97824]" />
                    <span className="text-sm font-semibold text-[#171717] dark:text-[#F8F3EA]">
                      Take Photo
                    </span>
                    <span className="text-[11px] text-[#756b60]">
                      Use mobile camera
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#C6A267]/45 bg-[#F8F3EA]/65 px-4 py-8 text-center transition-colors hover:border-[#E97824] hover:bg-[#E97824]/5 dark:bg-[#171717]/60"
                  >
                    <ImagePlus className="h-6 w-6 text-[#C6A267]" />
                    <span className="text-sm font-semibold text-[#171717] dark:text-[#F8F3EA]">
                      Choose from Gallery
                    </span>
                    <span className="text-[11px] text-[#756b60]">
                      JPG, PNG, or WEBP (≤ 8MB)
                    </span>
                  </button>
                </div>
              )}

              {fileError && (
                <p
                  role="alert"
                  className="rounded-xl bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:text-red-300"
                >
                  {fileError}
                </p>
              )}

              <div>
                <label
                  htmlFor="receipt-note"
                  className="mb-1.5 block text-xs font-semibold text-[#171717] dark:text-[#F8F3EA]"
                >
                  Transfer Reference / Note{" "}
                  <span className="font-normal text-[#756b60]">(optional)</span>
                </label>
                <input
                  id="receipt-note"
                  type="text"
                  maxLength={160}
                  value={evidenceNote}
                  onChange={(e) => setEvidenceNote(e.target.value)}
                  placeholder="Optional sender name or bank confirmation reference"
                  className="h-11 w-full rounded-xl border border-[#171717]/12 bg-[#F8F3EA]/50 px-3.5 text-sm text-[#171717] focus:border-[#E97824] focus:outline-none dark:border-[#F8F3EA]/12 dark:bg-[#171717] dark:text-[#F8F3EA]"
                />
              </div>

              <button
                type="button"
                disabled={!selectedFile || isSubmitting}
                onClick={handleSubmitPayment}
                className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-[#E97824] px-6 text-sm font-semibold text-white shadow-lg shadow-[#E97824]/25 transition-all hover:bg-[#d46515] disabled:cursor-not-allowed disabled:bg-[#171717]/20 disabled:text-[#756b60] disabled:shadow-none dark:disabled:bg-[#F8F3EA]/15 dark:disabled:text-[#8d8479]"
              >
                <Upload className="h-4 w-4" />
                <span>
                  {isSubmitting
                    ? "Validating Receipt..."
                    : "Submit Payment for Review"}
                </span>
              </button>
            </section>
          )}
        </div>

        {/* Right Column: Order Summary + Private Admin Bot Preview Simulator */}
        <aside className="space-y-6 lg:col-span-5">
          <div className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
            <h2 className="font-serif text-xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
              Order Summary
            </h2>
            <ul className="mt-3 divide-y divide-[#171717]/8 text-xs dark:divide-[#F8F3EA]/8">
              {(order.items || []).map((line) => (
                <li key={line.lineKey} className="flex justify-between gap-2 py-2.5">
                  <span>
                    {line.quantity} × {line.name}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatUSD(line.priceCents * line.quantity)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex justify-between border-t border-[#171717]/10 pt-3 text-sm font-bold dark:border-[#F8F3EA]/10">
              <span>Exact Total</span>
              <span className="tabular-nums text-[#E97824]">{totalFormatted}</span>
            </div>
            <p className="mt-2 text-[11px] text-[#756b60] dark:text-[#9e9589]">
              Kitchen status:{" "}
              <strong className={order.kitchenSent ? "text-emerald-600" : "text-[#C6A267]"}>
                {order.kitchenSent
                  ? "Sent to kitchen (once)"
                  : "Held until payment approved"}
              </strong>
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#756b60]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#C6A267]" />
              <span>Realtime &amp; polling reconnect ready for Phase 5.</span>
            </p>
          </div>

          {/* Demo Private Admin Payment Bot Simulator */}
          {paymentStatus === PAYMENT_STATUSES.PENDING_REVIEW && (
            <div className="space-y-4 rounded-3xl border border-dashed border-[#C6A267]/50 bg-[#171717] p-5 text-[#F8F3EA]">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C6A267]">
                <Send className="h-3.5 w-3.5 text-[#E97824]" />
                <span>Private Admin Bot Preview (Demo)</span>
              </div>

              {latestPreview && (
                <div className="overflow-hidden rounded-xl border border-[#F8F3EA]/15 bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={latestPreview}
                    alt="Uploaded receipt in admin preview"
                    className="max-h-48 w-full object-contain"
                  />
                </div>
              )}

              <div className="space-y-1 text-[11px] text-[#d4cbc0]">
                <p>
                  <strong>Order:</strong> {order.id} ·{" "}
                  <strong>Submission:</strong> {order.latestSubmissionId}
                </p>
                <p>
                  <strong>Expected:</strong> {totalFormatted} USD
                </p>
                {order.paymentAttempts?.[0]?.duplicateFlagged && (
                  <p className="font-semibold text-amber-400">
                    ⚠ Duplicate receipt fingerprint detected!
                  </p>
                )}
              </div>

              <label className="flex items-start gap-2 rounded-xl bg-white/5 p-2.5 text-[11px] text-[#e6dfd5]">
                <input
                  type="checkbox"
                  checked={fundsConfirmed}
                  onChange={(e) => setFundsConfirmed(e.target.checked)}
                  className="mt-0.5 accent-[#E97824]"
                />
                <span>
                  I confirm funds were actually received in the restaurant bank
                  account.
                </span>
              </label>

              <button
                type="button"
                disabled={!fundsConfirmed}
                onClick={() => handleSimulatedAdminAction("approve")}
                className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-emerald-900/40 disabled:text-emerald-200/50"
              >
                Approve Payment (Send to Kitchen Once)
              </button>

              <div className="space-y-2 border-t border-white/10 pt-3">
                <select
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  aria-label="Rejection reason"
                  className="h-9 w-full rounded-lg border border-white/15 bg-[#242220] px-2.5 text-[11px] text-[#F8F3EA]"
                >
                  {REJECTION_REASONS.map((r) => (
                    <option key={r.id} value={r.label}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSimulatedAdminAction("reject")}
                    className="rounded-xl bg-red-600 py-2 text-[11px] font-semibold text-white hover:bg-red-500"
                  >
                    Reject Payment
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSimulatedAdminAction("recheck")}
                    className="rounded-xl bg-amber-600 py-2 text-[11px] font-semibold text-white hover:bg-amber-500"
                  >
                    Request Recheck
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Attempts History */}
          {order.paymentAttempts?.length > 0 && (
            <div className="rounded-3xl border border-[#171717]/10 bg-white p-5 dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
              <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C6A267]">
                Submission History ({order.paymentAttempts.length})
              </h3>
              <ul className="mt-3 space-y-2.5 text-xs">
                {order.paymentAttempts.map((attempt) => (
                  <li
                    key={attempt.submissionId}
                    className="rounded-2xl bg-[#F8F3EA]/70 p-3 dark:bg-[#171717]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold">
                        {attempt.submissionId}
                      </span>
                      <span className="text-[10px] font-bold uppercase text-[#C6A267]">
                        {attempt.status.replaceAll("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-[#655c52] dark:text-[#a89f93]">
                      {attempt.fileName} · {formatBytes(attempt.fileSizeBytes)}
                    </p>
                    {attempt.duplicateFlagged && (
                      <p className="mt-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                        Flagged: duplicate SHA-256 receipt fingerprint
                      </p>
                    )}
                    {attempt.rejectionReason && (
                      <p className="mt-1 text-[10px] text-red-600 dark:text-red-400">
                        Reason: {attempt.rejectionReason}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
