import { NextResponse } from "next/server";
import { clampQuantity, isValidUSPhone, isValidUSZip } from "@/lib/format";
import { isSupabaseAdminConfigured } from "@/lib/supabase/config";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { validateTelegramInitData } from "@/lib/telegramAuth";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { safePublicError } from "@/lib/security/errors";

/**
 * Server-Side Atomic Order Creation API.
 *
 * Security guarantees:
 * - Validates customer fields, US phone/ZIP, and quantities on the server.
 * - Never trusts client-supplied prices or totals.
 * - When Supabase is configured, calls `create_order_atomic` RPC which:
 *     1. Enforces `idempotency_key` to prevent duplicate orders.
 *     2. Recalculates every price straight from `public.products`.
 *     3. Rejects unavailable or unverified-price products.
 *     4. Atomically inserts `orders`, `order_items`, `payments`,
 *        `order_status_history`, and `payment_audit_logs`.
 * - When Supabase is NOT configured yet, returns honest `mode: "demo"`,
 *   `connected: false` (never claiming a real order was stored).
 */
export async function POST(request) {
  const rl = checkRateLimit(request, { keyPrefix: "orders", limit: 10, windowMs: 60_000 });
  if (!rl.allowed) return rl.response;

  try {
    const body = await request.json();
    const fulfillmentType =
      body?.fulfillmentType === "delivery" ? "delivery" : "pickup";
    const contactName = String(body?.contact?.fullName || "").trim();
    const contactPhone = String(body?.contact?.phone || "").trim();
    const deliveryAddress = body?.deliveryAddress || null;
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

    if (fulfillmentType === "delivery") {
      if (
        !deliveryAddress?.street?.trim() ||
        !deliveryAddress?.city?.trim() ||
        !isValidUSZip(deliveryAddress?.zip)
      ) {
        return NextResponse.json(
          { ok: false, error: "Valid US delivery address and ZIP code are required." },
          { status: 400 }
        );
      }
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
          connected: false,
          mode: "demo",
          message:
            "Supabase is not connected yet. Configure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before creating live database orders.",
        },
        { status: 503 }
      );
    }

    const admin = createAdminSupabaseClient();

    // Optionally link verified Telegram Mini App customer (never trust unverified IDs)
    let verifiedCustomerId = null;
    const telegramInitData = body?.telegramInitData ? String(body.telegramInitData).trim() : "";
    if (telegramInitData && process.env.TELEGRAM_CUSTOMER_BOT_TOKEN) {
      const check = validateTelegramInitData(
        telegramInitData,
        process.env.TELEGRAM_CUSTOMER_BOT_TOKEN
      );
      if (check.valid && check.user?.id) {
        const { data: cust } = await admin
          .from("customers")
          .upsert(
            {
              telegram_user_id: check.user.id,
              telegram_username: check.user.username || null,
              full_name: contactName,
              phone: contactPhone,
            },
            { onConflict: "telegram_user_id" }
          )
          .select("id")
          .maybeSingle();
        verifiedCustomerId = cust?.id || null;
      }
    }

    const { data, error } = await admin.rpc("create_order_atomic", {
      p_idempotency_key: idempotencyKey,
      p_customer_id: verifiedCustomerId,
      p_fulfillment_type: fulfillmentType,
      p_contact_name: contactName,
      p_contact_phone: contactPhone,
      p_delivery_address: fulfillmentType === "delivery" ? deliveryAddress : null,
      p_requested_time: requestedTime,
      p_notes: notes,
      p_items: sanitizedItems,
    });

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true, mode: "live", connected: true, data });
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
