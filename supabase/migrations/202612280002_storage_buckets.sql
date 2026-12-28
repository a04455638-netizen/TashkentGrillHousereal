-- =============================================================================
-- Tashkent Grill House — Hardened Storage Buckets & Role-Based Policies
--
-- Roles: owner | manager | kitchen | developer
-- 1. `food-images`      : Public read; INSERT/UPDATE/DELETE -> owner, manager, developer
-- 2. `payment-receipts` : STRICTLY PRIVATE (public = false)
--                         INSERT -> customer own `{auth.uid()}/` prefix or owner/manager
--                         SELECT -> customer own `{auth.uid()}/` prefix or owner/manager
--                         DELETE -> owner ONLY (preserves audit integrity)
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'food-images',
    'food-images',
    true,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
  ),
  (
    'payment-receipts',
    'payment-receipts',
    false,
    8388608,
    array['image/jpeg', 'image/png', 'image/webp']
  )
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ─── food-images bucket policies ──────────────────────────────────────────────
drop policy if exists food_images_public_read on storage.objects;
create policy food_images_public_read on storage.objects
  for select using (bucket_id = 'food-images');

drop policy if exists food_images_admin_insert on storage.objects;
create policy food_images_admin_insert on storage.objects
  for insert with check (bucket_id = 'food-images' and public.can_manage_menu());

drop policy if exists food_images_admin_update on storage.objects;
create policy food_images_admin_update on storage.objects
  for update using (bucket_id = 'food-images' and public.can_manage_menu())
  with check (bucket_id = 'food-images' and public.can_manage_menu());

drop policy if exists food_images_admin_delete on storage.objects;
create policy food_images_admin_delete on storage.objects
  for delete using (bucket_id = 'food-images' and public.can_manage_menu());

-- ─── payment-receipts bucket policies (PRIVATE — zero public/kitchen/dev access) ─
drop policy if exists payment_receipts_owner_insert on storage.objects;
create policy payment_receipts_owner_insert on storage.objects
  for insert with check (
    bucket_id = 'payment-receipts'
    and (
      public.can_manage_payments()
      or (
        auth.uid() is not null
        and (storage.foldername(name))[1] = auth.uid()::text
      )
    )
  );

drop policy if exists payment_receipts_owner_or_admin_read on storage.objects;
create policy payment_receipts_owner_or_admin_read on storage.objects
  for select using (
    bucket_id = 'payment-receipts'
    and (
      public.can_manage_payments()
      or (
        auth.uid() is not null
        and (storage.foldername(name))[1] = auth.uid()::text
      )
    )
  );

drop policy if exists payment_receipts_admin_delete on storage.objects;
create policy payment_receipts_admin_delete on storage.objects
  for delete using (bucket_id = 'payment-receipts' and public.is_owner());
