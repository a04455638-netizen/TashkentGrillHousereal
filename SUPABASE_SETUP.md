# Tashkent Grill House — Supabase Setup Guide (`SUPABASE_SETUP.md`)

> **Status:** SQL migrations are hardened with Role-Based Access Control (`owner`, `manager`, `kitchen`, `developer`), composite foreign keys, server-only atomic RPCs, append-only audit logs, private storage buckets, and Supabase Realtime. **No remote SQL changes have been executed yet.**

---

## Final SQL Execution Order (Supabase Dashboard → SQL Editor)

Run each file **in this exact order** (each script is non-destructive and safe to re-run):

1. **`supabase/migrations/202612280001_initial_schema.sql`**
   - Creates all **9 core tables** (`categories`, `products`, `customers`, `admin_users`, `orders`, `order_items`, `restaurant_settings`, `order_status_history`, `notifications`) and **5 payment tables** (`payments`, `payment_receipts`, `payment_attempts`, `payment_settings`, `payment_audit_logs`).
   - Configures RBAC (`owner`, `manager`, `kitchen`, `developer`) and security-definer helpers.
   - Adds **composite foreign keys** ensuring every receipt strictly belongs to the exact matching `payment_id` and `order_id`.
   - Enforces CHECK constraints blocking unpaid kitchen dispatch, blocking approval without a valid receipt + `confirmed_funds_received = true`, and enforcing `line_total_cents = unit_price_cents * quantity`.
   - Locks down **`payment_audit_logs`** and **`order_status_history`** as **append-only** via RLS + immutable triggers.
   - Creates server-only RPCs (`EXECUTE` revoked from `public`, `anon`, `authenticated`; granted only to `service_role`):
     - `public.create_order_atomic(...)`
     - `public.approve_payment_atomic(...)`
     - `public.review_payment_non_approval_atomic(...)`
   - Creates safe public RPC `public.get_public_payment_instructions()` (exposes only configured customer-facing transfer instructions — raw `payment_settings` is restricted to `owner`/`manager`).
   - Adds `orders`, `payments`, `order_status_history`, and `notifications` to `supabase_realtime` publication (RLS-enforced).

2. **`supabase/migrations/202612280002_storage_buckets.sql`**
   - `food-images` (`public = true`; upload/update/delete restricted to `owner`, `manager`, `developer`).
   - `payment-receipts` (`public = false` **private**; upload/read restricted to owning customer prefix `{auth.uid()}/` or `owner`/`manager`; delete restricted to `owner` only).

3. **`supabase/seed.sql`**
   - Idempotently seeds all **8 categories**, **55 products** (`is_published = true`, exact prices/descriptions, separate `French Fries` SKUs, `Greek Salad` & `Éclair` pending/unavailable), `restaurant_settings` (`is_public` flags set accurately), and unconfigured `payment_settings` (`is_configured = false`).
   - Uses `ON CONFLICT DO NOTHING` — never overwrites existing admin changes.

---

## Role Permission Matrix

| Capability | `owner` | `manager` | `kitchen` | `developer` | Customer / Public |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Read published menu (`is_published = true`) | Yes | Yes | Yes | Yes | Yes |
| Read unpublished draft products | Yes | Yes | No | Yes | **No** |
| Edit categories, products, `food-images` | Yes | Yes | No | Yes | No |
| Read/write `payment_settings` | **Read & Write** | Read only | **No** | **No** | Safe RPC only |
| Read private `payment-receipts` | Yes | Yes | **No** | **No** | Own prefix only |
| Delete `payment-receipts` | **Yes** | No | No | No | No |
| Read/update approved kitchen orders | Yes | Yes | **Approved only** | Read only | Own orders (read) |
| Read `payment_audit_logs` | Yes | Yes | No | Yes | No |
| Modify/delete audit logs | **Blocked** | **Blocked** | **Blocked** | **Blocked** | **Blocked** |
| Manage `admin_users` | **Yes** | No | No | No | No |

---

## Verify After Running SQL

```sql
select count(*) as categories from public.categories; -- 8
select count(*) as products from public.products;     -- 55
select count(*) as published from public.products where is_published = true; -- 55
select name, price_cents, price_verified, is_available from public.products where not price_verified; -- Greek Salad, Éclair
select key, is_public from public.restaurant_settings order by key;
select id, public from storage.buckets; -- food-images (true), payment-receipts (false)
select tablename from pg_publication_tables where pubname = 'supabase_realtime' order by tablename;
```

## Add First Owner Admin

```sql
insert into public.admin_users (auth_user_id, email, telegram_user_id, role, is_active)
values ('YOUR-AUTH-USER-UUID', 'owner@example.com', 123456789, 'owner', true)
on conflict (email) do nothing;
```

## Environment Variables (`.env.local`)

Supports both modern and legacy Supabase key names (`src/lib/supabase/config.js`):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` *(or `NEXT_PUBLIC_SUPABASE_ANON_KEY`)*
- `SUPABASE_SECRET_KEY` *(or `SUPABASE_SERVICE_ROLE_KEY` — **server-only**)*
- `TELEGRAM_CUSTOMER_BOT_TOKEN` & `TELEGRAM_CUSTOMER_WEBHOOK_SECRET`
- `TELEGRAM_PAYMENT_BOT_TOKEN`, `TELEGRAM_PAYMENT_ADMIN_CHAT_ID`, `TELEGRAM_PAYMENT_ADMIN_USER_IDS`, `TELEGRAM_PAYMENT_WEBHOOK_SECRET`

Check live status anytime at **`http://localhost:3000/api/health/supabase`**.
