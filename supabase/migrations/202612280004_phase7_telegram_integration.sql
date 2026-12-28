-- =============================================================================
-- Tashkent Grill House — Phase 7 Incremental Migration: Dual Telegram Bots
-- Non-destructive & idempotent: never drops or modifies executed migrations.
-- =============================================================================

-- ─── 1. Database-backed Telegram webhook update idempotency ──────────────────
create table if not exists public.telegram_processed_updates (
  bot_type text not null check (bot_type in ('customer', 'payment')),
  update_id bigint not null,
  event_kind text,
  processed_at timestamptz not null default now(),
  primary key (bot_type, update_id)
);

create index if not exists idx_tg_updates_processed_at
  on public.telegram_processed_updates (processed_at desc);

alter table public.telegram_processed_updates enable row level security;

drop policy if exists "tg_updates_admin_select" on public.telegram_processed_updates;
create policy "tg_updates_admin_select"
  on public.telegram_processed_updates
  for select
  using (public.has_admin_role(array['owner', 'developer']));

-- ─── 2. Notification delivery tracking columns ───────────────────────────────
alter table public.notifications
  add column if not exists delivery_status text not null default 'stored'
    check (delivery_status in ('stored', 'sent', 'failed', 'skipped'));

alter table public.notifications
  add column if not exists delivery_error text;

alter table public.notifications
  add column if not exists telegram_message_id bigint;

-- ─── 3. Track admin Telegram message metadata on payment_attempts ────────────
alter table public.payment_attempts
  add column if not exists admin_telegram_chat_id text;

-- ─── 4. Track customer's latest language preference safely ───────────────────
-- (preferred_locale already exists on public.customers with en|uz|ru check)
