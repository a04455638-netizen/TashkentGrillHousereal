/**
 * Manual Bank Transfer & Receipt Verification Constants and Validators.
 *
 * Security rules:
 * - Never hardcode real bank account numbers, routing numbers, or transfer IDs.
 * - Never ask customers for card numbers, CVV, PIN, banking password, or OTP.
 * - Never auto-approve a payment based only on an uploaded screenshot.
 */

export const PAYMENT_STATUSES = {
  AWAITING_PAYMENT: "AWAITING_PAYMENT",
  PENDING_REVIEW: "PENDING_REVIEW",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  RECHECK_REQUIRED: "RECHECK_REQUIRED",
  CANCELLED: "CANCELLED",
};

export const PAYMENT_STATUS_META = {
  AWAITING_PAYMENT: {
    id: "AWAITING_PAYMENT",
    label: "Awaiting Payment",
    customerMessage:
      "Transfer the exact order total using the restaurant-approved details below, then upload your payment receipt.",
    tone: "gold",
  },
  PENDING_REVIEW: {
    id: "PENDING_REVIEW",
    label: "Pending Review",
    customerMessage:
      "Your payment is being verified. Please wait for confirmation.",
    tone: "orange",
  },
  APPROVED: {
    id: "APPROVED",
    label: "Approved",
    customerMessage: "Payment confirmed! Your order has been accepted.",
    tone: "green",
  },
  REJECTED: {
    id: "REJECTED",
    label: "Rejected",
    customerMessage:
      "We could not verify your payment. Please check your transfer and upload the correct receipt.",
    tone: "red",
  },
  RECHECK_REQUIRED: {
    id: "RECHECK_REQUIRED",
    label: "Recheck Required",
    customerMessage:
      "We have not received your payment yet. Please check your bank transaction status. If you have already been charged, do not send another payment. Contact the restaurant for assistance.",
    tone: "amber",
  },
  CANCELLED: {
    id: "CANCELLED",
    label: "Cancelled",
    customerMessage: "This order and payment request were cancelled.",
    tone: "muted",
  },
};

export const REJECTION_REASONS = [
  { id: "amount_mismatch", label: "Transfer amount does not match order total" },
  { id: "unreadable_receipt", label: "Receipt image is blurry or unreadable" },
  { id: "funds_not_received", label: "Transfer not found in restaurant bank account" },
  { id: "duplicate_receipt", label: "Duplicate receipt already submitted" },
  { id: "wrong_recipient", label: "Payment sent to incorrect recipient" },
  { id: "other", label: "Other verification issue" },
];

export const ALLOWED_RECEIPT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export const ALLOWED_RECEIPT_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

export const MAX_RECEIPT_SIZE_BYTES = 8 * 1024 * 1024; // 8MB

/**
 * Default unconfigured payment destination settings.
 * Real bank / transfer details MUST be configured by the restaurant owner
 * via the Admin Panel (`payment_settings` table in Supabase).
 */
export const DEFAULT_PAYMENT_SETTINGS = {
  isConfigured: false,
  methodLabel: "Manual Bank Transfer (Not Yet Configured)",
  recipientName: "Set recipient name in Admin Panel",
  destinationDetails: "Configured by restaurant owner in Phase 5",
  instructions:
    "Include your unique Order ID in the transfer memo, then upload a clear, readable screenshot or photo of your completed transfer receipt.",
  updatedAt: null,
};

/**
 * Validate receipt file client-side before sending to server validation endpoint.
 */
export function validateReceiptFileClient(file) {
  if (!file) {
    return { valid: false, error: "Please upload a payment receipt image." };
  }
  const mime = String(file.type || "").toLowerCase();
  const name = String(file.name || "").toLowerCase();
  const hasAllowedMime = ALLOWED_RECEIPT_TYPES.includes(mime);
  const hasAllowedExt = ALLOWED_RECEIPT_EXTENSIONS.some((ext) =>
    name.endsWith(ext)
  );
  if (!hasAllowedMime && !hasAllowedExt) {
    return {
      valid: false,
      error: "Only JPG, JPEG, PNG, and WEBP receipt images are allowed.",
    };
  }
  if (file.size === 0) {
    return { valid: false, error: "The selected file is empty." };
  }
  if (file.size > MAX_RECEIPT_SIZE_BYTES) {
    return {
      valid: false,
      error: "Receipt file exceeds the 8MB maximum size limit.",
    };
  }
  return { valid: true, error: null };
}

/**
 * Format file size cleanly for UI display.
 */
export function formatBytes(bytes = 0) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Compute SHA-256 fingerprint in the browser (Web Crypto API) when available,
 * used alongside server-side hashing to flag duplicate receipt submissions.
 */
export async function computeFileSha256Browser(file) {
  if (typeof window === "undefined" || !window.crypto?.subtle || !file) {
    return null;
  }
  try {
    const buffer = await file.arrayBuffer();
    const digest = await window.crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return null;
  }
}
