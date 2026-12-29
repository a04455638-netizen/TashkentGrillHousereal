import { NextResponse } from "next/server";
import { clampQuantity, isValidUSPhone } from "@/lib/format";
import { isSupabaseAdminConfigured } from "@/lib/supabase/config";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/admin/auth";
import { validateTelegramInitData } from "@/lib/telegramAuth";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { safePublicError } from "@/lib/security/errors";
import { getPaymentTestModeConfig, isAuthorizedTester } from "@/lib/testMode";
import { getServerOrderingAvailability } from "@/lib/availabilityServer";
import {
  getAvailabilityBlockedMessage,
  parseAvailabilityErrorReason,
} from "@/lib/availability";

/**
 * Server-Side Atomic Pickup Order Creation API (LIVE Supabase ONLY).
 *
 * Security & Integrity Guarantees:
 * - Never returns fake/demo order IDs.
 * - Pickup only: rejects any delivery request with 400.
 * - Never trusts client-supplied prices, totals, order numbers, or `is_test`.
 * - Uses `create_order_atomic` RPC (DB recalculates every price + idempotency).
 * - If real payments are not configured yet (`is_configured = false`):
 *     - When `test_mode_enabled = true` AND requester is an authorized tester,
 *       atomically tags the real DB order & payment with `is_test = true`.
 *     - Otherwise returns 403 clearly explaining ordering is restricted.
 */
export async function POST(request) {
  const rl = checkRateLimit(request, { keyPrefix: "orders", limit: 10, windowMs: 60_000 });
  if (!rl.allowed) return rl.response;

  try {
    const body = await request.json();
    const requestedFulfillment = String(body?.fulfillmentType || "pickup").trim().toLowerCase();
    if (requestedFulfillment && requestedFulfillment !== "pickup") {
      return NextResponse.json(
        { ok: false, error: "Pickup only. Delivery service is not available." },
        { status: 400 }
      );
    }

    const contactName = String(body?.contact?.fullName || "").trim();
    const contactPhone = String(body?.contact?.phone || "").trim();
    const requestedTime = body?.requestedTime ? String(body.requestedTime).trim() : null;
    const notes = body?.notes ? String(body.notes).trim().slice(0, 300) : null;
    const idempotencyKey = body?.idempotencyKey
      ? String(body.idempotencyKey).trim().slice(0, 128)
      : null;

    if (contactName.length < 2) {
      return NextResponse.json(
        { ok: false, error: "Full name is required." },
        { status: 400 }
      );
    }

    if (!isValidUSPhone(contactPhone)) {
      return NextResponse.json(
        { ok: false, error: "Valid 10-digit US phone number is required." },
        { status: 400 }
      );
    }

    const rawItems = Array.isArray(body?.items) ? body.items : [];
    if (rawItems.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Order must contain at least one item." },
        { status: 400 }
      );
    }

    // Strip any client-supplied prices; send only product_id, quantity, special_instructions
    const sanitizedItems = rawItems.map((entry) => ({
      product_id: String(entry?.id || entry?.product_id || "").trim(),
      quantity: clampQuantity(entry?.quantity, 1, 99),
      special_instructions: String(entry?.specialInstructions || "")
        .trim()
        .slice(0, 240),
    }));

    if (sanitizedItems.some((item) => !item.product_id)) {
      return NextResponse.json(
        { ok: false, error: "Invalid product identifier in order." },
        { status: 400 }
      );
    }

    if (!isSupabaseAdminConfigured()) {
      return NextResponse.json(
        {
          ok: false,
          error: "Database is temporarily unavailable. Your bag is saved — please try again shortly.",
        },
        { status: 503 }
      );
    }

    const admin = createAdminSupabaseClient();

    // Enforce global ordering availability for BOTH real and test orders BEFORE creating anything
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

    // Verify Telegram Mini App identity server-side (never trust unverified client IDs)
    let telegramUser = null;
    const telegramInitData = body?.telegramInitData ? String(body.telegramInitData).trim() : "";
    if (telegramInitData && process.env.TELEGRAM_CUSTOMER_BOT_TOKEN) {
      const check = validateTelegramInitData(
        telegramInitData,
        process.env.TELEGRAM_CUSTOMER_BOT_TOKEN
      );
      if (check.valid && check.user?.id) {
        telegramUser = check.user;
      }
    }

    // Determine real vs TEST mode strictly from server-side owner settings
    const testConfig = await getPaymentTestModeConfig();
    const adminSession = await getAdminSession().catch(() => null);
    const isTester = isAuthorizedTester({ config: testConfig, adminSession, telegramUser });

    let isTestOrder = false;
    if (!testConfig.isConfigured) {
      if (testConfig.enabled && isTester) {
        isTestOrder = true;
      } else if (testConfig.enabled) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Ordering is currently in Test Mode for authorized testers only. Real payments are not enabled yet.",
          },
          { status: 403 }
        );
      } else {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Payment details have not been configured yet by the restaurant owner. Please check back soon.",
          },
          { status: 503 }
        );
      }
    }

    // Link verified Telegram customer record when present
    let verifiedCustomerId = null;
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
          {
            ok: false,
            error: "Could not link customer profile in database. Your bag is saved — please try again.",
          },
          { status: 500 }
        );
      }
      verifiedCustomerId = cust?.id || null;
    }

    // Create order + order_items + payment + audit logs atomically with `is_test` set AT INSERT TIME
    const { data, error } = await admin.rpc("create_order_with_mode_atomic", {
      p_idempotency_key: idempotencyKey,
      p_customer_id: verifiedCustomerId,
      p_fulfillment_type: "pickup",
      p_contact_name: isTestOrder ? `[TEST] ${contactName}` : contactName,
      p_contact_phone: contactPhone,
      p_delivery_address: null,
      p_requested_time: requestedTime,
      p_notes: isTestOrder ? `[TEST ORDER] ${notes || ""}`.trim().slice(0, 300) : notes,
      p_items: sanitizedItems,
      p_is_test: isTestOrder,
    });

    if (error || !data?.order_id || !data?.order_number) {
      const availReason = parseAvailabilityErrorReason(error?.message);
      if (availReason) {
        return NextResponse.json(
          {
            ok: false,
            code: availReason,
            error: getAvailabilityBlockedMessage(availReason, locale),
          },
          { status: 409 }
        );
      }
      const missingRpcOrExt = error?.code === "42883" || error?.code === "PGRST202";
      const isBusinessError =
        error?.code === "P0001" &&
        /(unavailable|sold out|price|verified|pickup|delivery|empty|quantity|product)/i.test(
          error?.message || ""
        );
      return NextResponse.json(
        {
          ok: false,
          error: missingRpcOrExt
            ? "Database order function needs migration 0006 applied. Your bag is preserved."
            : isBusinessError
            ? error.message
            : safePublicError(error, "Failed to save order to database. Your bag is preserved."),
        },
        { status: missingRpcOrExt ? 500 : 400 }
      );
    }

    // Defense-in-depth: confirm database row isolation flag matches server-determined mode
    if (Boolean(data.is_test) !== isTestOrder) {
      return NextResponse.json(
        { ok: false, error: "Order isolation check failed. Please retry." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      mode: isTestOrder ? "test" : "live",
      isTest: isTestOrder,
      connected: true,
      data: {
        ...data,
        is_test: isTestOrder,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: safePublicError(error, "Unable to process order right now. Your bag is saved."),
      },
      { status: 500 }
    );
  }
}
