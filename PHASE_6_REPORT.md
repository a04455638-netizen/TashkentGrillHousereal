# Tashkent Grill House — Phase 6 Report

**Phase:** Phase 6 — Professional Restaurant Admin Panel  
**Date:** December 28, 2026  
**Timezone:** `America/Chicago` · **Currency:** `USD`  
**Database Rule Compliance:** No existing tables recreated, no `seed.sql` re-run, no `.env.local` modifications, no remote SQL executed, no table reservations added.

---

## 1. Admin Panel URL
- Login: `/admin/login` (local: `http://localhost:3000/admin/login`)
- Dashboard: `/admin`
- All protected routes: `/admin/orders`, `/admin/payments`, `/admin/menu`, `/admin/categories`, `/admin/customers`, `/admin/analytics`, `/admin/gallery`, `/admin/settings`, `/admin/staff`, `/admin/system`

---

## 2. How to Create the First Owner Account
1. In **Supabase Dashboard → Authentication → Users**, create a user with the owner's email & strong password (**Auto Confirm User** checked) and copy the **UUID**.
2. In **Supabase Dashboard → SQL Editor**, run:
   ```sql
   INSERT INTO public.admin_users (auth_user_id, email, role, is_active)
   VALUES ('YOUR-AUTH-USER-UUID', 'owner@example.com', 'owner', true)
   ON CONFLICT (email) DO UPDATE
   SET auth_user_id = EXCLUDED.auth_user_id, role = 'owner', is_active = true;
   ```
3. Sign in at `/admin/login`. Full instructions are in [`ADMIN_SETUP.md`](./ADMIN_SETUP.md).

---

## 3. Database Connection Status
- **Status:** Connected & Verified (live Supabase read-only check completed).
- Verified counts:
  - `8` categories
  - `55` products (`53` available, `2` pending price: `Greek Salad`, `Éclair`, `55` published)
  - `2` storage buckets: `food-images` (`public: true`, `10MB`), `payment-receipts` (`public: false`, `8MB`)
  - `0` `admin_users` rows (awaiting owner account creation)
  - `0` `orders` rows
- **Security check:** `payment_settings` anonymous RLS verified to return zero rows (restricted properly).
- Storefront pages (`/`, `/menu`, `/product/[slug]`) connected to live Supabase with ISR revalidation (`revalidate = 60`) and immediate `revalidatePath()` cache invalidation on admin mutations.

---

## 4. Completed Features
- **Authentication & RBAC:** `src/middleware.js` route protection + Supabase Auth cookie refresh, server-side `getAdminSession()` / `requireAdminPage()` / `requireAdminApi()` across 4 roles (`owner`, `manager`, `kitchen`, `developer`), no public signup, no hardcoded credentials, forgot-password flow.
- **Admin UI/UX:** Responsive sidebar (desktop) + slide-over drawer (mobile), official transparent PNG logo (`object-contain`), light/dark theme, **EN / UZ / RU** admin navigation switcher, loading skeletons, empty states, confirmation modals, toast feedback.
- **Dashboard (`/admin`):** Real Supabase KPIs (fixed `customers` exact count bug & computed real 4-week + 6-month revenue series in `America/Chicago`), interactive daily/weekly/monthly revenue chart, recent orders/payments, top dishes, ordering pause toggle, 5 quick action buttons.
- **Menu Management (`/admin/menu`):** Full CRUD, drag/drop & mobile image upload with `sharp` 4:3 WebP optimization to `food-images`, multi-photo gallery, EN/UZ/RU names, USD→integer cents, inline category creation, Available/Published/Featured/Popular/Vegetarian/Spicy toggles, live customer card preview, duplicate, sold-out, hide/restore, archive confirmation, **Missing Photos** & **Missing Prices** filters, automatic `revalidatePath()`.
- **Categories (`/admin/categories`):** Create, edit (EN/UZ/RU), reorder up/down, hide/show.
- **Live Payment Verification (`/admin/payments`):** Replaced old demo page with protected live queue backed by `payments`/`payment_receipts`/`payment_attempts`/`payment_audit_logs`, short-lived private signed URLs (`120s`), fullscreen zoomable viewer, SHA-256 duplicate receipt warning, mandatory bank-funds confirmation checkbox, shared server service (`src/lib/admin/paymentReviewService.js`) calling atomic RPCs, Supabase Realtime updates, audit log.
- **Order Management (`/admin/orders`):** 8-stage tabs, Realtime subscription, optional audio alert chime, ETA prep time (with safe fallback if optional migration `0003` isn't applied yet), printable kitchen ticket, paid-only kitchen gate & strict role status transitions.
- **Customers (`/admin/customers`):** Owner/Manager-only real customer aggregation with expandable order history.
- **Analytics (`/admin/analytics`):** 100% real DB metrics (no fake charts), 14-day revenue bar chart, fulfillment split, order status breakdown, top 10 dishes.
- **Content & Gallery (`/admin/gallery`):** Announcement banner, restaurant details/social links/hours, logo reference, interior gallery photo uploads to `food-images`. No table reservations.
- **Settings (`/admin/settings`):** Restaurant open/closed, pause orders, pickup/delivery toggles, delivery fee/min order/tax fields (blank until confirmed), hours/`America/Chicago`, plus **Owner-Only Manual Payment Settings**.
- **Staff & Permissions (`/admin/staff`):** Owner-only `admin_users` management across all 4 roles.
- **System Health (`/admin/system` + `/api/health/system`):** Honest Green/Yellow/Red/Gray status checks (Telegram bots accurately flagged Yellow/untested pending Phase 7).
- **Documentation:** `ADMIN_SETUP.md`, `ADMIN_GUIDE.md`, `PHASE_6_REPORT.md`.

---

## 5. Untested Features
Because `public.admin_users` currently has `0` rows (no hardcoded/fake admin accounts were created):
- Authenticated end-to-end browser flows inside `/admin/*` (login with real owner session, creating/editing/archiving dishes, uploading images to `food-images`, creating categories, updating `payment_settings`, approving/rejecting real receipt submissions, advancing real order kitchen statuses) are **implemented and build-verified** but **untested with a live owner session** until you create your first owner account.
- **Telegram Bots (Customer & Payment Admin):** Token env vars exist, webhooks are stubbed — live bot testing and alerts are deferred to **Phase 7**.
- **Supabase Realtime live push:** Subscription wiring is implemented on `/admin/orders` and `/admin/payments`; live event delivery requires a real order/payment mutation.

---

## 6. Additional SQL Migrations
- **Optional:** `supabase/migrations/202612280003_phase6_admin_enhancements.sql`
  - Adds `products.is_popular`, `products.archived_at`, `orders.estimated_prep_minutes`, updates `restrict_kitchen_order_updates()` trigger, and creates `public.app_error_logs` with RLS.
  - Not required to start using Phase 6; safe to run anytime in Supabase SQL Editor.

---

## 7. Remaining Manual Steps
1. Create your first `owner` account using [`ADMIN_SETUP.md`](./ADMIN_SETUP.md).
2. (Optional) Execute `supabase/migrations/202612280003_phase6_admin_enhancements.sql` in Supabase SQL Editor.
3. Log in at `/admin/login` and configure:
   - Official manual bank transfer destination in `/admin/settings` (Owner Only).
   - Verified phone number, working hours, delivery fees/tax (if applicable) in `/admin/settings` & `/admin/gallery`.
   - Pending prices (`Greek Salad`, `Éclair`) and missing dish photos in `/admin/menu`.
4. Smoke-test creating a test dish, uploading a photo, editing its price, and verifying it appears live on `/menu` (then hide/archive any test dish).
5. Proceed to **Phase 7** for live Telegram Customer Bot, Private Payment Admin Bot webhooks, and uptime alert notifications.
