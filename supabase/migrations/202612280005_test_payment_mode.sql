-- =============================================================================
-- Tashkent Grill House — Incremental Migration 0005 (Corrected):
-- TEST PAYMENT MODE & STRICT ISOLATION
--
-- Pre-condition: Migrations 0001, 0002, 0003, and 0004 already executed.
-- Non-destructive & idempotent: never drops tables or deletes existing data.
-- Does NOT modify previously executed migrations.
-- =============================================================================

-- ─── 1. Owner-controlled Test Mode columns on payment_settings ───────────────
alter table public.payment_settings
  add column if not exists test_mode_enabled boolean not null default false;

alter table public.payment_settings
  add column if not exists test_mode_tester_telegram_ids text not null default '';

alter table public.payment_settings
  add column if not exists test_mode_tester_emails text not null default '';

-- ─── 2. Strict isolation columns on orders, payments & payment_receipts ──────
alter table public.orders
  add column if not exists is_test boolean not null default false;

alter table public.payments
  add column if not exists is_test boolean not null default false;

alter table public.payments
  add column if not exists is_simulated_approval boolean not null default false;

alter table public.payment_receipts
  add column if not exists is_test boolean not null default false;

create index if not exists idx_orders_is_test
  on public.orders (is_test, created_at desc);

create index if not exists idx_payments_is_test
  on public.payments (is_test, status, updated_at desc);

create index if not exists idx_payment_receipts_is_test
  on public.payment_receipts (is_test, order_id);

-- ─── 3. Database-level constraints distinguishing REAL vs SIMULATED approvals ─
-- Real APPROVED payments MUST have confirmed_funds_received = true AND is_simulated_approval = false.
-- Test APPROVED payments MUST have is_simulated_approval = true AND confirmed_funds_received = false.
alter table public.payments
  drop constraint if exists chk_payments_approval_requires_receipt_and_funds;

alter table public.payments
  drop constraint if exists chk_payments_approval_integrity;

alter table public.payments
  add constraint chk_payments_approval_integrity
  check (
    status <> 'APPROVED'
    or (
      latest_receipt_id is not null
      and (
        (is_test = false and confirmed_funds_received = true and is_simulated_approval = false)
        or (is_test = true and is_simulated_approval = true and confirmed_funds_received = false)
      )
    )
  );

-- Test orders can NEVER be dispatched to the real kitchen
alter table public.orders
  drop constraint if exists chk_orders_test_never_sent_to_kitchen;

alter table public.orders
  add constraint chk_orders_test_never_sent_to_kitchen
  check (
    is_test = false
    or (kitchen_sent = false and kitchen_sent_at is null)
  );

-- ─── 4. Triggers enforcing matching & immutable is_test flags across tables ───
create or replace function public.guard_order_is_test_immutable()
returns trigger
language plpgsql
as $$
begin
  if old.is_test is distinct from new.is_test then
    -- Never allow converting a TEST order into a REAL order
    if old.is_test = true and new.is_test = false then
      raise exception 'Test order % cannot be converted into a real order.', old.order_number;
    end if;
    -- Allow initial false -> true tagging ONLY before any receipt/approval/kitchen activity
    if old.payment_status <> 'AWAITING_PAYMENT' or old.kitchen_sent = true or old.status <> 'pending' then
      raise exception 'is_test flag on order % is immutable once processed.', old.order_number;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_orders_guard_is_test on public.orders;
create trigger trg_orders_guard_is_test
  before update of is_test on public.orders
  for each row execute function public.guard_order_is_test_immutable();

-- AFTER UPDATE guarantees SELECT is_test FROM public.orders sees the new value
create or replace function public.sync_payment_is_test_after_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.is_test is distinct from new.is_test then
    update public.payments
    set is_test = new.is_test
    where order_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_orders_sync_payment_is_test on public.orders;
create trigger trg_orders_sync_payment_is_test
  after update of is_test on public.orders
  for each row execute function public.sync_payment_is_test_after_order();

create or replace function public.enforce_payment_matches_order_is_test()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_is_test boolean;
begin
  select is_test into v_order_is_test from public.orders where id = new.order_id;
  if found then
    new.is_test := coalesce(v_order_is_test, false);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_payments_match_order_is_test on public.payments;
create trigger trg_payments_match_order_is_test
  before insert or update of is_test, order_id on public.payments
  for each row execute function public.enforce_payment_matches_order_is_test();

create or replace function public.enforce_receipt_matches_order_is_test()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_is_test boolean;
begin
  select is_test into v_order_is_test from public.orders where id = new.order_id;
  if found then
    new.is_test := coalesce(v_order_is_test, false);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_receipts_match_order_is_test on public.payment_receipts;
create trigger trg_receipts_match_order_is_test
  before insert or update of is_test, order_id on public.payment_receipts
  for each row execute function public.enforce_receipt_matches_order_is_test();

-- Prevent kitchen staff role from viewing TEST orders even via direct Supabase query
drop policy if exists orders_admin_read on public.orders;
create policy orders_admin_read
  on public.orders
  for select
  using (
    public.has_admin_role(array['owner', 'manager', 'developer'])
    or (
      public.has_admin_role(array['kitchen'])
      and payment_status = 'APPROVED'
      and is_test = false
    )
  );

-- ─── 5. Safe customer-facing RPC (exposes ONLY boolean test_mode_enabled) ────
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
          'test_mode_enabled', coalesce(test_mode_enabled, false),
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
        'test_mode_enabled', coalesce((select test_mode_enabled from public.payment_settings where id = 1), false),
        'method_label', 'Manual Bank Transfer (Not Yet Configured)',
        'recipient_name', '',
        'destination_details', '',
        'instructions', 'Payment instructions will appear here once configured by the restaurant owner.'
      )
  end;
$$;

grant execute on function public.get_public_payment_instructions() to anon, authenticated, service_role;

-- ─── 6. Server-only RPC: approve_payment_atomic (100% 0001 compatible) ───────
-- Preserves exact 5-arg signature, payment_audit_logs schema, notification
-- insert, return fields, and service_role-only execution permissions.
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
  v_is_test boolean := false;
begin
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

  -- Enforce strict is_test consistency between order and payment
  if coalesce(v_order.is_test, false) is distinct from coalesce(v_payment.is_test, false) then
    raise exception 'Isolation integrity error: order and payment is_test flags do not match';
  end if;

  v_is_test := coalesce(v_order.is_test, false);

  if v_is_test then
    if p_confirmed_funds_received is distinct from true then
      raise exception 'Explicit confirmation of simulated test approval is required';
    end if;
  else
    if p_confirmed_funds_received is distinct from true then
      raise exception 'Explicit confirmation that funds were received in the bank account is required';
    end if;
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

  -- Verify receipt strictly belongs to THIS payment & order AND matches is_test flag
  if not exists (
    select 1 from public.payment_receipts
    where id = v_payment.latest_receipt_id
      and payment_id = v_payment.id
      and order_id = v_order.id
      and coalesce(is_test, false) = v_is_test
  ) then
    raise exception 'Receipt ownership or isolation integrity check failed';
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

  -- Record REAL funds confirmation ONLY for real orders; test orders record simulated approval ONLY
  update public.payments
  set status = 'APPROVED',
      confirmed_funds_received = (not v_is_test),
      is_simulated_approval = v_is_test,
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

  -- Never dispatch TEST orders to the real kitchen
  update public.orders
  set payment_status = 'APPROVED',
      status = 'accepted',
      kitchen_sent = case when v_is_test then false else true end,
      kitchen_sent_at = case when v_is_test then null else coalesce(kitchen_sent_at, v_now) end
  where id = v_order.id;

  insert into public.order_status_history (
    order_id, previous_status, next_status, changed_by, actor_type, note
  )
  values (
    v_order.id,
    v_order.status,
    'accepted',
    p_reviewer,
    p_actor_type,
    case
      when v_is_test then '[TEST MODE] Simulated payment approved (blocked from real kitchen).'
      else 'Payment approved after funds confirmation.'
    end
  );

  -- Exact 0001 payment_audit_logs schema: actor_type, actor_id, action, previous_status, next_status, note, metadata
  insert into public.payment_audit_logs (
    payment_id, order_id, submission_id, actor_type, actor_id,
    action, previous_status, next_status, note, metadata
  )
  values (
    v_payment.id,
    v_order.id,
    p_submission_id,
    p_actor_type,
    p_reviewer,
    case when v_is_test then 'PAYMENT_SIMULATION_APPROVED' else 'PAYMENT_APPROVED' end,
    v_payment.status,
    'APPROVED',
    case
      when v_is_test then '[TEST MODE] Simulated approval recorded (no real funds received; blocked from real kitchen).'
      when v_already_dispatched then 'Approved (kitchen already notified).'
      else 'Approved & sent to kitchen once.'
    end,
    jsonb_build_object(
      'is_test', v_is_test,
      'simulated_approval', v_is_test,
      'real_funds_confirmed', (not v_is_test),
      'kitchen_dispatched', (not v_is_test and not v_already_dispatched)
    )
  );

  -- Preserve 0001 customer notification insert (clearly labeled for test orders)
  insert into public.notifications (customer_id, order_id, channel, event_type, title, body)
  values (
    v_order.customer_id,
    v_order.id,
    'telegram_customer_bot',
    case when v_is_test then 'TEST_PAYMENT_APPROVED' else 'PAYMENT_APPROVED' end,
    case when v_is_test then '[TEST] Simulated Payment Approved' else 'Payment Confirmed' end,
    case
      when v_is_test then '[TEST MODE] Simulated payment approved! No real payment occurred and this order will not enter the real kitchen.'
      else 'Payment confirmed! Your order has been accepted.'
    end
  );

  -- Preserve exact 0001 RPC response contract + add is_test / simulated_approval
  return jsonb_build_object(
    'ok', true,
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'payment_status', 'APPROVED',
    'order_status', 'accepted',
    'kitchen_dispatch_required', (not v_is_test and not v_already_dispatched),
    'is_test', v_is_test,
    'simulated_approval', v_is_test
  );
end;
$$;

revoke all on function public.approve_payment_atomic(uuid, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.approve_payment_atomic(uuid, text, text, text, boolean) to service_role;
