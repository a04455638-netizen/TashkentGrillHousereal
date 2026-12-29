import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/admin/auth";
import { validateTelegramInitData } from "@/lib/telegramAuth";
import { clampQuantity, formatUSD, isValidUSPhone } from "@/lib/format";
import { sha256Buffer } from "@/lib/telegramPaymentBot";
import { dispatchReceiptPhotoToAdminBot } from "@/lib/telegram/paymentAdminDispatch";
import { sendCustomerNotification } from "@/lib/telegram/notifications";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { safePublicError } from "@/lib/security/errors";
import {
  generateTestReceiptPngBuffer,
  getPaymentTestModeConfig,
  isAuthorizedTester,
} from "@/lib/testMode";
import { getServerOrderingAvailability } from "@/lib/availabilityServer";
import {
  getAvailabilityBlockedMessage,
  parseAvailabilityErrorReason,
} from "@/lib/availability";

/**
 * TEST PAYMENT MODE — Simulate a pickup order + watermarked test receipt
 * and dispatch it to the authorized Admin Telegram Bot (`@TashkentGrillAdminBot`).
 *
 * Strict security guarantees:
 * - Only works when Owner enabled `payment_settings.test_mode_enabled = true`.
 * - Strictly restricted to authorized testers (web admin OR verified Telegram tester ID).
 * - Always marks `orders.is_test = true`, `payments.is_test = true`, `payment_receipts.is_test = true`.
 * - Never charges real money, never sends to real kitchen, excluded from real revenue/analytics.
 * - Pickup only (rejects delivery).
 */
export async function POST(request) {
  const rl = checkRateLimit(request, { keyPrefix: "simulate-payment", limit: 10, windowMs: 60_000 });
  if (!rl.allowed) return rl.response;

  try {
    const body = await request.json();
    const config = await getPaymentTestModeConfig();
    if (!config.enabled) {
      return NextResponse.json(
        { ok: false, error: "Test Payment Mode is currently disabled." },
        { status: 403 }
      );
    }

    const adminSession = await getAdminSession().catch(() => null);
    let telegramUser = null;
    const initData = String(body?.telegramInitData || "").trim();
    if (initData && process.env.TELEGRAM_CUSTOMER_BOT_TOKEN) {
      const check = validateTelegramInitData(initData, process.env.TELEGRAM_CUSTOMER_BOT_TOKEN);
      if (check.valid && check.user?.id) telegramUser = check.user;
    }

    if (!isAuthorizedTester({ config, adminSession, telegramUser })) {
      return NextResponse.json(
        {
          ok: false,
          error: "Test Payment Mode is restricted to authorized testers only.",
        },
        { status: 403 }
      );
    }

    const admin = createAdminSupabaseClient();
    const testerLabel =
      adminSession?.user?.email ||
      (telegramUser?.username ? `@${telegramUser.username}` : `TG:${telegramUser?.id || "tester"}`);

    let orderRow = null;
    let orderAccessToken = String(body?.orderAccessToken || "").trim();

    // Reuse existing test order (verify ownership before attaching a new test receipt)
    const existingOrderNumber = String(body?.existingOrderNumber || "").trim();
    if (existingOrderNumber) {
      const { data: existing, error: existErr } = await admin
        .from("orders")
        .select("id, order_number, customer_id, order_access_token_hash, contact_name, contact_phone, total_cents, status, payment_status, is_test, order_items(product_name_snapshot, quantity)")
        .eq("order_number", existingOrderNumber)
        .maybeSingle();
      if (existErr || !existing) {
        return NextResponse.json({ ok: false, error: "Test order not found in database." }, { status: 404 });
      }
      if (!existing.is_test) {
        return NextResponse.json({ ok: false, error: "Cannot simulate payment on a real order." }, { status: 400 });
      }
      if (existing.payment_status === "APPROVED" || existing.status === "completed") {
        return NextResponse.json(
          { ok: false, error: "Test payment is already approved. Duplicate submissions are blocked." },
          { status: 409 }
        );
      }
      if (existing.payment_status === "CANCELLED" || existing.status === "cancelled") {
        return NextResponse.json(
          { ok: false, error: "Cannot simulate payment on a cancelled order." },
          { status: 409 }
        );
      }
      let ownerOk = Boolean(adminSession?.admin?.is_active);
      if (!ownerOk && orderAccessToken && existing.order_access_token_hash) {
        const hash = crypto.createHash("sha256").update(orderAccessToken).digest("hex");
        const a = Buffer.from(hash, "utf8");
        const b = Buffer.from(existing.order_access_token_hash, "utf8");
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) ownerOk = true;
      }
      if (!ownerOk && telegramUser?.id && existing.customer_id) {
        const { data: cust } = await admin
          .from("customers")
          .select("id")
          .eq("id", existing.customer_id)
          .eq("telegram_user_id", telegramUser.id)
          .maybeSingle();
        if (cust) ownerOk = true;
      }
      if (!ownerOk) {
        return NextResponse.json({ ok: false, error: "Unauthorized to reuse this test order." }, { status: 403 });
      }
      orderRow = existing;
    }

    // Create a brand new isolated TEST pickup order (blocked when paused/closed/pickup disabled!)
    if (!orderRow) {
      const availability = await getServerOrderingAvailability();
      const locale = String(body?.locale || "en").toLowerCase().slice(0, 2);
      if (!availability.canOrder) {
        return NextResponse.json(
          {
            ok: false,
            code: availability.reason || "paused",
            error: getAvailabilityBlockedMessage(availability.reason || "paused", locale),
            availability,
          },
          { status: 409 }
        );
      }

      const contactName = String(body?.contact?.fullName || "").trim();
      const contactPhone = String(body?.contact?.phone || "").trim();
      if (contactName.length < 2) {
        return NextResponse.json({ ok: false, error: "Full name is required." }, { status: 400 });
      }
      if (!isValidUSPhone(contactPhone)) {
        return NextResponse.json(
          { ok: false, error: "Valid 10-digit US phone number is required." },
          { status: 400 }
        );
      }

      const rawItems = Array.isArray(body?.items) ? body.items : [];
      if (rawItems.length === 0) {
        return NextResponse.json({ ok: false, error: "Order must contain at least one item." }, { status: 400 });
      }
      const sanitizedItems = rawItems.map((entry) => ({
        product_id: String(entry?.id || entry?.product_id || "").trim(),
        quantity: clampQuantity(entry?.quantity, 1, 99),
        special_instructions: String(entry?.specialInstructions || "").trim().slice(0, 240),
      }));

      // Link verified Telegram customer if present
      let customerId = null;
      if (telegramUser?.id) {
        const { data: cust, error: custErr } = await admin
          .from("customers")
          .upsert(
            {
              telegram_user_id: telegramUser.id,
              telegram_username: telegramUser.username || null,
              full_name: contactName,
              phone: contactPhone,
            },
            { onConflict: "telegram_user_id" }
          )
          .select("id")
          .maybeSingle();
        if (custErr) {
          return NextResponse.json(
            { ok: false, error: "Could not link customer profile in database." },
            { status: 500 }
          );
        }
        customerId = cust?.id || null;
      }

      const idempotencyKey = body?.idempotencyKey
        ? `test-${String(body.idempotencyKey).slice(0, 100)}`
        : `test-${Date.now()}-${crypto.randomBytes(6).toString("hex")}`;

      // Atomically create order + payment with `is_test = true` from creation
      const { data: created, error: createErr } = await admin.rpc("create_order_with_mode_atomic", {
        p_idempotency_key: idempotencyKey,
        p_customer_id: customerId,
        p_fulfillment_type: "pickup",
        p_contact_name: `[TEST] ${contactName}`,
        p_contact_phone: contactPhone,
        p_delivery_address: null,
        p_requested_time: body?.requestedTime ? String(body.requestedTime).trim() : "ASAP Pickup",
        p_notes: `[TEST ORDER] ${String(body?.notes || "").trim()}`.slice(0, 300),
        p_items: sanitizedItems,
        p_is_test: true,
      });

      if (createErr || !created?.order_id) {
        const availReason = parseAvailabilityErrorReason(createErr?.message);
        if (availReason) {
          return NextResponse.json(
            {
              ok: false,
              code: availReason,
              error: getAvailabilityBlockedMessage(
                availReason,
                String(body?.locale || "en").toLowerCase().slice(0, 2)
              ),
            },
            { status: 409 }
          );
        }
        const missingRpcOrExt = createErr?.code === "42883" || createErr?.code === "PGRST202";
        const isBusinessError =
          createErr?.code === "P0001" &&
          /(unavailable|sold out|price|verified|pickup|delivery|empty|quantity|product)/i.test(
            createErr?.message || ""
          );
        return NextResponse.json(
          {
            ok: false,
            error: missingRpcOrExt
              ? "Database order function needs migration 0006 applied."
              : isBusinessError
              ? createErr.message
              : safePublicError(createErr, "Could not create test order."),
          },
          { status: missingRpcOrExt ? 500 : 400 }
        );
      }

      orderAccessToken = created.order_access_token || "";

      const { data: fullOrder, error: readErr } = await admin
        .from("orders")
        .select("id, order_number, customer_id, contact_name, contact_phone, total_cents, is_test, order_items(product_name_snapshot, quantity)")
        .eq("id", created.order_id)
        .single();

      if (readErr || !fullOrder || !fullOrder.is_test) {
        return NextResponse.json(
          { ok: false, error: "Could not verify isolated test order in database." },
          { status: 500 }
        );
      }
      orderRow = fullOrder;
    }

    // Generate watermarked TEST RECEIPT PNG image buffer
    const nowIso = new Date().toISOString();
    const receiptBuffer = await generateTestReceiptPngBuffer({
      orderNumber: orderRow.order_number,
      amountFormatted: formatUSD(orderRow.total_cents) || "$0.00",
      testerLabel,
      timestamp: nowIso,
    });
    const sha256Hash = sha256Buffer(receiptBuffer);
    const storagePath = `test/${orderRow.order_number}/${Date.now()}-${sha256Hash.slice(0, 12)}.png`;

    const { error: uploadErr } = await admin.storage
      .from("payment-receipts")
      .upload(storagePath, receiptBuffer, {
        contentType: "image/png",
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json({ ok: false, error: "Failed to store test receipt." }, { status: 500 });
    }

    const { data: submission, error: rpcErr } = await admin.rpc(
      "record_receipt_submission_atomic",
      {
        p_order_number: orderRow.order_number,
        p_owner_verified: true,
        p_storage_path: storagePath,
        p_mime_type: "image/png",
        p_file_size_bytes: receiptBuffer.length,
        p_sha256_hash: sha256Hash,
        p_uploaded_by: orderRow.customer_id || null,
      }
    );

    if (rpcErr) {
      await admin.storage.from("payment-receipts").remove([storagePath]);
      return NextResponse.json({ ok: false, error: rpcErr.message }, { status: 400 });
    }

    // Mark receipt as test
    await admin
      .from("payment_receipts")
      .update({ is_test: true })
      .eq("id", submission.receipt_id);

    // Send watermarked TEST receipt photo to Bot 2 (@TashkentGrillAdminBot)
    const botDispatch = await dispatchReceiptPhotoToAdminBot({
      orderUuid: orderRow.id,
      orderNumber: orderRow.order_number,
      submissionId: submission.submission_id,
      customerName: orderRow.contact_name,
      customerPhone: orderRow.contact_phone,
      amountCents: orderRow.total_cents,
      fulfillmentType: "pickup",
      items: orderRow.order_items || [],
      buffer: receiptBuffer,
      mimeType: "image/png",
      ext: "png",
      duplicateWarning: submission.duplicate_flagged,
      submittedAt: nowIso,
      isTest: true,
    });

    // Notify customer via Bot 1 (clearly labeled [TEST])
    await sendCustomerNotification({
      orderId: orderRow.id,
      orderNumber: orderRow.order_number,
      customerId: orderRow.customer_id,
      eventType: "receipt_received",
      params: { amountFormatted: formatUSD(orderRow.total_cents) || "$0.00", isTest: true },
    });

    return NextResponse.json({
      ok: true,
      isTest: true,
      orderId: orderRow.id,
      orderNumber: orderRow.order_number,
      orderAccessToken,
      amountCents: orderRow.total_cents,
      submissionId: submission.submission_id,
      adminBotDispatched: Boolean(botDispatch.sent),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: safePublicError(err, "Unable to simulate test payment.") },
      { status: 500 }
    );
  }
}
