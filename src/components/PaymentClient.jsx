"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  AlertCircle,
  MapPin,
  FlaskConical,
  Loader2,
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
  formatBytes,
  validateReceiptFileClient,
} from "@/lib/payments";
import { RESTAURANT_INFO } from "@/data/restaurant";
import { getFreshTelegramInitData } from "@/lib/telegram";
import { useLanguage } from "@/components/LanguageProvider";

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
  const cachedOrder = useOrdersStore((state) =>
    state.orders.find((entry) => entry.id === orderId) || null
  );
  const { initData, haptic } = useTelegram();
  const { showToast } = useToast();
  const { messages, tProduct } = useLanguage();
  const p = messages.payment;
  const s = messages.statuses;
  const cm = messages.common;

  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);

  const [dbOrder, setDbOrder] = useState(null);
  const [payInstructions, setPayInstructions] = useState(null);
  const [canSimulate, setCanSimulate] = useState(false);
  const [loadingDb, setLoadingDb] = useState(true);
  const [dbError, setDbError] = useState(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSimulatingReceipt, setIsSimulatingReceipt] = useState(false);
  const [copied, setCopied] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);

  const accessToken = cachedOrder?.orderAccessToken || "";

  const fetchOrderFromDb = useCallback(async (silent = false) => {
    if (!silent) setLoadingDb(true);
    setDbError(null);
    try {
      const res = await fetch("/api/orders/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: orderId,
          orderAccessToken: accessToken,
          telegramInitData: getFreshTelegramInitData(initData),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        if (!silent) {
          setDbError(
            res.status === 404
              ? `Order ${orderId} was not found in the database.`
              : json?.error || "Could not load this order from the database."
          );
        }
        return;
      }
      setDbOrder(json.order);
      setPayInstructions(json.paymentInstructions || null);
      setCanSimulate(Boolean(json.canSimulate));
    } catch {
      if (!silent) setDbError("Network error connecting to the database.");
    } finally {
      if (!silent) setLoadingDb(false);
    }
  }, [orderId, accessToken, initData]);

  useEffect(() => {
    if (!hydrated) return;
    fetchOrderFromDb(false);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") fetchOrderFromDb(true);
    }, 12000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") fetchOrderFromDb(true);
    };
    const onFocus = () => fetchOrderFromDb(true);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);

    let supabase = null;
    let channel = null;
    try {
      supabase = createBrowserSupabaseClient();
      channel = supabase
        ? supabase
            .channel(`payment-live-${orderId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`)
            .on("postgres_changes", { event: "UPDATE", schema: "public", table: "payments" }, () => fetchOrderFromDb(true))
            .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders" }, () => fetchOrderFromDb(true))
            .subscribe()
        : null;
    } catch {
      channel = null;
    }

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      if (supabase && channel) supabase.removeChannel(channel);
    };
  }, [hydrated, orderId, fetchOrderFromDb]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (!hydrated || (loadingDb && !dbOrder)) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-10 w-60 animate-pulse rounded-xl bg-[#171717]/10 dark:bg-[#F8F3EA]/10" />
        <div className="mt-6 h-72 animate-pulse rounded-3xl bg-[#171717]/8 dark:bg-[#F8F3EA]/8" />
      </div>
    );
  }

  if (!dbOrder) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E97824]">
          {p.orderNotFoundEyebrow}
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
          {orderId} {p.orderNotFoundSuffix}
        </h1>
        <p className="mt-2 text-sm text-[#655c52] dark:text-[#a89f93]">
          {dbError || p.orderNotFoundBody}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/orders"
            className="inline-flex h-11 items-center rounded-full border border-[#171717]/15 px-5 text-sm font-semibold text-[#171717] dark:border-[#F8F3EA]/15 dark:text-[#F8F3EA]"
          >
            {p.viewOrders}
          </Link>
          <Link
            href="/menu"
            className="inline-flex h-11 items-center rounded-full bg-[#E97824] px-5 text-sm font-semibold text-white hover:bg-[#d46515]"
          >
            {cm.browseMenu}
          </Link>
        </div>
      </div>
    );
  }

  const paymentStatus = dbOrder.payment_status || PAYMENT_STATUSES.AWAITING_PAYMENT;
  const isTestOrder = Boolean(dbOrder.is_test);
  const meta = PAYMENT_STATUS_META[paymentStatus] || PAYMENT_STATUS_META.AWAITING_PAYMENT;
  const totalFormatted = formatUSD(dbOrder.total_cents) || "$0.00";
  const canUploadReceipt =
    paymentStatus === PAYMENT_STATUSES.AWAITING_PAYMENT ||
    paymentStatus === PAYMENT_STATUSES.REJECTED ||
    paymentStatus === PAYMENT_STATUSES.RECHECK_REQUIRED;

  const statusCustomerMsg =
    paymentStatus === PAYMENT_STATUSES.APPROVED
      ? isTestOrder
        ? p.msgApprovedTest
        : p.msgApproved
      : paymentStatus === PAYMENT_STATUSES.PENDING_REVIEW
      ? p.msgPending
      : paymentStatus === PAYMENT_STATUSES.REJECTED
      ? p.msgRejected
      : paymentStatus === PAYMENT_STATUSES.RECHECK_REQUIRED
      ? p.msgRecheck
      : paymentStatus === PAYMENT_STATUSES.CANCELLED
      ? p.msgCancelled
      : isTestOrder
      ? p.testBannerBody
      : p.msgAwaiting;
  const statusLabel = s[paymentStatus] || meta.label;
  const methodLabel = payInstructions?.method_label || p.method;
  const recipientName = payInstructions?.recipient_name || p.pendingSetup;
  const destinationDetails = payInstructions?.destination_details || p.notRequiredInTest;
  const instructionsText = payInstructions?.instructions || p.msgAwaiting;

  const handleCopyDetails = async () => {
    const text = [
      `Restaurant: ${RESTAURANT_INFO.name}`,
      `Order ID: #${dbOrder.order_number}`,
      `Exact Amount: ${totalFormatted} USD`,
      `Method: ${methodLabel}`,
      `Recipient: ${recipientName}`,
      `Destination: ${destinationDetails}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      haptic("success");
      showToast(p.copiedToast);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(p.copyUnavailable, "info");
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

  const handleSubmitReceipt = async () => {
    if (!selectedFile || isSubmitting || !canUploadReceipt) return;
    setIsSubmitting(true);
    setFileError(null);

    try {
      const formData = new FormData();
      formData.append("orderId", dbOrder.order_number);
      formData.append("paymentId", dbOrder.payment_id || "");
      formData.append("orderAccessToken", accessToken);
      formData.append("telegramInitData", getFreshTelegramInitData(initData));
      formData.append("receipt", selectedFile);

      const res = await fetch("/api/payments/receipt", {
        method: "POST",
        body: formData,
      });
      const result = await res.json().catch(() => ({ ok: false, error: "Invalid server response." }));

      if (!res.ok || !result.ok) {
        setFileError(result.error || "Receipt upload failed.");
        haptic("error");
        showToast(result.error || "Receipt upload failed.", "error");
        return;
      }

      setSelectedFile(null);
      setPreviewUrl(null);
      haptic("success");
      showToast(
        result.adminBotStatus === "sent"
          ? "Receipt sent to Payment Admin Bot for verification!"
          : "Receipt saved for review."
      );
      await fetchOrderFromDb(true);
    } catch {
      setFileError("Network error uploading receipt. Please try again.");
      haptic("error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSimulateTestReceipt = async () => {
    setIsSimulatingReceipt(true);
    setFileError(null);
    try {
      const res = await fetch("/api/payments/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          existingOrderNumber: dbOrder.order_number,
          orderAccessToken: accessToken,
          telegramInitData: getFreshTelegramInitData(initData),
        }),
      });
      const json = await res.json().catch(() => ({ ok: false, error: "Invalid server response." }));
      if (!res.ok || !json.ok) {
        setFileError(json.error || "Could not submit test receipt.");
        haptic("error");
        return;
      }
      haptic("success");
      showToast(
        json.adminBotDispatched
          ? "Watermarked test receipt sent to Admin Telegram Bot!"
          : "Test receipt saved for review."
      );
      await fetchOrderFromDb(true);
    } catch {
      setFileError("Network error submitting test receipt.");
    } finally {
      setIsSimulatingReceipt(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <Link
        href="/orders"
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#655c52] transition-colors hover:text-[#E97824] dark:text-[#a89f93]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>{p.backToOrders}</span>
      </Link>

      {/* TEST MODE vs Live Verification Banner */}
      {isTestOrder ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 rounded-3xl border-2 border-amber-500/70 bg-amber-500/15 p-4 text-[#171717] dark:text-[#F8F3EA]"
        >
          <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="text-sm font-bold uppercase tracking-wide">
              🧪 {p.testBannerTitle}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#4e473f] dark:text-[#dfd6cb]">
              {p.testBannerBody}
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
            <p className="text-sm font-bold">{p.liveBannerTitle}</p>
            <p className="mt-1 text-xs leading-relaxed text-[#4e473f] dark:text-[#dfd6cb]">
              {p.liveBannerBody}
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
            {isTestOrder ? p.eyebrowTest : p.eyebrowLive}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#171717] dark:text-[#F8F3EA] sm:text-4xl">
            #{dbOrder.order_number}
          </h1>
          <p className="mt-1 text-xs text-[#655c52] dark:text-[#a89f93]">
            {cm.total}: <strong className="text-[#E97824]">{totalFormatted} {cm.currency}</strong> ·{" "}
            {cm.pickupOnly}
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
          {statusLabel}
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
          {statusCustomerMsg}
        </p>
        {paymentStatus === PAYMENT_STATUSES.REJECTED && dbOrder.rejection_reason && (
          <p className="mt-2 text-xs font-medium opacity-90">
            {p.reasonLabel} {dbOrder.rejection_reason}
          </p>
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
              <span>{p.contactSupport}</span>
            </button>
          </div>
        )}
      </motion.div>

      {/* Live 4-Step Payment Timeline */}
      <ol className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4" aria-label={p.eyebrowLive}>
        {[
          { label: p.timelineSaved, done: true },
          {
            label: p.timelineUploaded,
            done:
              paymentStatus === PAYMENT_STATUSES.PENDING_REVIEW ||
              paymentStatus === PAYMENT_STATUSES.APPROVED ||
              paymentStatus === PAYMENT_STATUSES.RECHECK_REQUIRED ||
              paymentStatus === PAYMENT_STATUSES.REJECTED,
          },
          {
            label: isTestOrder ? p.timelineTestApproved : p.timelineVerified,
            done: paymentStatus === PAYMENT_STATUSES.APPROVED,
          },
          {
            label: isTestOrder ? p.timelineKitchenBlocked : p.timelinePrep,
            done:
              isTestOrder
                ? paymentStatus === PAYMENT_STATUSES.APPROVED
                : Boolean(dbOrder.kitchen_sent),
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
                  {RESTAURANT_INFO.name} — {p.supportTitle}
                </p>
                <p className="mt-0.5">{RESTAURANT_INFO.address.formatted}</p>
                <p className="mt-1 text-[#756b60] dark:text-[#9e9589]">
                  {p.supportBody} <strong className="font-mono">#{dbOrder.order_number}</strong>
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Left Column: Destination & Mandatory Receipt Upload */}
        <div className="space-y-6 lg:col-span-7">
          {!isTestOrder && (
            <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
                    {p.transferDestination}
                  </p>
                  <p className="mt-1 text-3xl font-bold tracking-tight text-[#171717] dark:text-[#F8F3EA]">
                    {totalFormatted}{" "}
                    <span className="text-sm font-semibold text-[#756b60]">{cm.currency}</span>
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
                      <span>{cm.copied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>{cm.copyDetails}</span>
                    </>
                  )}
                </button>
              </div>

              <dl className="mt-5 space-y-3 border-t border-[#171717]/10 pt-4 text-sm dark:border-[#F8F3EA]/10">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#756b60] dark:text-[#9e9589]">{p.orderIdMemo}</dt>
                  <dd className="font-mono font-bold text-[#E97824]">#{dbOrder.order_number}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#756b60] dark:text-[#9e9589]">{p.method}</dt>
                  <dd className="text-right font-medium text-[#171717] dark:text-[#F8F3EA]">
                    {methodLabel}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#756b60] dark:text-[#9e9589]">{p.recipient}</dt>
                  <dd className="text-right font-medium text-[#171717] dark:text-[#F8F3EA]">
                    {recipientName}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#756b60] dark:text-[#9e9589]">{p.destination}</dt>
                  <dd className="text-right font-medium text-[#171717] dark:text-[#F8F3EA]">
                    {destinationDetails}
                  </dd>
                </div>
              </dl>

              <p className="mt-4 rounded-2xl bg-[#F8F3EA] p-3.5 text-xs leading-relaxed text-[#4e473f] dark:bg-[#171717] dark:text-[#c7beb3]">
                {instructionsText}
              </p>
            </section>
          )}

          {/* Mandatory Receipt Upload */}
          {canUploadReceipt && (
            <section className="space-y-4 rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e] sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
                    {isTestOrder ? p.proofEyebrowTest : p.proofEyebrowLive}
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
                    {paymentStatus === PAYMENT_STATUSES.RECHECK_REQUIRED
                      ? p.uploadRecheckTitle
                      : paymentStatus === PAYMENT_STATUSES.REJECTED
                      ? p.uploadRejectedTitle
                      : isTestOrder
                      ? p.uploadTestTitle
                      : p.uploadTitle}
                  </h2>
                </div>
                <span className="rounded-full bg-[#E97824]/12 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#E97824]">
                  {cm.required}
                </span>
              </div>

              <p className="text-xs text-[#655c52] dark:text-[#a89f93]">
                {p.uploadHint}
              </p>

              {isTestOrder && canSimulate && (
                <button
                  type="button"
                  disabled={isSimulatingReceipt}
                  onClick={handleSimulateTestReceipt}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-amber-500 bg-amber-500/15 px-5 text-sm font-bold text-amber-900 transition hover:bg-amber-500 hover:text-white disabled:opacity-60 dark:text-amber-300 dark:hover:text-[#171717]"
                >
                  {isSimulatingReceipt ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FlaskConical className="h-4 w-4" />
                  )}
                  <span>
                    {isSimulatingReceipt ? p.simulatingReceiptBtn : p.simulateReceiptBtn}
                  </span>
                </button>
              )}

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
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt={p.uploadTitle}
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
                      <span>{p.replaceReceipt}</span>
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
                      {p.takePhoto}
                    </span>
                    <span className="text-[11px] text-[#756b60]">{p.takePhotoSub}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#C6A267]/45 bg-[#F8F3EA]/65 px-4 py-8 text-center transition-colors hover:border-[#E97824] hover:bg-[#E97824]/5 dark:bg-[#171717]/60"
                  >
                    <ImagePlus className="h-6 w-6 text-[#C6A267]" />
                    <span className="text-sm font-semibold text-[#171717] dark:text-[#F8F3EA]">
                      {p.chooseGallery}
                    </span>
                    <span className="text-[11px] text-[#756b60]">{p.chooseGallerySub}</span>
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

              <button
                type="button"
                disabled={!selectedFile || isSubmitting}
                onClick={handleSubmitReceipt}
                className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-[#E97824] px-6 text-sm font-semibold text-white shadow-lg shadow-[#E97824]/25 transition-all hover:bg-[#d46515] disabled:cursor-not-allowed disabled:bg-[#171717]/20 disabled:text-[#756b60] disabled:shadow-none dark:disabled:bg-[#F8F3EA]/15 dark:disabled:text-[#8d8479]"
              >
                <Upload className="h-4 w-4" />
                <span>{isSubmitting ? p.submittingReceipt : p.submitReceipt}</span>
              </button>
            </section>
          )}
        </div>

        {/* Right Column: Live Order Summary */}
        <aside className="space-y-6 lg:col-span-5">
          <div className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
            <h2 className="font-serif text-xl font-semibold text-[#171717] dark:text-[#F8F3EA]">
              {p.orderSummary}
            </h2>
            <ul className="mt-3 divide-y divide-[#171717]/8 text-xs dark:divide-[#F8F3EA]/8">
              {(dbOrder.items || []).map((line) => (
                <li key={line.id} className="flex justify-between gap-2 py-2.5">
                  <span>
                    {line.quantity} × {tProduct(line).name}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatUSD(line.lineTotalCents)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex justify-between border-t border-[#171717]/10 pt-3 text-sm font-bold dark:border-[#F8F3EA]/10">
              <span>{p.exactTotal}</span>
              <span className="tabular-nums text-[#E97824]">{totalFormatted}</span>
            </div>
            <p className="mt-2 text-[11px] text-[#756b60] dark:text-[#9e9589]">
              {p.pickupLocation} {RESTAURANT_INFO.address.street}, Naperville, IL
            </p>
            <p className="mt-1 text-[11px] text-[#756b60] dark:text-[#9e9589]">
              {p.kitchenStatus}{" "}
              <strong
                className={
                  isTestOrder
                    ? "text-amber-600 dark:text-amber-400"
                    : dbOrder.kitchen_sent
                    ? "text-emerald-600"
                    : "text-[#C6A267]"
                }
              >
                {isTestOrder
                  ? s.KITCHEN_BLOCKED
                  : dbOrder.kitchen_sent
                  ? s.sentToKitchen
                  : s.heldUntilApproved}
              </strong>
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#756b60]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#C6A267]" />
              <span>{p.liveSyncNote}</span>
            </p>

            {paymentStatus === PAYMENT_STATUSES.APPROVED && (
              <Link
                href="/orders"
                className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#171717] px-5 text-xs font-semibold text-[#F8F3EA] hover:bg-[#E97824] dark:bg-[#E97824]"
              >
                <span>{p.trackPickup}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
