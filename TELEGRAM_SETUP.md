# Tashkent Grill House — Dual Telegram Bot Setup Guide

Both Telegram bots have been created and verified with read-only `getMe` checks:
- **Bot 1 (Customer Mini App):** `@TashkentGrillHouseUSA_Bot`
- **Bot 2 (Private Payment Admin):** `@TashkentGrillAdminBot`

---

## 1. Environment Variables (Already Set in `.env.local`)
Make sure the same 6 variables are added to your production host (Vercel / VPS) — **never commit `.env.local`**:
- `TELEGRAM_CUSTOMER_BOT_TOKEN`
- `TELEGRAM_PAYMENT_BOT_TOKEN`
- `TELEGRAM_PAYMENT_ADMIN_CHAT_ID`
- `TELEGRAM_PAYMENT_ADMIN_USER_IDS`
- `TELEGRAM_CUSTOMER_WEBHOOK_SECRET`
- `TELEGRAM_PAYMENT_WEBHOOK_SECRET`
- Plus add `NEXT_PUBLIC_SITE_URL=https://your-domain.com` in production so Bot 1's **Open Menu** WebApp button launches the exact HTTPS URL.

---

## 2. Optional Incremental Migration (`0004`)
Run this non-destructive migration in **Supabase → SQL Editor** for durable database-backed webhook update deduplication and notification delivery tracking:

`supabase/migrations/202612280004_phase7_telegram_integration.sql`

*(The webhook routes safely fall back to in-memory deduplication even before `0004` is applied.)*

---

## 3. Exact BotFather Settings

### Bot 1 — `@TashkentGrillHouseUSA_Bot`
Open `@BotFather` → `/mybots` → `@TashkentGrillHouseUSA_Bot`:
1. **Bot Settings → Menu Button → Configure menu button**
   - Set URL to: `https://YOUR-DOMAIN.com/menu`
   - Button text: `Order Menu`
2. **Bot Settings → Allow Groups?** → `Disable` (recommended for clean 1-on-1 ordering).
3. **Edit Description / About** → Short welcome mentioning Tashkent Grill House in Naperville, IL.
4. **Edit Botpic** → Upload your official Tashkent Grill House icon/logo.

### Bot 2 — `@TashkentGrillAdminBot`
Open `@BotFather` → `/mybots` → `@TashkentGrillAdminBot`:
1. **Bot Settings → Inline Mode** → Disabled.
2. **Bot Settings → Allow Groups?** → Keep enabled **only** if `TELEGRAM_PAYMENT_ADMIN_CHAT_ID` is a private admin group; otherwise disable after verifying.
3. Make sure every authorized admin's numeric Telegram user ID is listed in `TELEGRAM_PAYMENT_ADMIN_USER_IDS` (comma-separated).
4. **Important:** Open `@TashkentGrillAdminBot` and press `/start` once so Telegram allows the bot to send you messages.

---

## 4. Deploy & Register Webhooks (After HTTPS Deployment)
Do **not** register webhooks until your Next.js app is deployed on a public `https://` domain.

```bash
# 1. Inspect current bot/webhook status (read-only)
node scripts/register-telegram-webhooks.mjs --info

# 2. Preview without changing anything
node scripts/register-telegram-webhooks.mjs --base-url https://YOUR-DOMAIN.com --dry-run

# 3. Register BOTH webhooks + command menus with separate secrets
node scripts/register-telegram-webhooks.mjs --base-url https://YOUR-DOMAIN.com
```

Webhook endpoints:
- Bot 1 (Customer): `https://YOUR-DOMAIN.com/api/telegram/customer/webhook`
- Bot 2 (Payment Admin): `https://YOUR-DOMAIN.com/api/telegram/payment/webhook`

---

## 5. Production Smoke Test Checklist
1. Open `@TashkentGrillHouseUSA_Bot` → send `/start` → verify logo welcome message + **Open Menu** launches Mini App.
2. Test `/language` → switch EN / UZ / RU → verify persisted preference in `customers.preferred_locale`.
3. Place a test order inside the Mini App → verify `orders.customer_id` links automatically.
4. Upload a test receipt → verify receipt photo arrives in Bot 2 with inline buttons (`✅ APPROVE PAYMENT`, `❌ REJECT PAYMENT`, `🔄 REQUEST RECHECK`, `📋 VIEW ORDER`).
5. Tap **Approve Payment** → verify second confirmation prompt (*"Have you verified that the funds have actually arrived..."*) → tap **Yes, funds received**.
6. Confirm order moves to `accepted` once, customer receives Bot 1 notification, Web Admin updates via Realtime, and pickup orders do NOT show **Out for Delivery**.
7. Test an unauthorized Telegram account sending `/pending` to `@TashkentGrillAdminBot` → confirm access denied (`403`).
