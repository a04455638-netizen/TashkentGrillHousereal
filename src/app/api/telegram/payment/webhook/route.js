import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import {
  isAuthorizedPaymentAdmin,
  verifyTelegramWebhookSecret,
} from "@/lib/telegramPaymentBot";
import { executePaymentReview } from "@/lib/admin/paymentReviewService";
import { claimTelegramUpdate } from "@/lib/telegram/idempotency";
import {
  answerTelegramCallback,
  editTelegramMessageCaption,
  sendTelegramMessage,
} from "@/lib/telegram/botApi";
import {
  buildOrderActionKeyboard,
  sendCustomerNotification,
} from "@/lib/telegram/notifications";
import { buildAdminReviewKeyboard } from "@/lib/telegram/paymentAdminDispatch";
import { advanceOrderStatus } from "@/lib/telegram/orderAdminActions";
import { formatUSD } from "@/lib/format";
import {
  formatChicagoDateTime,
  isSameChicagoDay,
} from "@/lib/admin/timezone";

const REJECT_REASONS = [
  "Payment not received",
  "Incorrect amount",
  "Invalid receipt",
  "Unreadable receipt",
  "Duplicate receipt",
  "Other reason",
];

function adminHelpText() {
  return [
    "🔐 Tashkent Grill House — Admin Bot Commands",
    "",
    "/start — Welcome & quick status",
    "/pending — Payments waiting for review",
    "/orders — Active paid orders",
    "/payments — Recent payment submissions",
    "/today — Today's order & payment summary",
    "/revenue — Approved revenue summary",
    "/status — System & database check",
    "/help — Show this command list",
  ].join("\n");
}

function buildApproveConfirmKeyboard(submissionId) {
  return {
    inline_keyboard: [
      [
        {
          text: "✅ Yes, funds received",
          callback_data: `pa:ay:${submissionId}`,
        },
      ],
      [
        {
          text: "⬅️ Go back",
          callback_data: `pa:bk:${submissionId}`,
        },
      ],
    ],
  };
}

function buildRejectReasonKeyboard(submissionId) {
  return {
    inline_keyboard: [
      ...REJECT_REASONS.map((label, idx) => [
        { text: label, callback_data: `pa:rr:${idx}:${submissionId}` },
      ]),
      [{ text: "⬅️ Go back", callback_data: `pa:bk:${submissionId}` }],
    ],
  };
}

async function lookupPaymentBySubmission(submissionId) {
  const admin = createAdminSupabaseClient();
  if (!admin) return null;
  const { data: attempt } = await admin
    .from("payment_attempts")
    .select("submission_id, payment_id")
    .eq("submission_id", submissionId)
    .maybeSingle();
  if (!attempt) return null;

  const { data: payment } = await admin
    .from("payments")
    .select("*, orders(*, order_items(*))")
    .eq("id", attempt.payment_id)
    .maybeSingle();
  return payment || null;
}

/**
 * BOT 2 — Private Payment Admin Telegram Bot Webhook
 * Endpoint: POST /api/telegram/payment/webhook
 *
 * Strictly rejects unauthorized users & invalid webhook secrets.
 */
export async function POST(request) {
  const expectedSecret = process.env.TELEGRAM_PAYMENT_WEBHOOK_SECRET;
  const headerSecret = request.headers.get("x-telegram-bot-api-secret-token");
  const token = process.env.TELEGRAM_PAYMENT_BOT_TOKEN;

  if (!expectedSecret || !token) {
    return NextResponse.json(
      { ok: false, error: "Payment admin bot credentials not configured." },
      { status: 503 }
    );
  }

  if (!verifyTelegramWebhookSecret(headerSecret, expectedSecret)) {
    return NextResponse.json({ ok: false, error: "Invalid webhook secret." }, { status: 401 });
  }

  try {
    const update = await request.json();
    const isFresh = await claimTelegramUpdate(
      "payment",
      update?.update_id,
      update?.callback_query ? "callback" : "message"
    );
    if (!isFresh) {
      return NextResponse.json({ ok: true, duplicate: true });
    }

    // ─── Callback Queries (Strictly Authorized Admins Only) ───────────────────
    if (update?.callback_query) {
      const cb = update.callback_query;
      const fromId = cb.from?.id;
      const chatId = cb.message?.chat?.id;
      const messageId = cb.message?.message_id;
      const reviewer = `@${cb.from?.username || fromId}`;

      if (!isAuthorizedPaymentAdmin(fromId)) {
        await answerTelegramCallback(token, {
          callbackQueryId: cb.id,
          text: "Unauthorized: Admin access required.",
          showAlert: true,
        });
        return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
      }

      const data = String(cb.data || "");

      // 1. Step 1 of Approve -> ask for explicit confirmation (real funds vs simulated TEST)!
      if (data.startsWith("pa:ak:")) {
        const submissionId = data.slice(6);
        const payment = await lookupPaymentBySubmission(submissionId);
        const isTestOrder = Boolean(payment?.is_test || payment?.orders?.is_test);
        await answerTelegramCallback(token, { callbackQueryId: cb.id });
        if (chatId && messageId) {
          await editTelegramMessageCaption(token, {
            chatId,
            messageId,
            caption: isTestOrder
              ? `🧪 CONFIRM SIMULATED APPROVAL (${submissionId})\n\nNo real funds are required. Approving will mark this TEST order accepted and keep it BLOCKED from the real kitchen.`
              : `CONFIRM APPROVAL (${submissionId})\n\nHave you verified that the funds have actually arrived in the restaurant account?`,
            replyMarkup: isTestOrder
              ? {
                  inline_keyboard: [
                    [{ text: "🧪 Yes, approve simulated test", callback_data: `pa:ay:${submissionId}` }],
                    [{ text: "⬅️ Go back", callback_data: `pa:bk:${submissionId}` }],
                  ],
                }
              : buildApproveConfirmKeyboard(submissionId),
          });
        }
        return NextResponse.json({ ok: true });
      }

      // 2. Go back to review buttons
      if (data.startsWith("pa:bk:")) {
        const submissionId = data.slice(6);
        const payment = await lookupPaymentBySubmission(submissionId);
        await answerTelegramCallback(token, { callbackQueryId: cb.id });
        if (payment && chatId && messageId) {
          await editTelegramMessageCaption(token, {
            chatId,
            messageId,
            caption: `Order #${payment.orders?.order_number}\nSubmission: ${submissionId}\nAmount: ${formatUSD(payment.amount_cents)}\nStatus: ${payment.status}`,
            replyMarkup: buildAdminReviewKeyboard({
              orderUuid: payment.order_id,
              submissionId,
            }),
          });
        }
        return NextResponse.json({ ok: true });
      }

      // 3. Confirmed Approve -> call shared atomic payment review service!
      if (data.startsWith("pa:ay:")) {
        const submissionId = data.slice(6);
        const payment = await lookupPaymentBySubmission(submissionId);
        if (!payment) {
          await answerTelegramCallback(token, {
            callbackQueryId: cb.id,
            text: "Payment submission not found.",
            showAlert: true,
          });
          return NextResponse.json({ ok: true });
        }

        const result = await executePaymentReview({
          orderId: payment.order_id,
          submissionId,
          action: "approve",
          reviewer,
          actorType: "admin_telegram",
          confirmedFundsReceived: true,
        });

        if (!result.ok) {
          await answerTelegramCallback(token, {
            callbackQueryId: cb.id,
            text: result.error.slice(0, 180),
            showAlert: true,
          });
          return NextResponse.json({ ok: true });
        }

        await answerTelegramCallback(token, {
          callbackQueryId: cb.id,
          text: payment.orders?.is_test
            ? "TEST payment approved (blocked from real kitchen)!"
            : "Payment approved & dispatched to kitchen once!",
        });

        // Notify customer (in-app + Telegram Bot 1)
        await sendCustomerNotification({
          orderId: payment.order_id,
          orderNumber: payment.orders?.order_number,
          customerId: payment.orders?.customer_id,
          eventType: "payment_approved",
          params: {
            amountFormatted: formatUSD(payment.amount_cents) || "$0.00",
            fulfillmentType: "pickup",
            isTest: Boolean(payment.orders?.is_test),
          },
        });
        await sendCustomerNotification({
          orderId: payment.order_id,
          orderNumber: payment.orders?.order_number,
          customerId: payment.orders?.customer_id,
          eventType: "order_accepted",
          params: { fulfillmentType: "pickup", isTest: Boolean(payment.orders?.is_test) },
        });

        if (chatId && messageId) {
          const isTestOrder = Boolean(payment.orders?.is_test);
          await editTelegramMessageCaption(token, {
            chatId,
            messageId,
            caption: `${isTestOrder ? "🧪 [TEST] " : ""}✅ PAYMENT APPROVED\nOrder #${payment.orders?.order_number}\nAmount: ${formatUSD(payment.amount_cents)}${isTestOrder ? " (SIMULATED)" : ""}\nApproved by: ${reviewer}\nTime: ${formatChicagoDateTime(new Date().toISOString())}\n\n${isTestOrder ? "Test order — blocked from real kitchen & revenue." : "Order dispatched to kitchen once."}`,
            replyMarkup: buildOrderActionKeyboard({
              orderId: payment.order_id,
              status: "accepted",
            }),
          });
        }
        return NextResponse.json({ ok: true });
      }

      // 4. Reject reason picker
      if (data.startsWith("pa:rj:")) {
        const submissionId = data.slice(6);
        await answerTelegramCallback(token, { callbackQueryId: cb.id });
        if (chatId && messageId) {
          await editTelegramMessageCaption(token, {
            chatId,
            messageId,
            caption: `Select rejection reason for ${submissionId}:`,
            replyMarkup: buildRejectReasonKeyboard(submissionId),
          });
        }
        return NextResponse.json({ ok: true });
      }

      // 5. Reject confirmed with reason
      if (data.startsWith("pa:rr:")) {
        const parts = data.split(":");
        const reasonIdx = Number(parts[2]);
        const submissionId = parts.slice(3).join(":");
        const reason = REJECT_REASONS[reasonIdx] || "Other reason";
        const payment = await lookupPaymentBySubmission(submissionId);
        if (!payment) {
          await answerTelegramCallback(token, { callbackQueryId: cb.id, text: "Submission not found.", showAlert: true });
          return NextResponse.json({ ok: true });
        }

        const result = await executePaymentReview({
          orderId: payment.order_id,
          submissionId,
          action: "reject",
          reason,
          reviewer,
          actorType: "admin_telegram",
        });

        if (!result.ok) {
          await answerTelegramCallback(token, { callbackQueryId: cb.id, text: result.error.slice(0, 180), showAlert: true });
          return NextResponse.json({ ok: true });
        }

        await answerTelegramCallback(token, { callbackQueryId: cb.id, text: "Payment rejected." });
        await sendCustomerNotification({
          orderId: payment.order_id,
          orderNumber: payment.orders?.order_number,
          customerId: payment.orders?.customer_id,
          eventType: "payment_rejected",
          params: { reason, isTest: Boolean(payment.orders?.is_test) },
        });

        if (chatId && messageId) {
          await editTelegramMessageCaption(token, {
            chatId,
            messageId,
            caption: `❌ PAYMENT REJECTED\nOrder #${payment.orders?.order_number}\nReason: ${reason}\nReviewed by: ${reviewer}\nCustomer may re-upload receipt.`,
            replyMarkup: { inline_keyboard: [] },
          });
        }
        return NextResponse.json({ ok: true });
      }

      // 6. Request Recheck
      if (data.startsWith("pa:rc:")) {
        const submissionId = data.slice(6);
        const payment = await lookupPaymentBySubmission(submissionId);
        if (!payment) {
          await answerTelegramCallback(token, { callbackQueryId: cb.id, text: "Submission not found.", showAlert: true });
          return NextResponse.json({ ok: true });
        }

        const result = await executePaymentReview({
          orderId: payment.order_id,
          submissionId,
          action: "recheck",
          reason: "Payment not yet visible in restaurant bank account.",
          reviewer,
          actorType: "admin_telegram",
        });

        if (!result.ok) {
          await answerTelegramCallback(token, { callbackQueryId: cb.id, text: result.error.slice(0, 180), showAlert: true });
          return NextResponse.json({ ok: true });
        }

        await answerTelegramCallback(token, { callbackQueryId: cb.id, text: "Recheck requested." });
        await sendCustomerNotification({
          orderId: payment.order_id,
          orderNumber: payment.orders?.order_number,
          customerId: payment.orders?.customer_id,
          eventType: "recheck_requested",
          params: { isTest: Boolean(payment.orders?.is_test) },
        });

        if (chatId && messageId) {
          await editTelegramMessageCaption(token, {
            chatId,
            messageId,
            caption: `🔄 RECHECK REQUESTED\nOrder #${payment.orders?.order_number}\nReviewed by: ${reviewer}\nCustomer asked to verify bank status (no double payment requested).`,
            replyMarkup: { inline_keyboard: [] },
          });
        }
        return NextResponse.json({ ok: true });
      }

      // 7. View Order Details
      if (data.startsWith("pa:vw:")) {
        const orderUuid = data.slice(6);
        const admin = createAdminSupabaseClient();
        const { data: ord } = await admin
          .from("orders")
          .select("*, order_items(*)")
          .eq("id", orderUuid)
          .maybeSingle();

        await answerTelegramCallback(token, { callbackQueryId: cb.id });
        if (ord && chatId) {
          const items = (ord.order_items || [])
            .map((i) => `• ${i.quantity}x ${i.product_name_snapshot}`)
            .join("\n");
          const details = [
            `📋 Order #${ord.order_number}`,
            `Customer: ${ord.contact_name}`,
            `Phone: ${ord.contact_phone}`,
            `Method: ${ord.fulfillment_type}`,
            `Total: ${formatUSD(ord.total_cents)}`,
            `Order Status: ${ord.status}`,
            `Payment: ${ord.payment_status}`,
            "",
            "Items:",
            items || "• None",
            ord.notes ? `\nNotes: ${ord.notes}` : null,
          ]
            .filter((l) => l !== null)
            .join("\n");
          await sendTelegramMessage(token, {
            chatId,
            text: details,
            replyMarkup:
              ord.payment_status === "APPROVED"
                ? buildOrderActionKeyboard({
                    orderId: ord.id,
                    status: ord.status,
                    fulfillmentType: ord.fulfillment_type,
                  })
                : undefined,
          });
        }
        return NextResponse.json({ ok: true });
      }

      // 8. Admin Order Management transitions (`ord:<nextStatus>:<orderUuid>`)
      if (data.startsWith("ord:")) {
        const parts = data.split(":");
        const nextStatus = parts[1];
        const orderUuid = parts.slice(2).join(":");

        const res = await advanceOrderStatus({
          orderId: orderUuid,
          nextStatus,
          changedBy: reviewer,
          actorType: "admin_telegram",
        });

        if (!res.ok) {
          await answerTelegramCallback(token, {
            callbackQueryId: cb.id,
            text: res.error.slice(0, 180),
            showAlert: true,
          });
          return NextResponse.json({ ok: true });
        }

        await answerTelegramCallback(token, {
          callbackQueryId: cb.id,
          text: `Order #${res.order.order_number} -> ${nextStatus.replace(/_/g, " ")}`,
        });

        if (chatId && messageId) {
          const testPrefix = res.order.is_test ? "🧪 [TEST ORDER — BLOCKED FROM KITCHEN]\n" : "";
          const textBody = `${testPrefix}Order #${res.order.order_number}\nStatus: ${nextStatus.replace(/_/g, " ").toUpperCase()}\nUpdated by: ${reviewer}\nTime: ${formatChicagoDateTime(new Date().toISOString())}`;
          if (cb.message?.photo) {
            await editTelegramMessageCaption(token, {
              chatId,
              messageId,
              caption: textBody,
              replyMarkup: buildOrderActionKeyboard({
                orderId: res.order.id,
                status: res.order.status,
                fulfillmentType: res.order.fulfillment_type,
              }),
            });
          } else {
            await sendTelegramMessage(token, {
              chatId,
              text: textBody,
              replyMarkup: buildOrderActionKeyboard({
                orderId: res.order.id,
                status: res.order.status,
                fulfillmentType: res.order.fulfillment_type,
              }),
            });
          }
        }
        return NextResponse.json({ ok: true });
      }

      await answerTelegramCallback(token, { callbackQueryId: cb.id });
      return NextResponse.json({ ok: true });
    }

    // ─── Text Commands (Strictly Authorized Admins Only) ──────────────────────
    const msg = update?.message;
    if (!msg?.chat?.id) return NextResponse.json({ ok: true });

    if (!isAuthorizedPaymentAdmin(msg.from?.id)) {
      await sendTelegramMessage(token, {
        chatId: msg.chat.id,
        text: "⛔ Access denied. This bot is strictly for authorized Tashkent Grill House administrators.",
      });
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
    }

    const chatId = msg.chat.id;
    const cmd = String(msg.text || "").trim().split(/\s+/)[0].split("@")[0].toLowerCase();
    const admin = createAdminSupabaseClient();

    if (cmd === "/start" || cmd === "/help") {
      await sendTelegramMessage(token, { chatId, text: adminHelpText() });
    } else if (cmd === "/pending") {
      const { data: pending } = await admin
        .from("payments")
        .select("amount_cents, status, is_test, latest_submission_id, orders(order_number, contact_name, is_test)")
        .in("status", ["PENDING_REVIEW", "RECHECK_REQUIRED"])
        .order("updated_at", { ascending: false })
        .limit(10);

      const text =
        !pending || pending.length === 0
          ? "✅ No payments pending review."
          : "⏳ Pending Payment Reviews:\n\n" +
            pending
              .map(
                (p) =>
                  `• ${p.is_test || p.orders?.is_test ? "🧪 [TEST] " : ""}#${p.orders?.order_number || "?"} — ${formatUSD(p.amount_cents)} (${p.orders?.contact_name || "Guest"}) [${p.status}]`
              )
              .join("\n");
      await sendTelegramMessage(token, { chatId, text });
    } else if (cmd === "/orders") {
      const { data: active } = await admin
        .from("orders")
        .select("id, order_number, status, fulfillment_type, total_cents, is_test")
        .eq("payment_status", "APPROVED")
        .in("status", ["accepted", "preparing", "ready"])
        .order("created_at", { ascending: true })
        .limit(10);

      if (!active || active.length === 0) {
        await sendTelegramMessage(token, { chatId, text: "No active paid orders right now." });
      } else {
        for (const o of active) {
          await sendTelegramMessage(token, {
            chatId,
            text: `${o.is_test ? "🧪 [TEST] " : ""}Order #${o.order_number}\n${o.fulfillment_type.toUpperCase()} · ${formatUSD(o.total_cents)}\nStatus: ${o.status.replace(/_/g, " ").toUpperCase()}${o.is_test ? "\nKitchen: BLOCKED (Test Order)" : ""}`,
            replyMarkup: buildOrderActionKeyboard({
              orderId: o.id,
              status: o.status,
              fulfillmentType: o.fulfillment_type,
            }),
          });
        }
      }
    } else if (cmd === "/payments") {
      const { data: rec } = await admin
        .from("payments")
        .select("amount_cents, status, is_test, orders(order_number, is_test)")
        .order("updated_at", { ascending: false })
        .limit(10);
      const text =
        !rec || rec.length === 0
          ? "No payment records yet."
          : "💳 Recent Payments:\n\n" +
            rec
              .map(
                (p) =>
                  `• ${p.is_test || p.orders?.is_test ? "🧪 [TEST] " : ""}#${p.orders?.order_number || "?"} — ${formatUSD(p.amount_cents)} [${p.status}]`
              )
              .join("\n");
      await sendTelegramMessage(token, { chatId, text });
    } else if (cmd === "/today" || cmd === "/revenue") {
      const [{ data: ords }, { data: pays }] = await Promise.all([
        admin.from("orders").select("created_at, status, is_test").limit(500),
        admin.from("payments").select("amount_cents, status, is_test, reviewed_at, updated_at").eq("status", "APPROVED").limit(500),
      ]);
      const realOrds = (ords || []).filter((o) => !o.is_test);
      const realPays = (pays || []).filter((p) => !p.is_test);
      const todayOrders = realOrds.filter((o) => isSameChicagoDay(o.created_at)).length;
      const todayRev = realPays
        .filter((p) => isSameChicagoDay(p.reviewed_at || p.updated_at))
        .reduce((s, p) => s + (p.amount_cents || 0), 0);
      const totalRev = realPays.reduce((s, p) => s + (p.amount_cents || 0), 0);

      await sendTelegramMessage(token, {
        chatId,
        text: [
          `📊 Tashkent Grill House Summary (America/Chicago)`,
          ``,
          `Today's Orders: ${todayOrders}`,
          `Today's Approved Revenue: ${formatUSD(todayRev) || "$0.00"}`,
          `Total Approved Revenue: ${formatUSD(totalRev) || "$0.00"}`,
        ].join("\n"),
      });
    } else if (cmd === "/status") {
      const start = Date.now();
      const { count, error } = await admin.from("products").select("id", { count: "exact", head: true });
      const ms = Date.now() - start;
      await sendTelegramMessage(token, {
        chatId,
        text: error
          ? `🔴 Database error: ${error.message}`
          : `🟢 System Operational\nDatabase: ${ms}ms · ${count ?? 0} products\nBot 2 Auth: Active`,
      });
    } else {
      await sendTelegramMessage(token, { chatId, text: adminHelpText() });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Webhook error" },
      { status: 500 }
    );
  }
}
