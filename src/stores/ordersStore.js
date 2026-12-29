"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  DEFAULT_PAYMENT_SETTINGS,
  PAYMENT_STATUSES,
} from "@/lib/payments";

const safeStorage = {
  getItem: (name) => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(name, value);
    } catch {
      // Ignore storage quota errors cleanly
    }
  },
  removeItem: (name) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(name);
    } catch {
      // Ignore storage errors
    }
  },
};

function generateDemoOrderId() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `TGH-${num}`;
}

function generatePaymentId() {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `PAY-${num}`;
}

function generateSubmissionId() {
  const stamp = Date.now().toString(36).toUpperCase().slice(-4);
  const rand = Math.floor(100 + Math.random() * 900);
  return `SUB-${stamp}${rand}`;
}

/**
 * Local DEMO-ONLY Orders & Manual Payment Verification Store.
 *
 * Strictly enforces:
 * - New orders start at `AWAITING_PAYMENT` with `kitchenSent: false`.
 * - Unpaid orders are NEVER dispatched to the kitchen.
 * - `APPROVED` requires explicit admin confirmation that funds were received.
 * - Kitchen dispatch runs EXACTLY ONCE per order (`kitchenSent` guard).
 * - Duplicate receipt SHA-256 fingerprints are flagged for review.
 * - Complete payment audit log preserved on every state change.
 * - Receipts store metadata + optional lightweight session preview separately
 *   so 8MB uploads never blow up localStorage.
 */
export const useOrdersStore = create(
  persist(
    (set, get) => ({
      orders: [],
      paymentSettings: { ...DEFAULT_PAYMENT_SETTINGS },
      globalAuditLogs: [],

      // In-memory preview object map (not persisted to localStorage)
      receiptPreviews: {},

      updatePaymentSettings: (patch) => {
        const now = new Date().toISOString();
        set((state) => ({
          paymentSettings: {
            ...state.paymentSettings,
            ...patch,
            isConfigured: Boolean(
              (patch.recipientName ?? state.paymentSettings.recipientName) &&
                (patch.destinationDetails ??
                  state.paymentSettings.destinationDetails)
            ),
            updatedAt: now,
          },
          globalAuditLogs: [
            {
              id: `AUD-${Date.now()}`,
              action: "PAYMENT_SETTINGS_UPDATED",
              actorType: "admin_web",
              note: "Updated manual transfer destination settings (demo mode).",
              createdAt: now,
            },
            ...state.globalAuditLogs,
          ].slice(0, 100),
        }));
      },

      /**
       * Store a reference to a REAL Supabase-persisted order (and its opaque
       * `orderAccessToken`) so the Payment screen can authenticate via
       * `POST /api/orders/status` and upload receipts. NEVER generates fake IDs.
       */
      saveOrderReference: (orderData) => {
        if (!orderData?.id || !orderData?.dbOrderId) {
          throw new Error("saveOrderReference requires a real database order ID and order number.");
        }
        const now = new Date().toISOString();
        const record = {
          ...orderData,
          isDemo: false,
          submitted: true,
          updatedAt: now,
          createdAt: orderData.createdAt || now,
        };
        set((state) => ({
          orders: [
            record,
            ...state.orders.filter((existing) => existing.id !== record.id),
          ].slice(0, 20),
        }));
        return record;
      },

      createDemoOrder: (payload) => {
        const id = generateDemoOrderId();
        const paymentId = generatePaymentId();
        const createdAt = new Date().toISOString();
        const order = {
          id,
          paymentId,
          isDemo: true,
          submitted: false,
          status: "pending",
          paymentStatus: PAYMENT_STATUSES.AWAITING_PAYMENT,
          kitchenSent: false,
          kitchenSentAt: null,
          latestSubmissionId: null,
          rejectionReason: null,
          reviewedBy: null,
          reviewedAt: null,
          confirmedFundsReceived: false,
          paymentAttempts: [],
          paymentAuditLogs: [
            {
              id: `AUD-${Date.now()}-1`,
              orderId: id,
              paymentId,
              actorType: "customer",
              action: "ORDER_CREATED_AWAITING_PAYMENT",
              previousStatus: null,
              nextStatus: PAYMENT_STATUSES.AWAITING_PAYMENT,
              note: "Order created locally; kitchen dispatch blocked until payment approval.",
              createdAt,
            },
          ],
          statusHistory: [{ status: "pending", at: createdAt }],
          createdAt,
          updatedAt: createdAt,
          ...payload,
        };

        set((state) => ({
          orders: [order, ...state.orders].slice(0, 20),
          globalAuditLogs: [
            order.paymentAuditLogs[0],
            ...state.globalAuditLogs,
          ].slice(0, 100),
        }));

        return order;
      },

      /**
       * Submit a validated receipt for manual review.
       * Moves payment status to PENDING_REVIEW without creating a duplicate order.
       */
      submitDemoReceipt: (orderId, receiptMeta, previewUrl = null) => {
        const now = new Date().toISOString();
        const submissionId = generateSubmissionId();
        let duplicateDetected = false;
        let createdAttempt = null;

        set((state) => {
          const allPreviousHashes = new Set();
          for (const existingOrder of state.orders) {
            for (const att of existingOrder.paymentAttempts || []) {
              if (att.sha256Hash) allPreviousHashes.add(att.sha256Hash);
            }
          }
          if (receiptMeta.sha256Hash && allPreviousHashes.has(receiptMeta.sha256Hash)) {
            duplicateDetected = true;
          }

          const updatedOrders = state.orders.map((order) => {
            if (order.id !== orderId) return order;
            const prevStatus = order.paymentStatus;
            if (
              prevStatus === PAYMENT_STATUSES.APPROVED ||
              prevStatus === PAYMENT_STATUSES.CANCELLED
            ) {
              return order;
            }

            const attemptNumber = (order.paymentAttempts?.length || 0) + 1;
            createdAttempt = {
              submissionId,
              attemptNumber,
              status: PAYMENT_STATUSES.PENDING_REVIEW,
              fileName: receiptMeta.fileName,
              mimeType: receiptMeta.mimeType,
              fileSizeBytes: receiptMeta.fileSizeBytes,
              sha256Hash: receiptMeta.sha256Hash || null,
              duplicateFlagged: duplicateDetected,
              note: receiptMeta.note || "",
              storagePath: `payment-receipts/demo/${order.id}/${submissionId}`,
              submittedAt: now,
              reviewedBy: null,
              reviewedAt: null,
              rejectionReason: null,
            };

            const auditEntry = {
              id: `AUD-${Date.now()}-${attemptNumber}`,
              orderId: order.id,
              paymentId: order.paymentId,
              submissionId,
              actorType: "customer",
              action: duplicateDetected
                ? "RECEIPT_SUBMITTED_DUPLICATE_FLAGGED"
                : "RECEIPT_SUBMITTED",
              previousStatus: prevStatus,
              nextStatus: PAYMENT_STATUSES.PENDING_REVIEW,
              note: duplicateDetected
                ? `Attempt #${attemptNumber} uploaded (${receiptMeta.fileName}). Flagged: identical receipt hash detected.`
                : `Attempt #${attemptNumber} uploaded (${receiptMeta.fileName}).`,
              createdAt: now,
            };

            return {
              ...order,
              paymentStatus: PAYMENT_STATUSES.PENDING_REVIEW,
              latestSubmissionId: submissionId,
              rejectionReason: null,
              paymentAttempts: [createdAttempt, ...(order.paymentAttempts || [])],
              paymentAuditLogs: [auditEntry, ...(order.paymentAuditLogs || [])],
              updatedAt: now,
            };
          });

          const nextPreviews = previewUrl
            ? { ...state.receiptPreviews, [submissionId]: previewUrl }
            : state.receiptPreviews;

          const latestAudit =
            updatedOrders.find((o) => o.id === orderId)?.paymentAuditLogs?.[0] ||
            null;

          return {
            orders: updatedOrders,
            receiptPreviews: nextPreviews,
            globalAuditLogs: latestAudit
              ? [latestAudit, ...state.globalAuditLogs].slice(0, 100)
              : state.globalAuditLogs,
          };
        });

        return { submissionId, duplicateDetected, attempt: createdAttempt };
      },

      /**
       * Review payment (Admin Web Panel or simulated Private Admin Telegram Bot).
       * Prevents duplicate approvals, prevents approving outdated receipts,
       * requires confirmation that funds were received, and sends to kitchen ONCE.
       */
      reviewDemoPayment: (
        orderId,
        {
          action, // "approve" | "reject" | "recheck" | "cancel"
          submissionId = null,
          reason = "",
          reviewer = "Admin (Demo)",
          actorType = "admin_web",
          confirmedFundsReceived = false,
        }
      ) => {
        const order = get().orders.find((o) => o.id === orderId);
        if (!order) return { ok: false, error: "Order not found." };

        if (order.paymentStatus === PAYMENT_STATUSES.APPROVED) {
          return {
            ok: false,
            error: "Payment is already approved (duplicate approval blocked).",
          };
        }

        if (
          submissionId &&
          order.latestSubmissionId &&
          submissionId !== order.latestSubmissionId
        ) {
          return {
            ok: false,
            error: "Cannot review an outdated receipt submission.",
          };
        }

        if (action === "approve" && !confirmedFundsReceived) {
          return {
            ok: false,
            error:
              "You must explicitly confirm that funds were received in the bank account.",
          };
        }

        const now = new Date().toISOString();
        let nextPaymentStatus = order.paymentStatus;
        let nextOrderStatus = order.status;
        let nextKitchenSent = order.kitchenSent;
        let nextKitchenSentAt = order.kitchenSentAt;
        let auditAction = "";
        let auditNote = "";

        if (action === "approve") {
          nextPaymentStatus = PAYMENT_STATUSES.APPROVED;
          nextOrderStatus = "accepted";
          if (!order.kitchenSent) {
            nextKitchenSent = true;
            nextKitchenSentAt = now;
          }
          auditAction = "PAYMENT_APPROVED";
          auditNote = `Funds receipt confirmed by ${reviewer}. Order accepted & sent to kitchen once.`;
        } else if (action === "reject") {
          nextPaymentStatus = PAYMENT_STATUSES.REJECTED;
          auditAction = "PAYMENT_REJECTED";
          auditNote = `Rejected by ${reviewer}. Reason: ${reason || "Verification failed"}. Customer may resubmit receipt.`;
        } else if (action === "recheck") {
          nextPaymentStatus = PAYMENT_STATUSES.RECHECK_REQUIRED;
          auditAction = "PAYMENT_RECHECK_REQUESTED";
          auditNote = `Recheck requested by ${reviewer}. Do not request another transfer automatically.`;
        } else if (action === "cancel") {
          nextPaymentStatus = PAYMENT_STATUSES.CANCELLED;
          nextOrderStatus = "cancelled";
          auditAction = "PAYMENT_CANCELLED";
          auditNote = `Cancelled by ${reviewer}.`;
        } else {
          return { ok: false, error: "Invalid review action." };
        }

        const auditEntry = {
          id: `AUD-${Date.now()}`,
          orderId: order.id,
          paymentId: order.paymentId,
          submissionId: order.latestSubmissionId,
          actorType,
          actorId: reviewer,
          action: auditAction,
          previousStatus: order.paymentStatus,
          nextStatus: nextPaymentStatus,
          note: auditNote,
          createdAt: now,
        };

        set((state) => ({
          orders: state.orders.map((entry) => {
            if (entry.id !== orderId) return entry;
            const updatedAttempts = (entry.paymentAttempts || []).map((att) =>
              att.submissionId === entry.latestSubmissionId
                ? {
                    ...att,
                    status: nextPaymentStatus,
                    reviewedBy: reviewer,
                    reviewedAt: now,
                    rejectionReason: action === "reject" ? reason : null,
                  }
                : att
            );
            const nextHistory =
              nextOrderStatus !== entry.status
                ? [
                    ...(entry.statusHistory || []),
                    { status: nextOrderStatus, at: now },
                  ]
                : entry.statusHistory;

            return {
              ...entry,
              status: nextOrderStatus,
              paymentStatus: nextPaymentStatus,
              kitchenSent: nextKitchenSent,
              kitchenSentAt: nextKitchenSentAt,
              rejectionReason: action === "reject" ? reason : null,
              reviewedBy: reviewer,
              reviewedAt: now,
              confirmedFundsReceived:
                action === "approve" ? true : entry.confirmedFundsReceived,
              paymentAttempts: updatedAttempts,
              paymentAuditLogs: [auditEntry, ...(entry.paymentAuditLogs || [])],
              statusHistory: nextHistory,
              updatedAt: now,
            };
          }),
          globalAuditLogs: [auditEntry, ...state.globalAuditLogs].slice(0, 100),
        }));

        return { ok: true, nextPaymentStatus, nextOrderStatus };
      },

      updateDemoOrderStatus: (orderId, nextStatus) => {
        const order = get().orders.find((o) => o.id === orderId);
        if (!order) return { ok: false, error: "Order not found." };

        // Strictly prevent unpaid orders from advancing into kitchen fulfillment stages
        const kitchenStages = [
          "accepted",
          "preparing",
          "ready",
          "completed",
        ];
        if (
          kitchenStages.includes(nextStatus) &&
          order.paymentStatus !== PAYMENT_STATUSES.APPROVED
        ) {
          return {
            ok: false,
            error: "Approve payment first before advancing kitchen fulfillment.",
          };
        }

        const now = new Date().toISOString();
        set((state) => ({
          orders: state.orders.map((entry) => {
            if (entry.id !== orderId) return entry;
            const history = Array.isArray(entry.statusHistory)
              ? [...entry.statusHistory]
              : [];
            if (entry.status !== nextStatus) {
              history.push({ status: nextStatus, at: now });
            }
            return {
              ...entry,
              status: nextStatus,
              paymentStatus:
                nextStatus === "cancelled"
                  ? PAYMENT_STATUSES.CANCELLED
                  : entry.paymentStatus,
              statusHistory: history,
              updatedAt: now,
            };
          }),
        }));
        return { ok: true };
      },

      deleteDemoOrder: (orderId) => {
        set((state) => ({
          orders: state.orders.filter((order) => order.id !== orderId),
        }));
      },

      clearDemoOrders: () => set({ orders: [], receiptPreviews: {} }),

      getOrderById: (orderId) =>
        get().orders.find((order) => order.id === orderId) || null,
    }),
    {
      name: "tgh-demo-orders-v2",
      storage: createJSONStorage(() => safeStorage),
      partialize: (state) => ({
        orders: state.orders,
        paymentSettings: state.paymentSettings,
        globalAuditLogs: state.globalAuditLogs,
      }),
    }
  )
);
