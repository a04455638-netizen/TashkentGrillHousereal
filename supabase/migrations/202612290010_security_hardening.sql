-- =============================================================================
-- Tashkent Grill House — Incremental Migration 0010:
-- FINAL SECURITY & RLS HARDENING
--
-- Pre-condition: Migrations 0001–0009 already executed.
-- Non-destructive & idempotent: never drops tables or deletes existing data.
-- Does NOT modify previously executed migrations.
-- =============================================================================

-- ─── 1. Close cross-migration RLS leaks on orders, order_items, history ──────
-- Fixes two issues introduced by OR-ed permissive policies between 0001 and 0005:
--   a) `orders_admin_read` (0005) granted `developer` SELECT on customer orders/PII.
--   b) `orders_owner_or_admin_read` (0001) allowed `kitchen` to SELECT approved
--      orders without `is_test = false`, bypassing 0005's test-order isolation.
drop policy if exists orders_admin_read on public.orders;
drop policy if exists orders_owner_or_admin_read on public.orders;
create policy orders_owner_or_admin_read on public.orders
  for select using (
    customer_id = public.current_customer_id()
    or public.is_owner_or_manager()
    or (
      public.current_admin_role() = 'kitchen'
      and payment_status = 'APPROVED'
      and is_test = false
    )
  );

drop policy if exists orders_kitchen_update on public.orders;
create policy orders_kitchen_update on public.orders
  for update using (
    public.can_manage_kitchen()
    and payment_status = 'APPROVED'
    and (public.is_owner_or_manager() or is_test = false)
  )
  with check (
    public.can_manage_kitchen()
    and payment_status = 'APPROVED'
    and (public.is_owner_or_manager() or is_test = false)
  );

drop policy if exists order_items_owner_or_admin_read on public.order_items;
create policy order_items_owner_or_admin_read on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (
          o.customer_id = public.current_customer_id()
          or public.is_owner_or_manager()
          or (
            public.current_admin_role() = 'kitchen'
            and o.payment_status = 'APPROVED'
            and o.is_test = false
          )
        )
    )
  );

drop policy if exists order_status_history_owner_or_admin_read on public.order_status_history;
create policy order_status_history_owner_or_admin_read on public.order_status_history
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (
          o.customer_id = public.current_customer_id()
          or public.is_owner_or_manager()
          or (
            public.current_admin_role() = 'kitchen'
            and o.payment_status = 'APPROVED'
            and o.is_test = false
          )
        )
    )
  );

-- ─── 2. Remove SVG from public food-images bucket (prevent stored SVG XSS) ───
-- Local placeholders remain under /public/images/menu/placeholders/.
-- Admin uploads already validate magic bytes and re-encode to WebP.
update storage.buckets
set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'food-images';

-- Re-assert strict private configuration on payment-receipts bucket
update storage.buckets
set public = false,
    file_size_limit = 8388608,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'payment-receipts';

-- ─── 3. Pin search_path on trigger helper functions (Supabase linter hygiene) ─
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.prevent_audit_mutation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception 'Audit table % is append-only and cannot be modified or deleted.', tg_table_name;
end;
$$;

create or replace function public.guard_order_kitchen_dispatch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.kitchen_sent = true and new.payment_status <> 'APPROVED' then
    raise exception 'Security rule violated: unpaid order % cannot be dispatched to kitchen.', new.order_number;
  end if;
  if old.kitchen_sent = true and new.kitchen_sent = false then
    raise exception 'Security rule violated: kitchen_sent cannot be reverted for order %.', new.order_number;
  end if;
  return new;
end;
$$;

create or replace function public.guard_order_is_test_immutable()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.is_test is distinct from new.is_test then
    if old.is_test = true and new.is_test = false then
      raise exception 'Test order % cannot be converted into a real order.', old.order_number;
    end if;
    if old.payment_status <> 'AWAITING_PAYMENT' or old.kitchen_sent = true or old.status <> 'pending' then
      raise exception 'is_test flag on order % is immutable once processed.', old.order_number;
    end if;
  end if;
  return new;
end;
$$;

-- ─── 4. Explicitly block kitchen from modifying is_test column ───────────────
create or replace function public.restrict_kitchen_order_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  if current_setting('role', true) = 'service_role' then
    return new;
  end if;

  v_role := public.current_admin_role();

  if v_role = 'kitchen' then
    if old.is_test = true or new.is_test = true then
      raise exception 'Kitchen staff cannot access or modify test orders.';
    end if;

    if new.order_number is distinct from old.order_number
      or new.customer_id is distinct from old.customer_id
      or new.order_access_token_hash is distinct from old.order_access_token_hash
      or new.fulfillment_type is distinct from old.fulfillment_type
      or new.contact_name is distinct from old.contact_name
      or new.contact_phone is distinct from old.contact_phone
      or new.delivery_address is distinct from old.delivery_address
      or new.requested_time is distinct from old.requested_time
      or new.notes is distinct from old.notes
      or new.subtotal_cents is distinct from old.subtotal_cents
      or new.delivery_fee_cents is distinct from old.delivery_fee_cents
      or new.tax_cents is distinct from old.tax_cents
      or new.total_cents is distinct from old.total_cents
      or new.payment_status is distinct from old.payment_status
      or new.kitchen_sent is distinct from old.kitchen_sent
      or new.kitchen_sent_at is distinct from old.kitchen_sent_at
      or new.is_test is distinct from old.is_test
    then
      raise exception 'Kitchen staff may only update order preparation status and estimated prep time.';
    end if;

    if old.payment_status <> 'APPROVED' then
      raise exception 'Only APPROVED paid orders may be updated by kitchen staff.';
    end if;

    if new.status is distinct from old.status then
      if not (
        (old.status = 'accepted' and new.status = 'preparing')
        or (old.status = 'preparing' and new.status = 'ready')
        or (old.status = 'ready' and new.status = 'completed')
      ) then
        raise exception 'Invalid kitchen status transition from % to %.', old.status, new.status;
      end if;
    end if;
  end if;

  return new;
end;
$$;

-- ─── 5. Harden review_payment_non_approval_atomic (actor_type + is_test check) ─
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
  v_is_test boolean := false;
  v_now timestamptz := now();
begin
  if p_actor_type not in ('admin_web', 'admin_telegram') then
    raise exception 'Unauthorized actor type for payment review';
  end if;

  if p_action not in ('reject', 'recheck') then
    raise exception 'Invalid non-approval action: %', p_action;
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;

  select * into v_payment from public.payments where order_id = p_order_id for update;
  if not found then
    raise exception 'Payment record not found';
  end if;

  if coalesce(v_order.is_test, false) is distinct from coalesce(v_payment.is_test, false) then
    raise exception 'Isolation integrity error: order and payment is_test flags do not match';
  end if;
  v_is_test := coalesce(v_order.is_test, false);

  if v_payment.status = 'APPROVED' then
    raise exception 'Cannot reject or recheck an already APPROVED payment';
  end if;

  if v_order.status = 'cancelled' or v_payment.status = 'CANCELLED' then
    raise exception 'Cancelled orders cannot be reviewed';
  end if;

  if v_payment.status <> 'PENDING_REVIEW' then
    raise exception 'Payment can only be rejected or marked for recheck from PENDING_REVIEW (current: %)', v_payment.status;
  end if;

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
      and coalesce(r.is_test, false) = v_is_test
  ) then
    raise exception 'Receipt ownership or isolation integrity check failed';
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
    v_message := case
      when v_is_test then '[TEST MODE] Simulated payment rejected. You may submit another test receipt.'
      else 'We could not verify your payment. Please check your transfer and upload the correct receipt.'
    end;
  else
    v_next_status := 'RECHECK_REQUIRED';
    v_message := case
      when v_is_test then '[TEST MODE] Simulated payment marked for recheck.'
      else 'We have not received your payment yet. Please check your bank transaction status. If you have already been charged, do not send another payment. Contact the restaurant for assistance.'
    end;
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
  where submission_id = trim(p_submission_id)
    and payment_id = v_payment.id;

  update public.orders
  set payment_status = v_next_status
  where id = v_order.id;

  insert into public.payment_audit_logs (
    payment_id, order_id, submission_id, actor_type, actor_id,
    action, previous_status, next_status, note, metadata
  )
  values (
    v_payment.id, v_order.id, trim(p_submission_id), p_actor_type, p_reviewer,
    case when p_action = 'reject' then 'PAYMENT_REJECTED' else 'PAYMENT_RECHECK_REQUESTED' end,
    v_payment.status, v_next_status, nullif(trim(p_reason), ''),
    jsonb_build_object('is_test', v_is_test)
  );

  insert into public.notifications (customer_id, order_id, channel, event_type, title, body)
  values (
    v_order.customer_id, v_order.id, 'telegram_customer_bot',
    case when v_is_test then 'TEST_PAYMENT_' || v_next_status else 'PAYMENT_' || v_next_status end,
    case when p_action = 'reject' then 'Payment Verification Update' else 'Payment Recheck Requested' end,
    v_message
  );

  return jsonb_build_object(
    'ok', true,
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'payment_status', v_next_status,
    'is_test', v_is_test
  );
end;
$$;

revoke all on function public.review_payment_non_approval_atomic(uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.review_payment_non_approval_atomic(uuid, text, text, text, text, text) to service_role;
