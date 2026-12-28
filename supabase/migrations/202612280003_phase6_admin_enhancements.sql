-- =============================================================================
-- Tashkent Grill House — Phase 6 Incremental Admin Enhancements (Optional)
-- Non-destructive & idempotent: NEVER modifies 0001/0002 or deletes any data.
-- Execute in Supabase Dashboard -> SQL Editor only if you want:
--   • products.is_popular   (separate Popular toggle in Admin Menu)
--   • products.archived_at  (soft Archive & Restore without breaking order FKs)
--   • orders.estimated_prep_minutes (Kitchen ETA display)
--   • public.app_error_logs (System Health error monitoring without PII)
-- =============================================================================

alter table public.products
  add column if not exists is_popular boolean not null default false;

alter table public.products
  add column if not exists archived_at timestamptz;

create index if not exists idx_products_archived_at
  on public.products (archived_at) where archived_at is null;

alter table public.orders
  add column if not exists estimated_prep_minutes integer
  check (estimated_prep_minutes is null or (estimated_prep_minutes >= 5 and estimated_prep_minutes <= 240));

-- Update kitchen trigger to allow kitchen staff to set estimated_prep_minutes too
create or replace function public.restrict_kitchen_order_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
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
      raise exception 'Kitchen staff may only update preparation status and estimated prep time.';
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

-- Application error log table for System Health monitoring (no customer PII)
create table if not exists public.app_error_logs (
  id uuid primary key default gen_random_uuid(),
  severity text not null default 'error'
    check (severity in ('warning', 'error', 'critical')),
  source text not null,
  message text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_app_error_logs_created_at
  on public.app_error_logs (created_at desc);

alter table public.app_error_logs enable row level security;

drop policy if exists app_error_logs_admin_read on public.app_error_logs;
create policy app_error_logs_admin_read on public.app_error_logs
  for select using (public.has_admin_role(array['owner', 'developer']));
