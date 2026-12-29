-- =============================================================================
-- Tashkent Grill House — Incremental Migration 0005: TEST PAYMENT MODE
-- Non-destructive & idempotent: never drops or modifies existing data.
--
-- Isolates test orders/payments/receipts from real revenue, analytics,
-- and the real kitchen queue.
-- =============================================================================

-- ─── 1. Owner-controlled Test Mode columns on payment_settings ───────────────
alter table public.payment_settings
  add column if not exists test_mode_enabled boolean not null default false;

alter table public.payment_settings
  add column if not exists test_mode_tester_telegram_ids text not null default '';

alter table public.payment_settings
  add column if not exists test_mode_tester_emails text not null default '';

-- ─── 2. Isolation flags on orders, payments & payment_receipts ───────────────
alter table public.orders
  add column if not exists is_test boolean not null default false;

alter table public.payments
  add column if not exists is_test boolean not null default false;

alter table public.payment_receipts
  add column if not exists is_test boolean not null default false;

create index if not exists idx_orders_is_test
  on public.orders (is_test, created_at desc);

create index if not exists idx_payments_is_test
  on public.payments (is_test, status, updated_at desc);

-- ─── 3. Expose ONLY boolean test_mode_enabled publicly (never tester IDs) ────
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

-- ─── 4. Prevent test orders from EVER dispatching to the real kitchen ────────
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
  v_send_kitchen boolean := true;
begin
  if p_confirmed_funds_received is distinct from true then
    raise exception 'Explicit confirmation that funds were received is required';
  end if;

  if p_actor_type not in ('admin_web', 'admin_telegram') then
    raise exception 'Unauthorized actor type for payment approval';
  end if;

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

  if not exists (
    select 1 from public.payment_receipts
    where id = v_payment.latest_receipt_id
      and payment_id = v_payment.id
      and order_id = v_order.id
  ) then
    raise exception 'Receipt ownership integrity check failed';
  end if;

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
  -- Strictly block TEST orders from ever entering the real kitchen
  v_send_kitchen := not coalesce(v_order.is_test, false);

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
      kitchen_sent = case when v_send_kitchen then true else false end,
      kitchen_sent_at = case when v_send_kitchen then coalesce(kitchen_sent_at, v_now) else null end
  where id = v_order.id;

  insert into public.order_status_history (order_id, previous_status, next_status, changed_by, actor_type, note)
  values (
    v_order.id,
    v_order.status,
    'accepted',
    p_reviewer,
    p_actor_type,
    case
      when v_send_kitchen then 'Payment approved after funds confirmation.'
      else '[TEST MODE] Simulated payment approved (blocked from real kitchen).'
    end
  );

  insert into public.payment_audit_logs (payment_id, order_id, submission_id, action, actor, actor_type, details)
  values (
    v_payment.id,
    v_order.id,
    p_submission_id,
    'PAYMENT_APPROVED',
    p_reviewer,
    p_actor_type,
    jsonb_build_object(
      'is_test', coalesce(v_order.is_test, false),
      'kitchen_dispatched', v_send_kitchen,
      'already_dispatched', v_already_dispatched
    )
  );

  return jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'payment_id', v_payment.id,
    'submission_id', p_submission_id,
    'status', 'APPROVED',
    'order_status', 'accepted',
    'is_test', coalesce(v_order.is_test, false),
    'kitchen_sent', v_send_kitchen
  );
end;
$$;
