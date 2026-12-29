import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdminApi } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { isSafeImageUrl, safePublicError } from "@/lib/security/errors";

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export async function GET() {
  const auth = await requireAdminApi(PERMISSIONS.menu);
  if (!auth.ok) return auth.response;

  const admin = createAdminSupabaseClient();
  const [{ data: products, error: prodErr }, { data: categories, error: catErr }] =
    await Promise.all([
      admin.from("products").select("*").order("name", { ascending: true }),
      admin.from("categories").select("*").order("sort_order", { ascending: true }),
    ]);

  if (prodErr || catErr) {
    return NextResponse.json(
      { ok: false, error: prodErr?.message || catErr?.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, products: products || [], categories: categories || [] });
}

export async function POST(request) {
  const auth = await requireAdminApi(PERMISSIONS.menu);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const name = String(body?.name || "").trim();
    const categoryId = String(body?.category_id || "").trim();
    if (!name || !categoryId) {
      return NextResponse.json(
        { ok: false, error: "Product name and category are required." },
        { status: 400 }
      );
    }

    const baseSlug = slugify(body?.slug || name) || `dish-${Date.now()}`;
    const admin = createAdminSupabaseClient();

    // Ensure unique slug & id cleanly
    let uniqueSlug = baseSlug;
    let suffix = 1;
    while (true) {
      const { data: existing } = await admin
        .from("products")
        .select("id")
        .eq("slug", uniqueSlug)
        .maybeSingle();
      if (!existing) break;
      suffix++;
      uniqueSlug = `${baseSlug}-${suffix}`;
    }

    const id = `${categoryId.slice(0, 6)}-${uniqueSlug}`.slice(0, 72);
    const hasPrice =
      body?.price_usd !== undefined &&
      body?.price_usd !== null &&
      String(body.price_usd).trim() !== "";
    const priceCents = hasPrice ? Math.round(Number(body.price_usd) * 100) : null;

    if (hasPrice && (!Number.isFinite(priceCents) || priceCents < 0)) {
      return NextResponse.json(
        { ok: false, error: "Enter a valid non-negative USD price." },
        { status: 400 }
      );
    }

    const gallery = Array.isArray(body?.gallery)
      ? body.gallery.filter((u) => isSafeImageUrl(u))
      : body?.image_url && isSafeImageUrl(body.image_url)
      ? [body.image_url.trim()]
      : [];

    const safePrimaryImage =
      body?.image_url && isSafeImageUrl(body.image_url) ? body.image_url.trim() : null;

    if (body?.image_url && !safePrimaryImage) {
      return NextResponse.json(
        { ok: false, error: "Image URL must be a relative path or HTTPS URL." },
        { status: 400 }
      );
    }

    const payload = {
      id,
      slug: uniqueSlug,
      category_id: categoryId,
      name,
      name_uz: body?.name_uz ? String(body.name_uz).trim() : null,
      name_ru: body?.name_ru ? String(body.name_ru).trim() : null,
      description: body?.description ? String(body.description).trim() : null,
      description_uz: body?.description_uz ? String(body.description_uz).trim() : null,
      description_ru: body?.description_ru ? String(body.description_ru).trim() : null,
      description_verified: Boolean(body?.description),
      price_cents: priceCents,
      price_verified: priceCents !== null,
      image_url: safePrimaryImage || gallery[0] || `/images/menu/placeholders/${categoryId}.svg`,
      gallery,
      image_source: body?.image_source || (safePrimaryImage ? "restaurant" : "placeholder"),
      is_published: Boolean(body?.is_published),
      is_available: Boolean(body?.is_available && priceCents !== null),
      is_featured: Boolean(body?.is_featured),
      is_hit: Boolean(body?.is_popular || body?.is_hit),
      is_vegetarian: Boolean(body?.is_vegetarian),
      is_spicy: Boolean(body?.is_spicy),
    };

    let { data, error } = await admin
      .from("products")
      .insert(payload)
      .select("*")
      .single();
    if (error && /description_(uz|ru)/i.test(error.message || "")) {
      const { description_uz: _u, description_ru: _r, ...fallbackPayload } = payload;
      ({ data, error } = await admin
        .from("products")
        .insert(fallbackPayload)
        .select("*")
        .single());
    }

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    revalidatePath("/");
    revalidatePath("/menu");
    revalidatePath(`/product/${data.slug}`);

    return NextResponse.json({ ok: true, product: data }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: safePublicError(error, "Create failed.") },
      { status: 500 }
    );
  }
}
