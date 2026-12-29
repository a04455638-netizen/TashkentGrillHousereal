-- =============================================================================
-- Tashkent Grill House — Incremental Migration 0008:
-- DATABASE-LEVEL ORDERING AVAILABILITY ENFORCEMENT
-- (Restaurant Open + Temporarily Pause New Orders + Pickup Enabled)
--
-- Applies identically to BOTH real orders (p_is_test = false) and test orders
-- (p_is_test = true) inside the atomic order creation transaction.
-- Does NOT affect existing orders, receipt uploads, payment reviews,
-- cancellations, or order tracking.
--
-- Pre-condition: Migrations 0001–0007 already executed.
-- Non-destructive & idempotent: never drops tables, never modifies 0001–0007,
-- never modifies or deletes existing orders.
-- =============================================================================

-- ─── 1. Safe public availability reader (single source of truth) ─────────────
create or replace function public.get_ordering_availability()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_ord jsonb := '{}'::jsonb;
  v_ful jsonb := '{}'::jsonb;
  v_ord_updated timestamptz;
  v_ful_updated timestamptz;
  v_is_open boolean := true;
  v_paused boolean := false;
  v_pickup_enabled boolean := true;
  v_can_order boolean := true;
  v_reason text := null;
begin
  select value, updated_at into v_ord, v_ord_updated
  from public.restaurant_settings
  where key = 'ordering_status';

  select value, updated_at into v_ful, v_ful_updated
  from public.restaurant_settings
  where key = 'fulfillment';

  if v_ord is not null and v_ord ? 'isOpen' then
    v_is_open := coalesce((v_ord->>'isOpen')::boolean, true);
  end if;

  if v_ord is not null and v_ord ? 'paused' then
    v_paused := coalesce((v_ord->>'paused')::boolean, false);
  end if;

  if v_ful is not null then
    if v_ful ? 'pickupEnabled' then
      v_pickup_enabled := coalesce((v_ful->>'pickupEnabled')::boolean, true);
    elsif v_ful ? 'pickup' and jsonb_typeof(v_ful->'pickup') = 'object' and (v_ful->'pickup') ? 'enabled' then
      v_pickup_enabled := coalesce((v_ful->'pickup'->>'enabled')::boolean, true);
    end if;
  end if;

  if not v_is_open then
    v_can_order := false;
    v_reason := 'closed';
  elsif v_paused then
    v_can_order := false;
    v_reason := 'paused';
  elsif not v_pickup_enabled then
    v_can_order := false;
    v_reason := 'pickup_disabled';
  end if;

  return jsonb_build_object(
    'is_open', v_is_open,
    'paused', v_paused,
    'pickup_enabled', v_pickup_enabled,
    'can_order', v_can_order,
    'reason', v_reason,
    'updated_at', greatest(v_ord_updated, v_ful_updated)
  );
end;
$$;

grant execute on function public.get_ordering_availability() to anon, authenticated, service_role;

-- ─── 2. Enforce availability inside create_order_with_mode_atomic ─────────────
create or replace function public.create_order_with_mode_atomic(
  p_idempotency_key text,
  p_customer_id uuid,
  p_fulfillment_type text,
  p_contact_name text,
  p_contact_phone text,
  p_delivery_address jsonb,
  p_requested_time text,
  p_notes text,
  p_items jsonb,
  p_is_test boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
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
  v_is_test boolean := coalesce(p_is_test, false);
  v_access_token text;
  v_access_token_hash text;
  v_avail jsonb;
begin
  -- Pickup only defense-in-depth
  if lower(trim(coalesce(p_fulfillment_type, 'pickup'))) <> 'pickup' then
    raise exception 'Pickup only. Delivery service is not available.';
  end if;

  -- Idempotency check FIRST so retries of an already-created order never fail
  if p_idempotency_key is not null and length(trim(p_idempotency_key)) > 0 then
    select * into v_existing from public.orders where idempotency_key = trim(p_idempotency_key);
    if found then
      if p_customer_id is not null and v_existing.customer_id is distinct from p_customer_id then
        raise exception 'Idempotency key conflict across customers';
      end if;
      select id into v_payment_id from public.payments where order_id = v_existing.id;
      return jsonb_build_object(
        'duplicate', true,
        'order_id', v_existing.id,
        'order_number', v_existing.order_number,
        'payment_id', v_payment_id,
        'subtotal_cents', v_existing.subtotal_cents,
        'total_cents', v_existing.total_cents,
        'payment_status', v_existing.payment_status,
        'is_test', coalesce(v_existing.is_test, false)
      );
    end if;
  end if;

  -- Strict database-level availability gate (applies to BOTH real and test orders!)
  v_avail := public.get_ordering_availability();
  if coalesce((v_avail->>'can_order')::boolean, true) = false then
    if (v_avail->>'reason') = 'closed' then
      raise exception 'RESTAURANT_CLOSED: We are currently closed and not accepting new orders.';
    elsif (v_avail->>'reason') = 'pickup_disabled' then
      raise exception 'PICKUP_DISABLED: Pickup ordering is temporarily unavailable.';
    else
      raise exception 'ORDERING_PAUSED: We are temporarily not accepting new orders. Please try again shortly.';
    end if;
  end if;

  -- Validate customer ownership/existence when supplied
  if p_customer_id is not null then
    if not exists (select 1 from public.customers where id = p_customer_id) then
      raise exception 'Invalid customer_id: customer record does not exist';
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

  -- Opaque guest/Telegram order access token (only SHA-256 hash stored in DB).
  v_access_token := encode(gen_random_bytes(24), 'hex');
  v_access_token_hash := encode(digest(v_access_token, 'sha256'), 'hex');

  insert into public.orders (
    order_number, idempotency_key, customer_id, fulfillment_type,
    status, payment_status, kitchen_sent, kitchen_sent_at, is_test, currency,
    subtotal_cents, tax_cents, delivery_fee_cents, tip_cents, total_cents,
    contact_name, contact_phone, delivery_address, requested_time, notes,
    order_access_token_hash
  )
  values (
    v_order_number, nullif(trim(p_idempotency_key), ''), p_customer_id, 'pickup',
    'pending', 'AWAITING_PAYMENT', false, null, v_is_test, 'USD',
    v_subtotal, null, null, null, v_subtotal,
    trim(p_contact_name), trim(p_contact_phone), null,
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

  insert into public.payments (
    order_id, amount_cents, currency, status, is_test, is_simulated_approval, confirmed_funds_received
  )
  values (
    v_order_id, v_subtotal, 'USD', 'AWAITING_PAYMENT', v_is_test, false, false
  )
  returning id into v_payment_id;

  insert into public.order_status_history (order_id, previous_status, next_status, actor_type, note)
  values (
    v_order_id,
    null,
    'pending',
    'customer',
    case
      when v_is_test then '[TEST MODE] Test pickup order created awaiting test receipt verification.'
      else 'Pickup order created awaiting manual bank transfer verification.'
    end
  );

  insert into public.payment_audit_logs (
    payment_id, order_id, actor_type, action, next_status, note, metadata
  )
  values (
    v_payment_id,
    v_order_id,
    'customer',
    case when v_is_test then 'TEST_ORDER_CREATED_AWAITING_PAYMENT' else 'ORDER_CREATED_AWAITING_PAYMENT' end,
    'AWAITING_PAYMENT',
    case when v_is_test then '[TEST MODE] Awaiting test receipt upload.' else 'Awaiting receipt upload.' end,
    jsonb_build_object('is_test', v_is_test)
  );

  return jsonb_build_object(
    'duplicate', false,
    'order_id', v_order_id,
    'order_number', v_order_number,
    'payment_id', v_payment_id,
    'subtotal_cents', v_subtotal,
    'total_cents', v_subtotal,
    'payment_status', 'AWAITING_PAYMENT',
    'is_test', v_is_test,
    'order_access_token', v_access_token
  );
end;
$$;

revoke all on function public.create_order_with_mode_atomic(text, uuid, text, text, text, jsonb, text, text, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.create_order_with_mode_atomic(text, uuid, text, text, text, jsonb, text, text, jsonb, boolean) to service_role;
