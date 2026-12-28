# Tashkent Grill House — Phase 7 Telegram Test Report

**Date:** December 28, 2026  
**Safety Policy:** Read-only `getMe` / `getWebhookInfo` checks only. Zero real customer messages, zero real payment receipts, and zero production webhooks registered.

---

## 1. Environment Variable Presence Check (Values Redacted)
| Variable | Status |
|---|---|
| `TELEGRAM_CUSTOMER_BOT_TOKEN` | SET (length 46) |
| `TELEGRAM_PAYMENT_BOT_TOKEN` | SET (length 46) |
| `TELEGRAM_PAYMENT_ADMIN_CHAT_ID` | SET (length 10) |
| `TELEGRAM_PAYMENT_ADMIN_USER_IDS` | SET (length 10) |
| `TELEGRAM_CUSTOMER_WEBHOOK_SECRET` | SET (length 64) |
| `TELEGRAM_PAYMENT_WEBHOOK_SECRET` | SET (length 64) |

---

## 2. Read-Only Telegram `getMe` Results
| Bot | Status | Bot ID | Username | Display Name |
|---|---|---|---|---|
| **Bot 1 (Customer)** | **OK** | `9052212829` | `@TashkentGrillHouseUSA_Bot` | Tashkent Grill House \| Order Online |
| **Bot 2 (Payment Admin)** | **OK** | `9154341034` | `@TashkentGrillAdminBot` | Tashkent Grill House \| Admin |

---

## 3. Implemented Endpoints & Modules
- **Bot 1 Webhook:** `POST /api/telegram/customer/webhook` (alias: `/api/telegram/customer-webhook`)
  - Commands: `/start`, `/menu`, `/orders`, `/contact`, `/help`, `/language`
  - Original transparent PNG logo welcome message, WebApp menu button, EN/UZ/RU persistence.
- **Bot 2 Webhook:** `POST /api/telegram/payment/webhook` (alias: `/api/telegram/payment-webhook`)
  - Commands: `/start`, `/pending`, `/orders`, `/payments`, `/today`, `/revenue`, `/status`, `/help`
  - Strict `TELEGRAM_PAYMENT_ADMIN_USER_IDS` authorization on every message & callback query.
  - Two-step **Approve Payment** confirmation calling existing shared `executePaymentReview()` (`approve_payment_atomic` RPC).
  - Six-reason **Reject Payment** picker + **Request Recheck** (never asks customer to double-pay).
  - **View Order** + post-approval order buttons (`Preparing`, `Ready`, `Out for Delivery` [delivery only], `Completed`).
- **`initData` Validation:** `POST /api/telegram/validate` (HMAC-SHA256 + 24h freshness + `public.customers` upsert).
- **Receipt Upload Dispatch:** `POST /api/payments/receipt` sends validated receipt buffer straight to Bot 2 & stores `admin_telegram_message_id` in `payment_attempts`.
- **Cross-Channel Sync:** Web Admin payment review & order status updates notify customers via Bot 1 and disable outdated Bot 2 inline buttons automatically.
- **Realtime + Fallback Polling:** `POST /api/orders/status` + live Supabase Realtime + 15s polling + visual Status Timeline inside `PaymentClient.jsx`.
- **Webhook Script:** `scripts/register-telegram-webhooks.mjs` (`--info`, `--dry-run`, `--base-url https://...`).
- **Incremental SQL Migration:** `supabase/migrations/202612280004_phase7_telegram_integration.sql` (not executed remotely).

---

## 4. Untested Until HTTPS Deployment
Because webhooks require a public `https://` endpoint and no real messages/receipts were sent:
- Live Telegram webhook delivery (`setWebhook` intentionally not called yet)
- Live `sendPhoto` receipt delivery to `TELEGRAM_PAYMENT_ADMIN_CHAT_ID`
- Live Bot 1 WebApp launch inside Telegram mobile/desktop client
- Live Bot 2 callback clicks and Bot 1 customer notification delivery

Follow [`TELEGRAM_SETUP.md`](./TELEGRAM_SETUP.md) after HTTPS deployment to register webhooks and run the 7-step smoke test.
