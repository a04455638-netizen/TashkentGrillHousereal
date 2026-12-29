import crypto from "crypto";
import { NextResponse } from "next/server";
import { MAX_RECEIPT_SIZE_BYTES } from "@/lib/payments";
import {
  detectImageMimeFromMagicBytes,
  sha256Buffer,
  sendReceiptToPaymentAdminBot,
} from "@/lib/telegramPaymentBot";
import { dispatchReceiptPhotoToAdminBot } from "@/lib/telegram/paymentAdminDispatch";
import { sendCustomerNotification } from "@/lib/telegram/notifications";
import { formatUSD } from "@/lib/format";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { safePublicError } from "@/lib/security/errors";
import { validateTelegramInitData } from "@/lib/telegramAuth";
import { isSupabaseAdminConfigured } from "@/lib/supabase/config";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";

/**
 * Server-Side Payment Receipt Upload & Validation API.
 *
 * Supports:
 * 1. Guest checkout customers (verified via opaque `orderAccessToken` SHA-256 hash)
 * 2. Telegram Mini App customers (verified via HMAC-SHA256 `telegramInitData`)
 * 3. Authenticated Supabase customers (verified via `auth.uid()` -> `customers`)
 *
 * Validates:
 * - File presence, <= 8MB size, genuine binary signature (JPG/JPEG/PNG/WEBP)
 * - SHA-256 fingerprint for duplicate detection
 * - Private storage upload to `payment-receipts` bucket (never public!)
 * - Atomic DB commit via `record_receipt_submission_atomic` RPC
 */
export async function POST(request) {
  const rl = checkRateLimit(request, { keyPrefix: "receipt-upload", limit: 8, windowMs: 60_000 });
  if (!rl.allowed) return rl.response;

  try {
    const formData = await request.formData();
    const orderId = String(formData.get("orderId") || "").trim();
    const paymentId = String(formData.get("paymentId") || "").trim();
    const orderAccessToken = String(formData.get("orderAccessToken") || "").trim();
    const telegramInitData = String(formData.get("telegramInitData") || "").trim();
    const file = formData.get("receipt");

    if (!orderId) {
      return NextResponse.json(
        { ok: false, error: "Missing orderId." },
        { status: 400 }
      );
    }

    if (!file || typeof file.arrayBuffer !== "function") {
      return NextResponse.json(
        { ok: false, error: "Payment receipt image is required." },
        { status: 400 }
      );
    }

    if (file.size <= 0) {
      return NextResponse.json(
        { ok: false, error: "Uploaded file is empty." },
        { status: 400 }
      );
    }

    if (file.size > MAX_RECEIPT_SIZE_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Receipt exceeds the 8MB maximum file size." },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detectedMime = detectImageMimeFromMagicBytes(buffer);
    if (!detectedMime) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Invalid image file content. Upload a genuine JPG, JPEG, PNG, or WEBP receipt image.",
        },
        { status: 400 }
      );
    }

    const sha256Hash = sha256Buffer(buffer);
    const ext =
      detectedMime === "image/png"
        ? "png"
        : detectedMime === "image/webp"
        ? "webp"
        : "jpg";

    // Demo mode before live Supabase tables are created
    if (!isSupabaseAdminConfigured()) {
      const botDispatch = await sendReceiptToPaymentAdminBot({
        orderId,
        submissionId: "PENDING_PERSISTENCE",
        customerName: String(formData.get("customerName") || "Customer"),
        expectedAmountCents: Number(formData.get("amountCents") || 0),
        submittedAt: new Date().toISOString(),
        paymentStatus: "PENDING_REVIEW",
      });

      return NextResponse.json({
        ok: true,
        mode: "demo",
        orderId,
        paymentId: paymentId || null,
        verifiedMimeType: detectedMime,
        fileSizeBytes: buffer.length,
        sha256Hash,
        storagePathPreview: `payment-receipts/demo/${orderId}/${sha256Hash.slice(0, 12)}.${ext}`,
        adminBotStatus: botDispatch.mode,
        message:
          "Receipt binary validated successfully (demo mode — not stored on server or sent to real bank/kitchen).",
      });
    }

    // ─── Live Supabase path: verify ownership BEFORE writing anything ─────────
    const admin = createAdminSupabaseClient();
    const { data: orderRow, error: orderErr } = await admin
      .from("orders")
      .select("id, order_number, customer_id, order_access_token_hash, contact_name, contact_phone, fulfillment_type, total_cents, status, payment_status, is_test, order_items(product_name_snapshot, quantity)")
      .eq("order_number", orderId)
      .maybeSingle();

    if (orderErr || !orderRow) {
      return NextResponse.json(
        { ok: false, error: "Order not found." },
        { status: 404 }
      );
    }

    // Block duplicate payment/receipt submissions BEFORE touching Storage
    if (orderRow.payment_status === "APPROVED" || orderRow.status === "completed") {
      return NextResponse.json(
        {
          ok: false,
          error: "Payment for this order is already approved. Duplicate payment submissions are blocked.",
        },
        { status: 409 }
      );
    }
    if (orderRow.payment_status === "CANCELLED" || orderRow.status === "cancelled") {
      return NextResponse.json(
        { ok: false, error: "Cannot submit payment for a cancelled order." },
        { status: 409 }
      );
    }

    let ownerVerified = false;
    let uploadedByCustomerId = null;

    // 1. Check Supabase authenticated user ownership
    const userClient = await createServerSupabaseClient();
    if (userClient && orderRow.customer_id) {
      const {
        data: { user },
      } = await userClient.auth.getUser();
      if (user) {
        const { data: cust } = await admin
          .from("customers")
          .select("id")
          .eq("id", orderRow.customer_id)
          .eq("auth_user_id", user.id)
          .maybeSingle();
        if (cust) {
          ownerVerified = true;
          uploadedByCustomerId = cust.id;
        }
      }
    }

    // 2. Check guest order access token (constant-time SHA-256 comparison)
    if (!ownerVerified && orderAccessToken && orderRow.order_access_token_hash) {
      const providedHash = crypto
        .createHash("sha256")
        .update(orderAccessToken)
        .digest("hex");
      const a = Buffer.from(providedHash, "utf8");
      const b = Buffer.from(orderRow.order_access_token_hash, "utf8");
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        ownerVerified = true;
      }
    }

    // 3. Check signed Telegram Mini App initData ownership
    if (
      !ownerVerified &&
      telegramInitData &&
      orderRow.customer_id &&
      process.env.TELEGRAM_CUSTOMER_BOT_TOKEN
    ) {
      const verified = validateTelegramInitData(
        telegramInitData,
        process.env.TELEGRAM_CUSTOMER_BOT_TOKEN
      );
      if (verified.valid && verified.user?.id) {
        const { data: cust } = await admin
          .from("customers")
          .select("id")
          .eq("id", orderRow.customer_id)
          .eq("telegram_user_id", verified.user.id)
          .maybeSingle();
        if (cust) {
          ownerVerified = true;
          uploadedByCustomerId = cust.id;
        }
      }
    }

    if (!ownerVerified) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Unauthorized: verify order ownership via order access token, signed Telegram session, or login.",
        },
        { status: 403 }
      );
    }

    const storagePrefix = uploadedByCustomerId || "guest";
    const storagePath = `${storagePrefix}/${orderRow.order_number}/${Date.now()}-${sha256Hash.slice(0, 12)}.${ext}`;

    const { error: uploadErr } = await admin.storage
      .from("payment-receipts")
      .upload(storagePath, buffer, {
        contentType: detectedMime,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        { ok: false, error: safePublicError(uploadErr, "Receipt upload failed. Please try again.") },
        { status: 500 }
      );
    }

    const { data: submission, error: rpcErr } = await admin.rpc(
      "record_receipt_submission_atomic",
      {
        p_order_number: orderRow.order_number,
        p_owner_verified: true,
        p_storage_path: storagePath,
        p_mime_type: detectedMime,
        p_file_size_bytes: buffer.length,
        p_sha256_hash: sha256Hash,
        p_uploaded_by: uploadedByCustomerId,
      }
    );

    if (rpcErr) {
      // Clean up orphaned object if DB commit fails
      await admin.storage.from("payment-receipts").remove([storagePath]);
      return NextResponse.json(
        { ok: false, error: safePublicError(rpcErr, "Could not save receipt submission. Please try again.") },
        { status: 400 }
      );
    }

    const botDispatch = await dispatchReceiptPhotoToAdminBot({
      orderUuid: orderRow.id,
      orderNumber: orderRow.order_number,
      submissionId: submission.submission_id,
      customerName: orderRow.contact_name,
      customerPhone: orderRow.contact_phone,
      amountCents: orderRow.total_cents,
      fulfillmentType: orderRow.fulfillment_type || "pickup",
      items: orderRow.order_items || [],
      buffer,
      mimeType: detectedMime,
      ext,
      duplicateWarning: submission.duplicate_flagged,
      submittedAt: new Date().toISOString(),
      isTest: Boolean(orderRow.is_test),
    });

    // Notify customer (in-app + Telegram Bot 1 if linked)
    await sendCustomerNotification({
      orderId: orderRow.id,
      orderNumber: orderRow.order_number,
      customerId: orderRow.customer_id,
      eventType: "receipt_received",
      params: { amountFormatted: formatUSD(orderRow.total_cents) || "$0.00", isTest: Boolean(orderRow.is_test) },
    });
    await sendCustomerNotification({
      orderId: orderRow.id,
      orderNumber: orderRow.order_number,
      customerId: orderRow.customer_id,
      eventType: "payment_under_review",
      params: { isTest: Boolean(orderRow.is_test) },
    });

    return NextResponse.json({
      ok: true,
      mode: "live",
      verifiedMimeType: detectedMime,
      fileSizeBytes: buffer.length,
      sha256Hash,
      submission,
      adminBotStatus: botDispatch.sent ? "sent" : "failed",
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: safePublicError(error, "Unable to upload receipt right now. Please try again."),
      },
      { status: 500 }
    );
  }
}
