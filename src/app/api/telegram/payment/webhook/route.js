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
import {
  ADMIN_BOT_TEXT,
  formatBotStatus,
  normalizeLocale,
} from "@/lib/telegram/i18n";
import { safePublicError } from "@/lib/security/errors";

async function getAdminLocale(tgUser) {
  if (!tgUser?.id) return "en";
  try {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { data } = await admin
        .from("customers")
        .select("preferred_locale")
        .eq("telegram_user_id", tgUser.id)
        .maybeSingle();
      if (data?.preferred_locale) return normalizeLocale(data.preferred_locale);
    }
  } catch {
    // Safe fallback
  }
  return normalizeLocale(tgUser.language_code);
}

function buildLanguageKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: "🇺🇸 English", callback_data: "pa:setlang:en" },
        { text: "🇺🇿 Oʻzbekcha", callback_data: "pa:setlang:uz" },
        { text: "🇷🇺 Русский", callback_data: "pa:setlang:ru" },
      ],
    ],
  };
}

function buildApproveConfirmKeyboard(submissionId, t) {
  return {
    inline_keyboard: [
      [{ text: t.yesFunds, callback_data: `pa:ay:${submissionId}` }],
      [{ text: t.goBack, callback_data: `pa:bk:${submissionId}` }],
    ],
  };
}

function buildRejectReasonKeyboard(submissionId, t) {
  return {
    inline_keyboard: [
      ...t.rejectReasons.map((label, idx) => [
        { text: label, callback_data: `pa:rr:${idx}:${submissionId}` },
      ]),
      [{ text: t.goBack, callback_data: `pa:bk:${submissionId}` }],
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

      const loc = await getAdminLocale(cb.from);
      const t = ADMIN_BOT_TEXT[loc];

      if (!isAuthorizedPaymentAdmin(fromId)) {
        await answerTelegramCallback(token, {
          callbackQueryId: cb.id,
          text: t.unauthorizedCb,
          showAlert: true,
        });
        return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
      }

      const data = String(cb.data || "");

      if (data.startsWith("pa:setlang:")) {
        const nextLoc = normalizeLocale(data.split(":")[2]);
        const admin = createAdminSupabaseClient();
        if (admin && fromId) {
          await admin.from("customers").upsert(
            {
              telegram_user_id: fromId,
              telegram_username: cb.from?.username || null,
              full_name: [cb.from?.first_name, cb.from?.last_name].filter(Boolean).join(" ").trim() || null,
              preferred_locale: nextLoc,
            },
            { onConflict: "telegram_user_id" }
          );
        }
        await answerTelegramCallback(token, {
          callbackQueryId: cb.id,
          text: ADMIN_BOT_TEXT[nextLoc].languageSaved,
        });
        if (chatId) {
          await sendTelegramMessage(token, { chatId, text: ADMIN_BOT_TEXT[nextLoc].help });
        }
        return NextResponse.json({ ok: true });
      }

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
              ? `${submissionId}\n\n${t.confirmTest}`
              : `${submissionId}\n\n${t.confirmReal}`,
            replyMarkup: isTestOrder
              ? {
                  inline_keyboard: [
                    [{ text: t.yesTest, callback_data: `pa:ay:${submissionId}` }],
                    [{ text: t.goBack, callback_data: `pa:bk:${submissionId}` }],
                  ],
                }
              : buildApproveConfirmKeyboard(submissionId, t),
          });
        }
        return NextResponse.json({ ok: true });
      }

      // 2. Go back to review buttons
      if (data.startsWith("pa:bk:")) {
        const submissionId = data.slice(6);
        const payment = await lookupPaymentBySubmission(submissionId);
        const isTestOrder = Boolean(payment?.is_test || payment?.orders?.is_test);
        await answerTelegramCallback(token, { callbackQueryId: cb.id });
        if (payment && chatId && messageId) {
          await editTelegramMessageCaption(token, {
            chatId,
            messageId,
            caption: `${isTestOrder ? "🧪 [TEST] " : ""}#${payment.orders?.order_number}\n${submissionId}\n${formatUSD(payment.amount_cents)}\n${formatBotStatus(payment.status, loc)}`,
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
            text: t.notFound,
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
          text: payment.orders?.is_test ? t.approvedTestToast : t.approvedToast,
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
            caption: `${t.rejectPrompt} ${submissionId}:`,
            replyMarkup: buildRejectReasonKeyboard(submissionId, t),
          });
        }
        return NextResponse.json({ ok: true });
      }

      // 5. Reject confirmed with reason
      if (data.startsWith("pa:rr:")) {
        const parts = data.split(":");
        const reasonIdx = Number(parts[2]);
        const submissionId = parts.slice(3).join(":");
        const reason = t.rejectReasons[reasonIdx] || t.rejectReasons[5];
        const payment = await lookupPaymentBySubmission(submissionId);
        if (!payment) {
          await answerTelegramCallback(token, { callbackQueryId: cb.id, text: t.notFound, showAlert: true });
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

        await answerTelegramCallback(token, { callbackQueryId: cb.id, text: t.rejectedToast });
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

    const loc = await getAdminLocale(msg.from);
    const t = ADMIN_BOT_TEXT[loc];

    if (!isAuthorizedPaymentAdmin(msg.from?.id)) {
      await sendTelegramMessage(token, {
        chatId: msg.chat.id,
        text: t.unauthorized,
      });
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 403 });
    }

    const chatId = msg.chat.id;
    const cmd = String(msg.text || "").trim().split(/\s+/)[0].split("@")[0].toLowerCase();
    const admin = createAdminSupabaseClient();

    if (cmd === "/start" || cmd === "/help") {
      await sendTelegramMessage(token, { chatId, text: t.help });
    } else if (cmd === "/language") {
      await sendTelegramMessage(token, {
        chatId,
        text: t.chooseLanguage,
        replyMarkup: buildLanguageKeyboard(),
      });
    } else if (cmd === "/pending") {
      const { data: pending } = await admin
        .from("payments")
        .select("amount_cents, status, is_test, latest_submission_id, orders(order_number, contact_name, is_test)")
        .in("status", ["PENDING_REVIEW", "RECHECK_REQUIRED"])
        .order("updated_at", { ascending: false })
        .limit(10);

      const text =
        !pending || pending.length === 0
          ? t.noPending
          : `${t.pendingHeader}\n\n` +
            pending
              .map(
                (p) =>
                  `• ${p.is_test || p.orders?.is_test ? "🧪 [TEST] " : ""}#${p.orders?.order_number || "?"} — ${formatUSD(p.amount_cents)} (${p.orders?.contact_name || "Guest"}) [${formatBotStatus(p.status, loc)}]`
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
        await sendTelegramMessage(token, { chatId, text: t.noActiveOrders });
      } else {
        for (const o of active) {
          await sendTelegramMessage(token, {
            chatId,
            text: `${o.is_test ? "🧪 [TEST] " : ""}#${o.order_number}\n${formatUSD(o.total_cents)} · ${formatBotStatus(o.status, loc)}${o.is_test ? "\nKitchen: BLOCKED (TEST)" : ""}`,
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
          ? t.noPayments
          : `${t.paymentsHeader}\n\n` +
            rec
              .map(
                (p) =>
                  `• ${p.is_test || p.orders?.is_test ? "🧪 [TEST] " : ""}#${p.orders?.order_number || "?"} — ${formatUSD(p.amount_cents)} [${formatBotStatus(p.status, loc)}]`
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
          t.summaryTitle,
          ``,
          `${t.todayOrders} ${todayOrders}`,
          `${t.todayRevenue} ${formatUSD(todayRev) || "$0.00"}`,
          `${t.totalRevenue} ${formatUSD(totalRev) || "$0.00"}`,
        ].join("\n"),
      });
    } else if (cmd === "/status") {
      const start = Date.now();
      const { count, error } = await admin.from("products").select("id", { count: "exact", head: true });
      const ms = Date.now() - start;
      await sendTelegramMessage(token, {
        chatId,
        text: error
          ? `${t.dbError} ${error.message}`
          : `${t.systemOk}\n${t.dbLabel} ${ms}ms · ${count ?? 0} ${t.productsLabel}\nBot 2 Auth: Active`,
      });
    } else {
      await sendTelegramMessage(token, { chatId, text: t.help });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: safePublicError(err, "Webhook error") },
      { status: 500 }
    );
  }
}
