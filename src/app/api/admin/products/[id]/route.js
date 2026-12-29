import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdminApi } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { isSafeImageUrl, safePublicError } from "@/lib/security/errors";

export async function PATCH(request, { params }) {
  const auth = await requireAdminApi(PERMISSIONS.menu);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const body = await request.json();
    const admin = createAdminSupabaseClient();

    const patch = {};
    if (body.name !== undefined) patch.name = String(body.name).trim();
    if (body.name_uz !== undefined) patch.name_uz = body.name_uz ? String(body.name_uz).trim() : null;
    if (body.name_ru !== undefined) patch.name_ru = body.name_ru ? String(body.name_ru).trim() : null;
    if (body.description !== undefined) {
      patch.description = body.description ? String(body.description).trim() : null;
      patch.description_verified = Boolean(patch.description);
    }
    if (body.description_uz !== undefined) {
      patch.description_uz = body.description_uz ? String(body.description_uz).trim() : null;
    }
    if (body.description_ru !== undefined) {
      patch.description_ru = body.description_ru ? String(body.description_ru).trim() : null;
    }
    if (body.category_id !== undefined) patch.category_id = String(body.category_id).trim();
    if (body.price_usd !== undefined) {
      const empty = body.price_usd === null || String(body.price_usd).trim() === "";
      const cents = empty ? null : Math.round(Number(body.price_usd) * 100);
      if (!empty && (!Number.isFinite(cents) || cents < 0)) {
        return NextResponse.json({ ok: false, error: "Invalid USD price." }, { status: 400 });
      }
      patch.price_cents = cents;
      patch.price_verified = cents !== null;
      if (cents === null) patch.is_available = false;
    }
    if (body.image_url !== undefined) {
      if (!isSafeImageUrl(body.image_url)) {
        return NextResponse.json(
          { ok: false, error: "Image URL must be a relative path or HTTPS URL." },
          { status: 400 }
        );
      }
      patch.image_url = body.image_url.trim();
      if (body.image_source) patch.image_source = body.image_source;
    }
    if (body.gallery !== undefined && Array.isArray(body.gallery)) {
      patch.gallery = body.gallery.filter((u) => isSafeImageUrl(u));
    }
    if (body.is_published !== undefined) patch.is_published = Boolean(body.is_published);
    if (body.is_available !== undefined) {
      const wantAvailable = Boolean(body.is_available);
      if (wantAvailable && patch.price_verified === undefined) {
        // Never allow enabling availability on a product whose price is missing/unverified
        const { data: current } = await admin
          .from("products")
          .select("price_cents, price_verified")
          .eq("id", id)
          .maybeSingle();
        if (!current || !current.price_verified || current.price_cents === null) {
          return NextResponse.json(
            { ok: false, error: "Set a verified price before marking this product available." },
            { status: 400 }
          );
        }
      }
      patch.is_available = patch.price_verified === false ? false : wantAvailable;
    }
    if (body.is_featured !== undefined) patch.is_featured = Boolean(body.is_featured);
    if (body.is_hit !== undefined) patch.is_hit = Boolean(body.is_hit);
    if (body.is_popular !== undefined) patch.is_hit = Boolean(body.is_popular);
    if (body.is_vegetarian !== undefined) patch.is_vegetarian = Boolean(body.is_vegetarian);
    if (body.is_spicy !== undefined) patch.is_spicy = Boolean(body.is_spicy);

    let { data, error } = await admin
      .from("products")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error && /description_(uz|ru)/i.test(error.message || "")) {
      const { description_uz: _u, description_ru: _r, ...fallbackPatch } = patch;
      ({ data, error } = await admin
        .from("products")
        .update(fallbackPatch)
        .eq("id", id)
        .select("*")
        .single());
    }

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    revalidatePath("/");
    revalidatePath("/menu");
    revalidatePath("/cart");
    revalidatePath("/checkout");
    revalidatePath(`/product/${data.slug}`);

    return NextResponse.json({ ok: true, product: data });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: safePublicError(error, "Update failed.") },
      { status: 500 }
    );
  }
}

export async function DELETE(_request, { params }) {
  const auth = await requireAdminApi(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const admin = createAdminSupabaseClient();

  // Safe soft-hide (preserves historical order_items FK integrity!)
  const { data, error } = await admin
    .from("products")
    .update({ is_published: false, is_available: false })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  }

  revalidatePath("/");
  revalidatePath("/menu");
  if (data?.slug) revalidatePath(`/product/${data.slug}`);

  return NextResponse.json({ ok: true, archived: true, product: data });
}
