-- =============================================================================
-- Tashkent Grill House — Hardened Phase 5 Database Schema, RBAC, RPCs & RLS
-- Non-destructive & idempotent: never drops existing tables or data.
--
-- Roles: owner | manager | kitchen | developer
-- Core tables (9): categories, products, customers, admin_users, orders,
--                  order_items, restaurant_settings, order_status_history,
--                  notifications
-- Payment tables (5): payments, payment_receipts, payment_attempts,
--                     payment_settings, payment_audit_logs
-- =============================================================================

create extension if not exists pgcrypto;

-- ─── Reusable updated_at trigger ──────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ─── Immutable audit trigger (blocks UPDATE & DELETE on audit records) ─────────
create or replace function public.prevent_audit_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Table %.% is append-only and cannot be modified or deleted',
    tg_table_schema, tg_table_name;
end;
$$;

-- ─── 1. categories ────────────────────────────────────────────────────────────
create table if not exists public.categories (
  id text primary key,
  slug text not null unique,
  name text not null,
  name_uz text,
  name_ru text,
  description text,
  sort_order integer not null default 0,
  image_url text,
  image_source text not null default 'placeholder'
    check (image_source in ('restaurant', 'ai-generated', 'placeholder')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_categories_sort_order
  on public.categories (sort_order) where is_active = true;

-- ─── 2. products ──────────────────────────────────────────────────────────────
create table if not exists public.products (
  id text primary key,
  slug text not null unique,
  category_id text not null references public.categories(id) on delete restrict,
  name text not null,
  name_uz text,
  name_ru text,
  description text,
  description_verified boolean not null default false,
  price_cents integer check (price_cents is null or price_cents >= 0),
  price_verified boolean not null default false,
  image_url text,
  gallery jsonb not null default '[]'::jsonb,
  image_source text not null default 'placeholder'
    check (image_source in ('restaurant', 'ai-generated', 'placeholder')),
  is_published boolean not null default false,
  is_available boolean not null default false,
  is_featured boolean not null default false,
  is_hit boolean not null default false,
  is_vegetarian boolean not null default false,
  is_spicy boolean not null default false,
  review_flag text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Ensure column exists if table was previously created without it
alter table public.products
  add column if not exists is_published boolean not null default false;

create index if not exists idx_products_category_id on public.products (category_id);
create index if not exists idx_products_published on public.products (is_published, is_available);
create index if not exists idx_products_featured
  on public.products (is_featured) where is_published = true and is_available = true;

-- ─── 3. customers ─────────────────────────────────────────────────────────────
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  telegram_user_id bigint unique,
  telegram_username text,
  full_name text,
  phone text,
  email text,
  preferred_locale text not null default 'en'
    check (preferred_locale in ('en', 'uz', 'ru')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customers_auth_user_id on public.customers (auth_user_id);
create index if not exists idx_customers_telegram_user_id on public.customers (telegram_user_id);

-- ─── 4. admin_users (RBAC: owner | manager | kitchen | developer) ─────────────
create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  email text unique,
  telegram_user_id bigint unique,
  role text not null default 'kitchen'
    check (role in ('owner', 'manager', 'kitchen', 'developer')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_admin_users_auth_uid
  on public.admin_users (auth_user_id) where is_active = true;
create index if not exists idx_admin_users_tg_uid
  on public.admin_users (telegram_user_id) where is_active = true;

-- ─── RBAC Helper Functions (security definer, no recursive RLS) ───────────────
create or replace function public.current_admin_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.admin_users
  where auth_user_id = auth.uid()
    and is_active = true
  limit 1;
$$;

create or replace function public.has_admin_role(p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where auth_user_id = auth.uid()
      and is_active = true
      and role = any(p_roles)
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_admin_role(array['owner', 'manager', 'kitchen', 'developer']);
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_admin_role(array['owner']);
$$;

create or replace function public.is_owner_or_manager()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_admin_role(array['owner', 'manager']);
$$;

create or replace function public.can_manage_payments()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_admin_role(array['owner', 'manager']);
$$;

create or replace function public.can_manage_menu()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_admin_role(array['owner', 'manager', 'developer']);
$$;

create or replace function public.can_manage_kitchen()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_admin_role(array['owner', 'manager', 'kitchen']);
$$;

create or replace function public.can_manage_settings()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_admin_role(array['owner', 'developer']);
$$;

create or replace function public.current_customer_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id
  from public.customers
  where auth_user_id = auth.uid()
  limit 1;
$$;

-- ─── 5. orders ────────────────────────────────────────────────────────────────
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  idempotency_key text unique,
  customer_id uuid references public.customers(id) on delete set null,
  fulfillment_type text not null check (fulfillment_type in ('pickup', 'delivery')),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled')),
  payment_status text not null default 'AWAITING_PAYMENT'
    check (payment_status in ('AWAITING_PAYMENT', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'RECHECK_REQUIRED', 'CANCELLED')),
  kitchen_sent boolean not null default false,
  kitchen_sent_at timestamptz,
  currency text not null default 'USD',
  subtotal_cents integer not null check (subtotal_cents >= 0),
  tax_cents integer check (tax_cents is null or tax_cents >= 0),
  delivery_fee_cents integer check (delivery_fee_cents is null or delivery_fee_cents >= 0),
  tip_cents integer check (tip_cents is null or tip_cents >= 0),
  total_cents integer not null check (total_cents >= 0),
  contact_name text not null,
  contact_phone text not null,
  delivery_address jsonb,
  requested_time text,
  notes text,
  -- SHA-256 hash of opaque guest/Telegram order access token (never exposed publicly)
  order_access_token_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Prevent unpaid orders from being sent to kitchen or entering fulfillment
  constraint chk_orders_kitchen_requires_approved_payment
    check (kitchen_sent = false or payment_status = 'APPROVED'),
  constraint chk_orders_fulfillment_requires_approved_payment
    check (
      status not in ('accepted', 'preparing', 'ready', 'out_for_delivery', 'completed')
      or payment_status = 'APPROVED'
    ),
  constraint chk_orders_kitchen_sent_timestamp
    check ((kitchen_sent = false and kitchen_sent_at is null) or (kitchen_sent = true and kitchen_sent_at is not null))
);

alter table public.orders
  add column if not exists order_access_token_hash text;

create index if not exists idx_orders_customer_id on public.orders (customer_id, created_at desc);
create index if not exists idx_orders_status on public.orders (status, payment_status);
create index if not exists idx_orders_created_at on public.orders (created_at desc);
create index if not exists idx_orders_kitchen_queue
  on public.orders (kitchen_sent, status, created_at asc)
  where payment_status = 'APPROVED';

-- Prevent duplicate kitchen dispatch flag resets (true -> false or changing kitchen_sent_at)
create or replace function public.guard_order_kitchen_dispatch()
returns trigger
language plpgsql
as $$
begin
  if old.kitchen_sent = true then
    if new.kitchen_sent = false then
      raise exception 'Order % has already been sent to the kitchen and cannot be reset.', old.order_number;
    end if;
    if new.kitchen_sent_at is distinct from old.kitchen_sent_at then
      raise exception 'Kitchen dispatch timestamp for order % is immutable once sent.', old.order_number;
    end if;
  end if;
  return new;
end;
$$;

-- Restrict kitchen role strictly to permitted preparation status transitions.
-- Blocks kitchen from modifying prices, customer info, payment fields, or cancelling.
create or replace function public.restrict_kitchen_order_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Apply only when executed by an authenticated user with the `kitchen` role
  if auth.uid() is not null and public.current_admin_role() = 'kitchen' then
    if new.order_number is distinct from old.order_number
      or new.idempotency_key is distinct from old.idempotency_key
      or new.customer_id is distinct from old.customer_id
      or new.fulfillment_type is distinct from old.fulfillment_type
      or new.payment_status is distinct from old.payment_status
      or new.kitchen_sent is distinct from old.kitchen_sent
      or new.kitchen_sent_at is distinct from old.kitchen_sent_at
      or new.currency is distinct from old.currency
      or new.subtotal_cents is distinct from old.subtotal_cents
      or new.tax_cents is distinct from old.tax_cents
      or new.delivery_fee_cents is distinct from old.delivery_fee_cents
      or new.tip_cents is distinct from old.tip_cents
      or new.total_cents is distinct from old.total_cents
      or new.contact_name is distinct from old.contact_name
      or new.contact_phone is distinct from old.contact_phone
      or new.delivery_address is distinct from old.delivery_address
      or new.requested_time is distinct from old.requested_time
      or new.notes is distinct from old.notes
      or new.order_access_token_hash is distinct from old.order_access_token_hash
      or new.created_at is distinct from old.created_at
    then
      raise exception 'Kitchen staff may only update order preparation status.';
    end if;

    if new.status is distinct from old.status then
      if not (
        (old.status = 'accepted' and new.status = 'preparing')
        or (old.status = 'preparing' and new.status = 'ready')
        or (old.status = 'ready' and old.fulfillment_type = 'pickup' and new.status = 'completed')
        or (old.status = 'ready' and old.fulfillment_type = 'delivery' and new.status = 'out_for_delivery')
        or (old.status = 'out_for_delivery' and old.fulfillment_type = 'delivery' and new.status = 'completed')
      ) then
        raise exception 'Kitchen staff cannot transition order from % to %.', old.status, new.status;
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_orders_restrict_kitchen_updates on public.orders;
create trigger trg_orders_restrict_kitchen_updates
  before update on public.orders
  for each row execute function public.restrict_kitchen_order_updates();

drop trigger if exists trg_orders_guard_kitchen_dispatch on public.orders;
create trigger trg_orders_guard_kitchen_dispatch
  before update on public.orders
  for each row execute function public.guard_order_kitchen_dispatch();

-- ─── 6. order_items ───────────────────────────────────────────────────────────
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id text not null references public.products(id) on delete restrict,
  product_name_snapshot text not null,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  quantity integer not null check (quantity > 0 and quantity <= 99),
  line_total_cents integer not null check (line_total_cents = unit_price_cents * quantity),
  special_instructions text,
  created_at timestamptz not null default now()
);

create index if not exists idx_order_items_order_id on public.order_items (order_id);

-- ─── 7. restaurant_settings ───────────────────────────────────────────────────
create table if not exists public.restaurant_settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default false,
  description text,
  updated_by uuid references public.admin_users(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.restaurant_settings
  add column if not exists is_public boolean not null default false;

-- ─── 8. order_status_history (append-only audit trail) ───────────────────────
create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  previous_status text,
  next_status text not null,
  changed_by text,
  actor_type text not null default 'system'
    check (actor_type in ('customer', 'admin_web', 'admin_telegram', 'system')),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_order_status_history_order_id
  on public.order_status_history (order_id, created_at desc);

drop trigger if exists trg_order_status_history_immutable on public.order_status_history;
create trigger trg_order_status_history_immutable
  before update or delete on public.order_status_history
  for each row execute function public.prevent_audit_mutation();

-- ─── 9. notifications ─────────────────────────────────────────────────────────
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) on delete cascade,
  order_id uuid references public.orders(id) on delete cascade,
  channel text not null default 'in_app'
    check (channel in ('in_app', 'telegram_customer_bot', 'telegram_payment_bot')),
  event_type text not null,
  title text not null,
  body text not null,
  payload jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_customer_id
  on public.notifications (customer_id, created_at desc);
create index if not exists idx_notifications_order_id
  on public.notifications (order_id);

-- ─── Manual Payment & Receipt Verification Tables (5) ─────────────────────────
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'USD',
  status text not null default 'AWAITING_PAYMENT'
    check (status in ('AWAITING_PAYMENT', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'RECHECK_REQUIRED', 'CANCELLED')),
  latest_receipt_id uuid,
  latest_submission_id text,
  reviewed_by text,
  reviewed_at timestamptz,
  rejection_reason text,
  confirmed_funds_received boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Composite unique key so payment_receipts can prove payment + order ownership
  constraint uq_payments_id_order unique (id, order_id),
  -- Strictly require valid receipt AND explicit funds confirmation before APPROVED
  constraint chk_payments_approval_requires_receipt_and_funds
    check (
      status <> 'APPROVED'
      or (confirmed_funds_received = true and latest_receipt_id is not null)
    )
);

create index if not exists idx_payments_status on public.payments (status, updated_at desc);

create table if not exists public.payment_receipts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null,
  order_id uuid not null,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 8388608),
  sha256_hash text not null,
  is_duplicate_flagged boolean not null default false,
  uploaded_by uuid references public.customers(id) on delete set null,
  created_at timestamptz not null default now(),
  -- Composite FK guarantees receipt belongs to the exact matching payment AND order
  constraint fk_receipts_payment_and_order
    foreign key (payment_id, order_id)
    references public.payments(id, order_id)
    on delete cascade,
  -- Composite unique keys for downstream strict FKs
  constraint uq_receipts_id_payment unique (id, payment_id),
  constraint uq_receipts_id_payment_order unique (id, payment_id, order_id)
);

create index if not exists idx_payment_receipts_order_id on public.payment_receipts (order_id, created_at desc);
create index if not exists idx_payment_receipts_sha256 on public.payment_receipts (sha256_hash);

-- Guarantee payments.latest_receipt_id ALWAYS belongs to THAT exact payment & order
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'fk_payments_latest_receipt_matches'
  ) then
    alter table public.payments
      add constraint fk_payments_latest_receipt_matches
      foreign key (latest_receipt_id, id, order_id)
      references public.payment_receipts(id, payment_id, order_id)
      deferrable initially deferred;
  end if;
end $$;

create table if not exists public.payment_attempts (
  id uuid primary key default gen_random_uuid(),
  submission_id text not null unique,
  payment_id uuid not null references public.payments(id) on delete cascade,
  receipt_id uuid not null,
  attempt_number integer not null check (attempt_number > 0),
  status text not null
    check (status in ('PENDING_REVIEW', 'APPROVED', 'REJECTED', 'RECHECK_REQUIRED', 'CANCELLED')),
  admin_telegram_message_id bigint,
  submitted_at timestamptz not null default now(),
  reviewed_by text,
  reviewed_at timestamptz,
  rejection_reason text,
  constraint uq_payment_attempts_payment_num unique (payment_id, attempt_number),
  -- Composite FK guarantees receipt belongs to the same payment as the attempt
  constraint fk_attempts_receipt_matches_payment
    foreign key (receipt_id, payment_id)
    references public.payment_receipts(id, payment_id)
    on delete restrict
);

create index if not exists idx_payment_attempts_payment_id
  on public.payment_attempts (payment_id, attempt_number desc);

create table if not exists public.payment_settings (
  id integer primary key default 1 check (id = 1),
  is_configured boolean not null default false,
  method_label text not null default 'Manual Bank Transfer (Not Yet Configured)',
  recipient_name text not null default '',
  destination_details text not null default '',
  instructions text not null default 'Include your unique Order ID in the transfer memo, then upload a clear receipt photo.',
  updated_by uuid references public.admin_users(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Safe customer-facing RPC exposing ONLY approved public transfer instructions
create or replace function public.get_public_payment_instructions()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case
    when exists (select 1 from public.payment_settings where id = 1 and is_configured = true) then
      (
        select jsonb_build_object(
          'is_configured', true,
          'method_label', method_label,
          'recipient_name', recipient_name,
          'destination_details', destination_details,
          'instructions', instructions
        )
        from public.payment_settings
        where id = 1
      )
    else
      jsonb_build_object(
        'is_configured', false,
        'method_label', 'Manual Bank Transfer (Pending Setup)',
        'instructions', 'Payment instructions will appear here once configured by the restaurant owner.'
      )
  end;
$$;

grant execute on function public.get_public_payment_instructions() to anon, authenticated, service_role;

-- ─── Append-only payment audit logs ───────────────────────────────────────────
create table if not exists public.payment_audit_logs (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid references public.payments(id) on delete restrict,
  order_id uuid references public.orders(id) on delete restrict,
  submission_id text,
  actor_type text not null
    check (actor_type in ('customer', 'admin_web', 'admin_telegram', 'system')),
  actor_id text,
  action text not null,
  previous_status text,
  next_status text,
  note text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_payment_audit_logs_order_id
  on public.payment_audit_logs (order_id, created_at desc);

drop trigger if exists trg_payment_audit_logs_immutable on public.payment_audit_logs;
create trigger trg_payment_audit_logs_immutable
  before update or delete on public.payment_audit_logs
  for each row execute function public.prevent_audit_mutation();

-- ─── Triggers for updated_at (idempotent) ─────────────────────────────────────
drop trigger if exists trg_categories_updated_at on public.categories;
create trigger trg_categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists trg_customers_updated_at on public.customers;
create trigger trg_customers_updated_at before update on public.customers
  for each row execute function public.set_updated_at();

drop trigger if exists trg_admin_users_updated_at on public.admin_users;
create trigger trg_admin_users_updated_at before update on public.admin_users
  for each row execute function public.set_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- Prevent approving payment for a cancelled order at the database trigger layer
create or replace function public.block_approve_cancelled_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_status text;
begin
  if new.status = 'APPROVED' and (old.status is distinct from 'APPROVED') then
    select status into v_order_status from public.orders where id = new.order_id;
    if v_order_status = 'cancelled' then
      raise exception 'Cancelled orders cannot have their payment approved.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_payments_block_approve_cancelled on public.payments;
create trigger trg_payments_block_approve_cancelled
  before update on public.payments
  for each row execute function public.block_approve_cancelled_order();

drop trigger if exists trg_payments_updated_at on public.payments;
create trigger trg_payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

drop trigger if exists trg_payment_settings_updated_at on public.payment_settings;
create trigger trg_payment_settings_updated_at before update on public.payment_settings
  for each row execute function public.set_updated_at();

drop trigger if exists trg_restaurant_settings_updated_at on public.restaurant_settings;
create trigger trg_restaurant_settings_updated_at before update on public.restaurant_settings
  for each row execute function public.set_updated_at();

-- ─── TRUSTED SERVER-ONLY RPC: create_order_atomic ─────────────────────────────
create or replace function public.create_order_atomic(
  p_idempotency_key text,
  p_customer_id uuid,
  p_fulfillment_type text,
  p_contact_name text,
  p_contact_phone text,
  p_delivery_address jsonb,
  p_requested_time text,
  p_notes text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.orders%rowtype;
  v_order_id uuid;
  v_order_number text;
  v_payment_id uuid;
  v_subtotal integer := 0;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_line_total integer;
begin
  -- Validate customer ownership/existence when supplied
  if p_customer_id is not null then
    if not exists (select 1 from public.customers where id = p_customer_id) then
      raise exception 'Invalid customer_id: customer record does not exist';
    end if;
  end if;

  -- Idempotency check (scoped to the same customer when present)
  if p_idempotency_key is not null and length(trim(p_idempotency_key)) > 0 then
    select * into v_existing from public.orders where idempotency_key = trim(p_idempotency_key);
    if found then
      if p_customer_id is not null and v_existing.customer_id is distinct from p_customer_id then
        raise exception 'Idempotency key conflict across customers';
      end if;
      return jsonb_build_object(
        'duplicate', true,
        'order_id', v_existing.id,
        'order_number', v_existing.order_number,
        'subtotal_cents', v_existing.subtotal_cents,
        'total_cents', v_existing.total_cents,
        'payment_status', v_existing.payment_status
      );
    end if;
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Order must contain at least one item';
  end if;

  -- Validate every product against published, available, verified DB rows
  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_product
    from public.products
    where id = (v_item->>'product_id');

    if not found then
      raise exception 'Product not found: %', (v_item->>'product_id');
    end if;

    if not v_product.is_published or not v_product.is_available or not v_product.price_verified or v_product.price_cents is null then
      raise exception 'Product is unavailable for ordering: %', v_product.name;
    end if;

    v_qty := (v_item->>'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 99 then
      raise exception 'Invalid quantity for product: %', v_product.name;
    end if;

    v_subtotal := v_subtotal + (v_product.price_cents * v_qty);
  end loop;

  v_order_number := 'TGH-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  -- Generate opaque access token so guest & Telegram Mini App customers can
  -- securely upload receipts via server API without requiring Supabase Auth.
  -- Only the SHA-256 hash is stored in the database.
  declare
    v_access_token text := encode(gen_random_bytes(24), 'hex');
    v_access_token_hash text := encode(digest(v_access_token, 'sha256'), 'hex');
  begin
    insert into public.orders (
      order_number, idempotency_key, customer_id, fulfillment_type,
      status, payment_status, kitchen_sent, currency,
      subtotal_cents, tax_cents, delivery_fee_cents, tip_cents, total_cents,
      contact_name, contact_phone, delivery_address, requested_time, notes,
      order_access_token_hash
    )
    values (
      v_order_number, nullif(trim(p_idempotency_key), ''), p_customer_id, p_fulfillment_type,
      'pending', 'AWAITING_PAYMENT', false, 'USD',
      v_subtotal, null, null, null, v_subtotal,
      trim(p_contact_name), trim(p_contact_phone), p_delivery_address,
      p_requested_time, p_notes, v_access_token_hash
    )
    returning id into v_order_id;

    for v_item in select * from jsonb_array_elements(p_items) loop
      select * into v_product from public.products where id = (v_item->>'product_id');
      v_qty := (v_item->>'quantity')::integer;
      v_line_total := v_product.price_cents * v_qty;

      insert into public.order_items (
        order_id, product_id, product_name_snapshot,
        unit_price_cents, quantity, line_total_cents, special_instructions
      ) values (
        v_order_id, v_product.id, v_product.name,
        v_product.price_cents, v_qty, v_line_total,
        nullif(left(trim(coalesce(v_item->>'special_instructions', '')), 240), '')
      );
    end loop;

    insert into public.payments (order_id, amount_cents, currency, status)
    values (v_order_id, v_subtotal, 'USD', 'AWAITING_PAYMENT')
    returning id into v_payment_id;

    insert into public.order_status_history (order_id, previous_status, next_status, actor_type, note)
    values (v_order_id, null, 'pending', 'customer', 'Order created awaiting manual bank transfer verification.');

    insert into public.payment_audit_logs (payment_id, order_id, actor_type, action, next_status, note)
    values (v_payment_id, v_order_id, 'customer', 'ORDER_CREATED_AWAITING_PAYMENT', 'AWAITING_PAYMENT', 'Awaiting receipt upload.');

    return jsonb_build_object(
      'duplicate', false,
      'order_id', v_order_id,
      'order_number', v_order_number,
      'payment_id', v_payment_id,
      'subtotal_cents', v_subtotal,
      'total_cents', v_subtotal,
      'payment_status', 'AWAITING_PAYMENT',
      'order_access_token', v_access_token
    );
  end;
end;
$$;

-- Restrict create_order_atomic strictly to trusted server (`service_role`)
revoke all on function public.create_order_atomic(text, uuid, text, text, text, jsonb, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_order_atomic(text, uuid, text, text, text, jsonb, text, text, jsonb) to service_role;

-- ─── TRUSTED SERVER-ONLY RPC: record_receipt_submission_atomic ────────────────
-- Allows guest checkout & Telegram Mini App customers to upload receipts
-- securely through server API with verified ownership (access token hash,
-- Supabase auth UID, OR HMAC-verified Telegram user ID).
create or replace function public.record_receipt_submission_atomic(
  p_order_number text,
  p_owner_verified boolean,
  p_storage_path text,
  p_mime_type text,
  p_file_size_bytes integer,
  p_sha256_hash text,
  p_uploaded_by uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_payment public.payments%rowtype;
  v_receipt_id uuid;
  v_submission_id text;
  v_attempt_num integer;
  v_is_dup boolean := false;
  v_now timestamptz := now();
begin
  if p_owner_verified is distinct from true then
    raise exception 'Order ownership verification is required to upload a receipt';
  end if;

  select * into v_order from public.orders where order_number = trim(p_order_number) for update;
  if not found then
    raise exception 'Order not found';
  end if;

  if v_order.status = 'cancelled' then
    raise exception 'Cannot upload receipt for a cancelled order';
  end if;

  select * into v_payment from public.payments where order_id = v_order.id for update;
  if not found then
    raise exception 'Payment record not found';
  end if;

  if v_payment.status in ('APPROVED', 'CANCELLED') then
    raise exception 'Cannot upload receipt for payment in status %', v_payment.status;
  end if;

  if p_mime_type not in ('image/jpeg', 'image/png', 'image/webp') then
    raise exception 'Unsupported receipt MIME type: %', p_mime_type;
  end if;

  if p_file_size_bytes is null or p_file_size_bytes <= 0 or p_file_size_bytes > 8388608 then
    raise exception 'Receipt file size must be between 1 byte and 8MB';
  end if;

  -- Flag identical SHA-256 receipt submissions across all orders for review
  select exists (
    select 1 from public.payment_receipts where sha256_hash = p_sha256_hash
  ) into v_is_dup;

  insert into public.payment_receipts (
    payment_id, order_id, storage_path, mime_type,
    file_size_bytes, sha256_hash, is_duplicate_flagged, uploaded_by
  )
  values (
    v_payment.id, v_order.id, p_storage_path, p_mime_type,
    p_file_size_bytes, p_sha256_hash, v_is_dup, p_uploaded_by
  )
  returning id into v_receipt_id;

  select coalesce(max(attempt_number), 0) + 1 into v_attempt_num
  from public.payment_attempts where payment_id = v_payment.id;

  v_submission_id := 'SUB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  insert into public.payment_attempts (
    submission_id, payment_id, receipt_id, attempt_number, status, submitted_at
  )
  values (
    v_submission_id, v_payment.id, v_receipt_id, v_attempt_num, 'PENDING_REVIEW', v_now
  );

  update public.payments
  set status = 'PENDING_REVIEW',
      latest_receipt_id = v_receipt_id,
      latest_submission_id = v_submission_id,
      rejection_reason = null
  where id = v_payment.id;

  update public.orders
  set payment_status = 'PENDING_REVIEW'
  where id = v_order.id;

  insert into public.payment_audit_logs (
    payment_id, order_id, submission_id, actor_type, action,
    previous_status, next_status, note, metadata
  )
  values (
    v_payment.id, v_order.id, v_submission_id, 'customer',
    case when v_is_dup then 'RECEIPT_SUBMITTED_DUPLICATE_FLAGGED' else 'RECEIPT_SUBMITTED' end,
    v_payment.status, 'PENDING_REVIEW',
    case when v_is_dup then 'Receipt uploaded (duplicate SHA-256 flagged for admin review).' else 'Receipt uploaded and queued for manual review.' end,
    jsonb_build_object('attempt_number', v_attempt_num, 'mime_type', p_mime_type, 'size_bytes', p_file_size_bytes)
  );

  return jsonb_build_object(
    'ok', true,
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'payment_id', v_payment.id,
    'receipt_id', v_receipt_id,
    'submission_id', v_submission_id,
    'attempt_number', v_attempt_num,
    'duplicate_flagged', v_is_dup,
    'payment_status', 'PENDING_REVIEW'
  );
end;
$$;

revoke all on function public.record_receipt_submission_atomic(text, boolean, text, text, integer, text, uuid) from public, anon, authenticated;
grant execute on function public.record_receipt_submission_atomic(text, boolean, text, text, integer, text, uuid) to service_role;

-- ─── TRUSTED SERVER-ONLY RPC: approve_payment_atomic ──────────────────────────
create or replace function public.approve_payment_atomic(
  p_order_id uuid,
  p_submission_id text,
  p_reviewer text,
  p_actor_type text,
  p_confirmed_funds_received boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_payment public.payments%rowtype;
  v_attempt public.payment_attempts%rowtype;
  v_now timestamptz := now();
  v_already_dispatched boolean := false;
begin
  if p_confirmed_funds_received is distinct from true then
    raise exception 'Explicit confirmation that funds were received in the bank account is required';
  end if;

  if p_actor_type not in ('admin_web', 'admin_telegram') then
    raise exception 'Unauthorized actor type for payment approval';
  end if;

  -- Lock order and payment rows atomically to prevent race/duplicate approvals
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;

  select * into v_payment from public.payments where order_id = p_order_id for update;
  if not found then
    raise exception 'Payment record not found';
  end if;

  if v_payment.status = 'APPROVED' then
    raise exception 'Duplicate approval blocked: payment is already APPROVED';
  end if;

  if v_order.status = 'cancelled' or v_payment.status = 'CANCELLED' then
    raise exception 'Cancelled orders cannot be approved';
  end if;

  if v_payment.status <> 'PENDING_REVIEW' then
    raise exception 'Payment cannot be approved from status %', v_payment.status;
  end if;

  if v_payment.latest_receipt_id is null then
    raise exception 'Valid payment receipt is required before approval';
  end if;

  -- Verify receipt strictly belongs to THIS payment & order
  if not exists (
    select 1 from public.payment_receipts
    where id = v_payment.latest_receipt_id
      and payment_id = v_payment.id
      and order_id = v_order.id
  ) then
    raise exception 'Receipt ownership integrity check failed';
  end if;

  -- Prevent approving an outdated receipt submission
  if p_submission_id is null or v_payment.latest_submission_id is distinct from p_submission_id then
    raise exception 'Cannot approve outdated or mismatched receipt submission';
  end if;

  select * into v_attempt
  from public.payment_attempts
  where submission_id = p_submission_id
    and payment_id = v_payment.id
  for update;

  if not found then
    raise exception 'Payment attempt not found for submission %', p_submission_id;
  end if;

  v_already_dispatched := v_order.kitchen_sent;

  update public.payments
  set status = 'APPROVED',
      confirmed_funds_received = true,
      reviewed_by = p_reviewer,
      reviewed_at = v_now,
      rejection_reason = null
  where id = v_payment.id;

  update public.payment_attempts
  set status = 'APPROVED',
      reviewed_by = p_reviewer,
      reviewed_at = v_now,
      rejection_reason = null
  where id = v_attempt.id;

  update public.orders
  set payment_status = 'APPROVED',
      status = 'accepted',
      kitchen_sent = true,
      kitchen_sent_at = coalesce(kitchen_sent_at, v_now)
  where id = v_order.id;

  insert into public.order_status_history (order_id, previous_status, next_status, changed_by, actor_type, note)
  values (v_order.id, v_order.status, 'accepted', p_reviewer, p_actor_type, 'Payment approved after funds confirmation.');

  insert into public.payment_audit_logs (
    payment_id, order_id, submission_id, actor_type, actor_id,
    action, previous_status, next_status, note
  )
  values (
    v_payment.id, v_order.id, p_submission_id, p_actor_type, p_reviewer,
    'PAYMENT_APPROVED', v_payment.status, 'APPROVED',
    case when v_already_dispatched then 'Approved (kitchen already notified).' else 'Approved & sent to kitchen once.' end
  );

  insert into public.notifications (customer_id, order_id, channel, event_type, title, body)
  values (
    v_order.customer_id, v_order.id, 'telegram_customer_bot', 'PAYMENT_APPROVED',
    'Payment Confirmed',
    'Payment confirmed! Your order has been accepted.'
  );

  return jsonb_build_object(
    'ok', true,
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'payment_status', 'APPROVED',
    'order_status', 'accepted',
    'kitchen_dispatch_required', (not v_already_dispatched)
  );
end;
$$;

revoke all on function public.approve_payment_atomic(uuid, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.approve_payment_atomic(uuid, text, text, text, boolean) to service_role;

-- ─── TRUSTED SERVER-ONLY RPC: reject_payment_atomic / request_recheck_atomic ─
create or replace function public.review_payment_non_approval_atomic(
  p_order_id uuid,
  p_submission_id text,
  p_action text, -- 'reject' | 'recheck'
  p_reason text,
  p_reviewer text,
  p_actor_type text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_payment public.payments%rowtype;
  v_next_status text;
  v_message text;
  v_now timestamptz := now();
begin
  if p_action not in ('reject', 'recheck') then
    raise exception 'Invalid non-approval action: %', p_action;
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  select * into v_payment from public.payments where order_id = p_order_id for update;
  if not found then
    raise exception 'Order or payment not found';
  end if;

  if v_payment.status = 'APPROVED' then
    raise exception 'Cannot reject or recheck an already APPROVED payment';
  end if;

  if v_order.status = 'cancelled' or v_payment.status = 'CANCELLED' then
    raise exception 'Cancelled orders cannot be reviewed';
  end if;

  if v_payment.status <> 'PENDING_REVIEW' then
    raise exception 'Payment can only be rejected or marked for recheck from PENDING_REVIEW (current: %)', v_payment.status;
  end if;

  -- Strictly require valid latest submission ID AND matching receipt for every review action
  if p_submission_id is null or length(trim(p_submission_id)) = 0 then
    raise exception 'A valid latest submission ID is required for payment review';
  end if;

  if v_payment.latest_submission_id is distinct from trim(p_submission_id) then
    raise exception 'Cannot review an outdated or mismatched receipt submission';
  end if;

  if v_payment.latest_receipt_id is null then
    raise exception 'A valid receipt belonging to this payment and order is required for review';
  end if;

  if not exists (
    select 1 from public.payment_receipts r
    where r.id = v_payment.latest_receipt_id
      and r.payment_id = v_payment.id
      and r.order_id = v_order.id
  ) then
    raise exception 'Receipt ownership integrity check failed';
  end if;

  if not exists (
    select 1 from public.payment_attempts a
    where a.submission_id = trim(p_submission_id)
      and a.payment_id = v_payment.id
      and a.receipt_id = v_payment.latest_receipt_id
  ) then
    raise exception 'Matching payment attempt not found for submission %', p_submission_id;
  end if;

  if p_action = 'reject' then
    v_next_status := 'REJECTED';
    v_message := 'We could not verify your payment. Please check your transfer and upload the correct receipt.';
  else
    v_next_status := 'RECHECK_REQUIRED';
    v_message := 'We have not received your payment yet. Please check your bank transaction status. If you have already been charged, do not send another payment. Contact the restaurant for assistance.';
  end if;

  update public.payments
  set status = v_next_status,
      reviewed_by = p_reviewer,
      reviewed_at = v_now,
      rejection_reason = case when p_action = 'reject' then nullif(trim(p_reason), '') else null end
  where id = v_payment.id;

  update public.payment_attempts
  set status = v_next_status,
      reviewed_by = p_reviewer,
      reviewed_at = v_now,
      rejection_reason = case when p_action = 'reject' then nullif(trim(p_reason), '') else null end
  where submission_id = v_payment.latest_submission_id
    and payment_id = v_payment.id;

  update public.orders
  set payment_status = v_next_status
  where id = v_order.id;

  insert into public.payment_audit_logs (
    payment_id, order_id, submission_id, actor_type, actor_id,
    action, previous_status, next_status, note
  )
  values (
    v_payment.id, v_order.id, v_payment.latest_submission_id, p_actor_type, p_reviewer,
    case when p_action = 'reject' then 'PAYMENT_REJECTED' else 'PAYMENT_RECHECK_REQUESTED' end,
    v_payment.status, v_next_status,
    coalesce(nullif(trim(p_reason), ''), v_next_status)
  );

  insert into public.notifications (customer_id, order_id, channel, event_type, title, body)
  values (
    v_order.customer_id, v_order.id, 'telegram_customer_bot', v_next_status,
    case when p_action = 'reject' then 'Payment Verification Issue' else 'Payment Recheck Required' end,
    v_message
  );

  return jsonb_build_object(
    'ok', true,
    'order_id', v_order.id,
    'payment_status', v_next_status
  );
end;
$$;

revoke all on function public.review_payment_non_approval_atomic(uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.review_payment_non_approval_atomic(uuid, text, text, text, text, text) to service_role;

-- ─── Row Level Security (RLS) — Role-Based Matrix ─────────────────────────────
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.customers enable row level security;
alter table public.admin_users enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.restaurant_settings enable row level security;
alter table public.order_status_history enable row level security;
alter table public.notifications enable row level security;
alter table public.payments enable row level security;
alter table public.payment_receipts enable row level security;
alter table public.payment_attempts enable row level security;
alter table public.payment_settings enable row level security;
alter table public.payment_audit_logs enable row level security;

-- categories: public reads active; owner/manager/developer write
drop policy if exists categories_public_read on public.categories;
create policy categories_public_read on public.categories
  for select using (is_active = true or public.can_manage_menu());

drop policy if exists categories_admin_write on public.categories;
create policy categories_admin_write on public.categories
  for all using (public.can_manage_menu()) with check (public.can_manage_menu());

-- products: public reads ONLY published rows; owner/manager/developer manage
drop policy if exists products_public_read on public.products;
create policy products_public_read on public.products
  for select using (is_published = true or public.can_manage_menu());

drop policy if exists products_admin_write on public.products;
create policy products_admin_write on public.products
  for all using (public.can_manage_menu()) with check (public.can_manage_menu());

-- restaurant_settings: public reads ONLY rows flagged is_public = true; owner/developer manage
drop policy if exists restaurant_settings_public_read on public.restaurant_settings;
create policy restaurant_settings_public_read on public.restaurant_settings
  for select using (is_public = true or public.is_admin());

drop policy if exists restaurant_settings_admin_write on public.restaurant_settings;
create policy restaurant_settings_admin_write on public.restaurant_settings
  for all using (public.can_manage_settings()) with check (public.can_manage_settings());

-- payment_settings: NO direct public read! Owner/manager read; ONLY owner writes!
drop policy if exists payment_settings_public_read on public.payment_settings;
drop policy if exists payment_settings_admin_read on public.payment_settings;
create policy payment_settings_admin_read on public.payment_settings
  for select using (public.can_manage_payments());

drop policy if exists payment_settings_admin_write on public.payment_settings;
create policy payment_settings_admin_write on public.payment_settings
  for all using (public.is_owner()) with check (public.is_owner());

-- customers: self read/update; owner/manager read all
drop policy if exists customers_self_read on public.customers;
create policy customers_self_read on public.customers
  for select using (auth_user_id = auth.uid() or public.is_owner_or_manager());

drop policy if exists customers_self_update on public.customers;
create policy customers_self_update on public.customers
  for update using (auth_user_id = auth.uid() or public.is_owner())
  with check (auth_user_id = auth.uid() or public.is_owner());

-- admin_users: strictly owner manages; active admins can view own row
drop policy if exists admin_users_admin_only on public.admin_users;
drop policy if exists admin_users_self_read on public.admin_users;
create policy admin_users_self_read on public.admin_users
  for select using (auth_user_id = auth.uid() or public.is_owner());

drop policy if exists admin_users_owner_write on public.admin_users;
create policy admin_users_owner_write on public.admin_users
  for all using (public.is_owner()) with check (public.is_owner());

-- orders: customer owns read; kitchen reads APPROVED orders; owner/manager full read
-- NOTE: developer role intentionally does NOT have access to customer PII/orders
drop policy if exists orders_owner_or_admin_read on public.orders;
create policy orders_owner_or_admin_read on public.orders
  for select using (
    customer_id = public.current_customer_id()
    or public.is_owner_or_manager()
    or (public.current_admin_role() = 'kitchen' and payment_status = 'APPROVED')
  );

drop policy if exists orders_admin_write on public.orders;
drop policy if exists orders_kitchen_update on public.orders;
create policy orders_kitchen_update on public.orders
  for update using (public.can_manage_kitchen() and payment_status = 'APPROVED')
  with check (public.can_manage_kitchen() and payment_status = 'APPROVED');

-- order_items: scoped to parent order readability (no developer PII exposure)
drop policy if exists order_items_owner_or_admin_read on public.order_items;
create policy order_items_owner_or_admin_read on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (
          o.customer_id = public.current_customer_id()
          or public.is_owner_or_manager()
          or (public.current_admin_role() = 'kitchen' and o.payment_status = 'APPROVED')
        )
    )
  );

drop policy if exists order_items_admin_write on public.order_items;
create policy order_items_admin_write on public.order_items
  for insert with check (public.is_owner());

-- order_status_history: append-only (SELECT & authorized INSERT only; zero UPDATE/DELETE)
drop policy if exists order_status_history_owner_or_admin_read on public.order_status_history;
create policy order_status_history_owner_or_admin_read on public.order_status_history
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (
          o.customer_id = public.current_customer_id()
          or public.is_owner_or_manager()
          or (public.current_admin_role() = 'kitchen' and o.payment_status = 'APPROVED')
        )
    )
  );

drop policy if exists order_status_history_admin_write on public.order_status_history;
drop policy if exists order_status_history_admin_insert on public.order_status_history;
create policy order_status_history_admin_insert on public.order_status_history
  for insert with check (public.can_manage_kitchen());

-- notifications: customer reads/marks-read own; owner/manager read (no developer PII exposure)
drop policy if exists notifications_owner_or_admin_read on public.notifications;
create policy notifications_owner_or_admin_read on public.notifications
  for select using (
    customer_id = public.current_customer_id()
    or public.is_owner_or_manager()
  );

drop policy if exists notifications_owner_update on public.notifications;
create policy notifications_owner_update on public.notifications
  for update using (customer_id = public.current_customer_id())
  with check (customer_id = public.current_customer_id());

drop policy if exists notifications_admin_write on public.notifications;
drop policy if exists notifications_admin_insert on public.notifications;
create policy notifications_admin_insert on public.notifications
  for insert with check (public.is_owner_or_manager());

-- payments, payment_receipts, payment_attempts: owner/manager review (kitchen & developer excluded!)
drop policy if exists payments_owner_or_admin_read on public.payments;
create policy payments_owner_or_admin_read on public.payments
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (o.customer_id = public.current_customer_id() or public.can_manage_payments())
    )
  );

drop policy if exists payments_admin_write on public.payments;

drop policy if exists payment_receipts_owner_or_admin_read on public.payment_receipts;
create policy payment_receipts_owner_or_admin_read on public.payment_receipts
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (o.customer_id = public.current_customer_id() or public.can_manage_payments())
    )
  );

drop policy if exists payment_receipts_admin_write on public.payment_receipts;

drop policy if exists payment_attempts_owner_or_admin_read on public.payment_attempts;
create policy payment_attempts_owner_or_admin_read on public.payment_attempts
  for select using (
    exists (
      select 1 from public.payments p
      join public.orders o on o.id = p.order_id
      where p.id = payment_id
        and (o.customer_id = public.current_customer_id() or public.can_manage_payments())
    )
  );

drop policy if exists payment_attempts_admin_write on public.payment_attempts;

-- payment_audit_logs: strictly APPEND-ONLY (owner/manager SELECT only; NO developer PII exposure; NO client mutations)
drop policy if exists payment_audit_logs_admin_read on public.payment_audit_logs;
create policy payment_audit_logs_admin_read on public.payment_audit_logs
  for select using (public.is_owner_or_manager());

drop policy if exists payment_audit_logs_admin_write on public.payment_audit_logs;

-- ─── Supabase Realtime Publication (RLS-enforced) ─────────────────────────────
alter table public.orders replica identity full;
alter table public.payments replica identity full;
alter table public.order_status_history replica identity full;
alter table public.notifications replica identity full;

do $$
declare
  v_table text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach v_table in array array['orders', 'payments', 'order_status_history', 'notifications'] loop
      if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = v_table
      ) then
        execute format('alter publication supabase_realtime add table public.%I', v_table);
      end if;
    end loop;
  end if;
end $$;
