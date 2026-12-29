-- =============================================================================
-- Tashkent Grill House — Incremental Migration 0007:
-- ATOMIC ORDER & PAYMENT CANCELLATION RPC (`cancel_order_atomic`)
--
-- Pre-condition: Migrations 0001–0006 already executed.
-- Non-destructive & idempotent: never drops tables, never modifies 0001–0006,
-- never cancels or deletes existing orders.
-- =============================================================================

create or replace function public.cancel_order_atomic(
  p_order_id uuid,
  p_reason text,
  p_reviewer text,
  p_actor_type text default 'admin_web'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_payment public.payments%rowtype;
  v_has_payment boolean := false;
  v_reason text := left(trim(coalesce(p_reason, '')), 300);
  v_reviewer text := left(trim(coalesce(p_reviewer, 'admin')), 160);
  v_next_order_payment_status text;
  v_is_test boolean := false;
  v_now timestamptz := now();
begin
  if p_actor_type not in ('admin_web', 'admin_telegram') then
    raise exception 'Unauthorized actor type for order cancellation';
  end if;

  if length(v_reason) < 2 then
    raise exception 'Cancellation reason is required';
  end if;

  -- Lock order row first to prevent races with receipt upload or payment approval
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Order not found';
  end if;

  if v_order.status = 'cancelled' then
    raise exception 'Order #% is already cancelled', v_order.order_number;
  end if;

  if v_order.status = 'completed' then
    raise exception 'Completed order #% cannot be cancelled', v_order.order_number;
  end if;

  select * into v_payment
  from public.payments
  where order_id = v_order.id
  for update;
  v_has_payment := found;

  v_is_test := coalesce(v_order.is_test, false);

  -- Preserve DB constraint `chk_orders_kitchen_requires_approved_payment`:
  -- Real orders already sent to the kitchen keep orders.payment_status = 'APPROVED'
  -- while unpaid / test orders atomically move both order & payment to 'CANCELLED'.
  if v_order.kitchen_sent = true and not v_is_test then
    v_next_order_payment_status := v_order.payment_status;
  else
    v_next_order_payment_status := 'CANCELLED';
  end if;

  update public.orders
  set status = 'cancelled',
      payment_status = v_next_order_payment_status,
      kitchen_sent = case when v_is_test then false else kitchen_sent end,
      kitchen_sent_at = case when v_is_test then null else kitchen_sent_at end
  where id = v_order.id;

  if v_has_payment then
    if not (v_order.kitchen_sent = true and not v_is_test and v_payment.status = 'APPROVED') then
      update public.payments
      set status = 'CANCELLED',
          reviewed_by = v_reviewer,
          reviewed_at = v_now,
          rejection_reason = v_reason
      where id = v_payment.id;

      if v_payment.latest_submission_id is not null then
        update public.payment_attempts
        set status = 'CANCELLED',
            reviewed_by = v_reviewer,
            reviewed_at = v_now,
            rejection_reason = v_reason
        where submission_id = v_payment.latest_submission_id
          and payment_id = v_payment.id
          and status <> 'APPROVED';
      end if;
    end if;

    insert into public.payment_audit_logs (
      payment_id,
      order_id,
      submission_id,
      actor_type,
      actor_id,
      action,
      previous_status,
      next_status,
      note,
      metadata
    )
    values (
      v_payment.id,
      v_order.id,
      v_payment.latest_submission_id,
      p_actor_type,
      v_reviewer,
      case when v_is_test then 'TEST_ORDER_CANCELLED' else 'ORDER_CANCELLED' end,
      v_payment.status,
      case
        when v_order.kitchen_sent = true and not v_is_test and v_payment.status = 'APPROVED'
          then v_payment.status
        else 'CANCELLED'
      end,
      case
        when v_is_test then '[TEST MODE] Cancelled: ' || v_reason
        else 'Cancelled: ' || v_reason
      end,
      jsonb_build_object(
        'is_test', v_is_test,
        'reason', v_reason,
        'previous_order_status', v_order.status,
        'kitchen_sent', v_order.kitchen_sent
      )
    );
  end if;

  insert into public.order_status_history (
    order_id,
    previous_status,
    next_status,
    changed_by,
    actor_type,
    note
  )
  values (
    v_order.id,
    v_order.status,
    'cancelled',
    v_reviewer,
    p_actor_type,
    case
      when v_is_test then '[TEST MODE] Order cancelled: ' || v_reason
      else 'Order cancelled: ' || v_reason
    end
  );

  return jsonb_build_object(
    'ok', true,
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'previous_status', v_order.status,
    'order_status', 'cancelled',
    'previous_payment_status', v_order.payment_status,
    'payment_status', v_next_order_payment_status,
    'latest_submission_id', case when v_has_payment then v_payment.latest_submission_id else null end,
    'is_test', v_is_test,
    'kitchen_sent', case when v_is_test then false else v_order.kitchen_sent end,
    'reason', v_reason
  );
end;
$$;

revoke all on function public.cancel_order_atomic(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.cancel_order_atomic(uuid, text, text, text) to service_role;
