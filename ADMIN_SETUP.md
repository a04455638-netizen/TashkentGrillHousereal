# Tashkent Grill House — Admin Panel Setup Guide

This guide explains how to create the **first Owner account** using your existing live Supabase database — without recreating tables, modifying `.env.local`, or re-running `seed.sql`.

---

## 1. Admin Panel URLs

- **Login:** `/admin/login`
- **Dashboard:** `/admin`
- **Orders:** `/admin/orders`
- **Payment Verification:** `/admin/payments`
- **Menu Management:** `/admin/menu`
- **Categories:** `/admin/categories`
- **Customers:** `/admin/customers`
- **Analytics:** `/admin/analytics`
- **Content & Gallery:** `/admin/gallery`
- **Settings (Owner-Only Payment Details):** `/admin/settings`
- **Staff & Permissions (Owner-Only):** `/admin/staff`
- **System Health:** `/admin/system`

On local development: `http://localhost:3000/admin/login`

---

## 2. Create the First Owner Account

Public admin registration is **disabled** for security. Create the first owner inside Supabase:

### Step A — Create the user in Supabase Auth
1. Open your **Supabase Dashboard**.
2. Go to **Authentication → Users**.
3. Click **Add User → Create new user**.
4. Enter the owner's email address and a strong password.
5. Check **Auto Confirm User** and click **Create user**.
6. Copy the generated **User UID** (UUID).

### Step B — Grant the `owner` role in `public.admin_users`
1. In Supabase Dashboard, go to **SQL Editor**.
2. Run the SQL below (replace the email and UUID with your real values):

```sql
INSERT INTO public.admin_users (auth_user_id, email, role, is_active)
VALUES (
  'PASTE-AUTH-USER-UUID-HERE',
  'owner@example.com',
  'owner',
  true
)
ON CONFLICT (email) DO UPDATE
SET
  auth_user_id = EXCLUDED.auth_user_id,
  role = 'owner',
  is_active = true;
```

### Step C — Sign in
1. Open `/admin/login`.
2. Sign in with the email and password you created in Step A.
3. You will be redirected to `/admin` with full **Owner** permissions.

---

## 3. Optional Incremental Migration (`0003`)

An optional, non-destructive migration file has been prepared:

`supabase/migrations/202612280003_phase6_admin_enhancements.sql`

It adds:
- `products.is_popular` (boolean)
- `products.archived_at` (timestamptz)
- `orders.estimated_prep_minutes` (integer)
- Updated `restrict_kitchen_order_updates()` trigger permitting kitchen staff to set `estimated_prep_minutes`
- `public.app_error_logs` table with RLS for future error monitoring

**Note:** The Phase 6 Admin Panel works safely even before you execute `0003`. It writes popular status to the existing `is_hit` column and gracefully handles `estimated_prep_minutes` if absent. Whenever you are ready, paste and run `202612280003_phase6_admin_enhancements.sql` in **Supabase SQL Editor**.

---

## 4. Adding Additional Staff Accounts

Once logged in as **Owner**:
1. Create the staff member's login inside **Supabase → Authentication → Users** (copy their UUID).
2. Open `/admin/staff` in the Admin Panel.
3. Click **Add Staff Record**, enter their email, UUID, optional Telegram User ID (for Phase 7), and assign one of:
   - `owner` — Full access (only role allowed to edit payment destination & staff)
   - `manager` — Menu, categories, orders, customers, analytics & payment verification
   - `kitchen` — Paid approved orders only & preparation status updates
   - `developer` — Diagnostics, system health, menu & non-sensitive settings

---

## 5. Password Reset

If an admin forgets their password:
1. Click **Forgot password?** on `/admin/login`.
2. Ensure your site URL and redirect URL (`/admin/login`) are configured in **Supabase → Authentication → URL Configuration**.
