"use client";

import { motion } from "motion/react";
import {
  Clock,
  CheckCircle2,
  ChefHat,
  PackageCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { ORDER_STATUSES } from "@/data/restaurant";
import { useLanguage } from "@/components/LanguageProvider";

const STATUS_ICONS = {
  pending: Clock,
  accepted: CheckCircle2,
  preparing: ChefHat,
  ready: PackageCheck,
  completed: Sparkles,
  cancelled: XCircle,
};

export function getStatusLabel(statusId) {
  return ORDER_STATUSES.find((s) => s.id === statusId)?.label || statusId;
}

export function OrderStatusTracker({
  status = "pending",
  fulfillmentType = "pickup",
  isTest = false,
  onSimulateStatus = null,
}) {
  const { messages } = useLanguage();
  const isCancelled = status === "cancelled";
  const isCompleted = status === "completed";

  // Linear pickup-only track: Payment Pending -> Payment Approved -> Preparing -> Ready for Pickup -> Completed
  const DESC_MAP = {
    pending: messages.statuses.stepDescPending,
    accepted: messages.statuses.stepDescAccepted,
    preparing: messages.statuses.stepDescPreparing,
    ready: messages.statuses.stepDescReady,
    completed: messages.statuses.stepDescCompleted,
  };
  const steps = ORDER_STATUSES.filter((entry) => entry.id !== "cancelled").map((entry) => ({
    ...entry,
    label: messages.statuses[entry.id] || entry.label,
    description: DESC_MAP[entry.id] || entry.description,
  }));

  const activeIndex = isCancelled
    ? -1
    : Math.max(
        0,
        steps.findIndex((entry) => entry.id === status)
      );

  const progressPct =
    isCancelled || steps.length <= 1
      ? 0
      : isCompleted
      ? 100
      : Math.round((activeIndex / (steps.length - 1)) * 100);

  return (
    <div className="space-y-5">
      {/* Cancelled Banner */}
      {isCancelled ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 rounded-2xl border border-red-500/35 bg-red-500/10 p-4 text-red-700 dark:text-red-300"
        >
          <XCircle className="h-6 w-6 shrink-0" />
          <div>
            <p className="text-sm font-bold">{messages.orders.cancelledTitle}</p>
            <p className="text-xs opacity-90">
              {messages.orders.cancelledBody}
            </p>
          </div>
        </motion.div>
      ) : (
        /* Animated Horizontal / Vertical Stepper */
        <div className="relative pt-2">
          {/* Desktop / Tablet Horizontal Track */}
          <div className="hidden sm:block">
            <div className="relative mx-6 h-1.5 rounded-full bg-[#171717]/10 dark:bg-[#F8F3EA]/10">
              <motion.div
                initial={false}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#C6A267] to-[#E97824]"
              />
            </div>

            <ol
              className={`-mt-[22px] grid gap-2`}
              style={{
                gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))`,
              }}
            >
              {steps.map((step, idx) => {
                const Icon = STATUS_ICONS[step.id] || Clock;
                const isDone = isCompleted || idx < activeIndex;
                const isActive = !isCompleted && idx === activeIndex;
                return (
                  <li key={step.id} className="flex flex-col items-center text-center">
                    <motion.div
                      initial={false}
                      animate={{
                        scale: isActive ? 1.12 : 1,
                      }}
                      transition={{ type: "spring", stiffness: 420, damping: 24 }}
                      className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors ${
                        isCompleted && idx === steps.length - 1
                          ? "border-emerald-600 bg-emerald-600 text-white shadow-md shadow-emerald-600/25"
                          : isActive
                          ? "border-[#E97824] bg-[#E97824] text-white shadow-lg shadow-[#E97824]/35"
                          : isDone
                          ? "border-[#C6A267] bg-[#171717] text-[#C6A267] dark:bg-[#C6A267] dark:text-[#171717]"
                          : "border-[#171717]/15 bg-white text-[#8d8277] dark:border-[#F8F3EA]/15 dark:bg-[#242220] dark:text-[#7f766b]"
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          initial={{ scale: 0.85, opacity: 0.65 }}
                          animate={{ scale: 1.48, opacity: 0 }}
                          transition={{
                            duration: 1.4,
                            repeat: Infinity,
                            ease: "easeOut",
                          }}
                          className="absolute inset-0 rounded-full bg-[#E97824]"
                        />
                      )}
                      <Icon className="relative h-4 w-4" />
                    </motion.div>
                    <p
                      className={`mt-2.5 text-[11px] font-semibold leading-tight ${
                        isCompleted && idx === steps.length - 1
                          ? "text-emerald-700 dark:text-emerald-400"
                          : isActive
                          ? "text-[#E97824]"
                          : isDone
                          ? "text-[#171717] dark:text-[#F8F3EA]"
                          : "text-[#8d8277] dark:text-[#7f766b]"
                      }`}
                    >
                      {step.label}
                    </p>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Mobile Vertical Track */}
          <ol className="space-y-3 sm:hidden">
            {steps.map((step, idx) => {
              const Icon = STATUS_ICONS[step.id] || Clock;
              const isDone = isCompleted || idx < activeIndex;
              const isActive = !isCompleted && idx === activeIndex;
              return (
                <li key={step.id} className="flex items-start gap-3">
                  <div className="relative flex flex-col items-center">
                    <motion.div
                      initial={false}
                      animate={{ scale: isActive ? 1.08 : 1 }}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 ${
                        isCompleted && idx === steps.length - 1
                          ? "border-emerald-600 bg-emerald-600 text-white shadow-md shadow-emerald-600/25"
                          : isActive
                          ? "border-[#E97824] bg-[#E97824] text-white shadow-md shadow-[#E97824]/30"
                          : isDone
                          ? "border-[#C6A267] bg-[#171717] text-[#C6A267] dark:bg-[#C6A267] dark:text-[#171717]"
                          : "border-[#171717]/15 bg-white text-[#8d8277] dark:border-[#F8F3EA]/15 dark:bg-[#242220]"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </motion.div>
                    {idx < steps.length - 1 && (
                      <div
                        className={`mt-1 h-4 w-0.5 rounded-full ${
                          isCompleted || idx < activeIndex
                            ? "bg-[#C6A267]"
                            : "bg-[#171717]/12 dark:bg-[#F8F3EA]/12"
                        }`}
                      />
                    )}
                  </div>
                  <div className="pt-1.5">
                    <p
                      className={`text-sm font-semibold leading-none ${
                        isCompleted && idx === steps.length - 1
                          ? "text-emerald-700 dark:text-emerald-400"
                          : isActive
                          ? "text-[#E97824]"
                          : isDone
                          ? "text-[#171717] dark:text-[#F8F3EA]"
                          : "text-[#8d8277]"
                      }`}
                    >
                      {step.label}
                    </p>
                    {(isActive || (isCompleted && idx === steps.length - 1)) && (
                      <p className="mt-1 text-xs text-[#655c52] dark:text-[#a89f93]">
                        {isTest
                          ? messages.statuses.stepDescTest
                          : step.description}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {/* Interactive Demo Status Simulator */}
      {typeof onSimulateStatus === "function" && (
        <div className="rounded-2xl border border-dashed border-[#C6A267]/40 bg-[#F8F3EA]/70 p-3.5 dark:bg-[#171717]/70">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
            Demo Status Simulator (Local Only)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {ORDER_STATUSES.map((entry) => {
              const disabledForMode =
                entry.deliveryOnly && fulfillmentType !== "delivery";
              const active = status === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  disabled={disabledForMode}
                  onClick={() => onSimulateStatus(entry.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? entry.id === "cancelled"
                        ? "bg-red-600 text-white"
                        : "bg-[#E97824] text-white"
                      : disabledForMode
                      ? "cursor-not-allowed border border-[#171717]/8 text-[#8d8277]/50 dark:border-[#F8F3EA]/8"
                      : "border border-[#171717]/12 bg-white text-[#4e473f] hover:border-[#E97824] hover:text-[#E97824] dark:border-[#F8F3EA]/12 dark:bg-[#242220] dark:text-[#d4cbc0]"
                  }`}
                >
                  {entry.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
