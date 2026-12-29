import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdminApi } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { isSafeImageUrl } from "@/lib/security/errors";

function slugify(v) {
  return String(v || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export async function GET() {
  const auth = await requireAdminApi(PERMISSIONS.categories);
  if (!auth.ok) return auth.response;

  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from("categories")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, categories: data || [] });
}

export async function POST(request) {
  const auth = await requireAdminApi(PERMISSIONS.categories);
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const name = String(body?.name || "").trim();
  if (!name) return NextResponse.json({ ok: false, error: "Category name required." }, { status: 400 });

  const slug = slugify(body?.slug || name);
  const admin = createAdminSupabaseClient();

  const { data: existing } = await admin
    .from("categories")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1);
  const nextOrder = (existing?.[0]?.sort_order || 0) + 1;

  const safeImageUrl =
    body?.image_url && isSafeImageUrl(body.image_url) ? body.image_url.trim() : null;
  if (body?.image_url && !safeImageUrl) {
    return NextResponse.json(
      { ok: false, error: "Image URL must be a relative path or HTTPS URL." },
      { status: 400 }
    );
  }

  const baseRow = {
    id: slug,
    slug,
    name,
    name_uz: body?.name_uz ? String(body.name_uz).trim() : null,
    name_ru: body?.name_ru ? String(body.name_ru).trim() : null,
    description: body?.description ? String(body.description).trim() : null,
    description_uz: body?.description_uz ? String(body.description_uz).trim() : null,
    description_ru: body?.description_ru ? String(body.description_ru).trim() : null,
    sort_order: Number(body?.sort_order ?? nextOrder),
    image_url: safeImageUrl || `/images/menu/placeholders/main-courses.svg`,
    image_source: safeImageUrl ? "restaurant" : "placeholder",
    is_active: true,
  };

  let { data, error } = await admin.from("categories").insert(baseRow).select("*").single();
  if (error && /description_(uz|ru)/i.test(error.message || "")) {
    const { description_uz: _u, description_ru: _r, ...fallbackRow } = baseRow;
    ({ data, error } = await admin.from("categories").insert(fallbackRow).select("*").single());
  }

  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  revalidatePath("/");
  revalidatePath("/menu");
  return NextResponse.json({ ok: true, category: data }, { status: 201 });
}

export async function PATCH(request) {
  const auth = await requireAdminApi(PERMISSIONS.categories);
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const id = String(body?.id || "").trim();
  if (!id) return NextResponse.json({ ok: false, error: "Category id required." }, { status: 400 });

  const patch = {};
  if (body.name !== undefined) patch.name = String(body.name).trim();
  if (body.name_uz !== undefined) patch.name_uz = body.name_uz || null;
  if (body.name_ru !== undefined) patch.name_ru = body.name_ru || null;
  if (body.description !== undefined) patch.description = body.description || null;
  if (body.description_uz !== undefined) patch.description_uz = body.description_uz || null;
  if (body.description_ru !== undefined) patch.description_ru = body.description_ru || null;
  if (body.sort_order !== undefined) patch.sort_order = Number(body.sort_order);
  if (body.is_active !== undefined) patch.is_active = Boolean(body.is_active);
  if (body.image_url !== undefined) {
    if (!isSafeImageUrl(body.image_url)) {
      return NextResponse.json(
        { ok: false, error: "Image URL must be a relative path or HTTPS URL." },
        { status: 400 }
      );
    }
    patch.image_url = body.image_url.trim();
    patch.image_source = "restaurant";
  }

  const admin = createAdminSupabaseClient();
  let { data, error } = await admin
    .from("categories")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error && /description_(uz|ru)/i.test(error.message || "")) {
    const { description_uz: _u, description_ru: _r, ...fallbackPatch } = patch;
    ({ data, error } = await admin
      .from("categories")
      .update(fallbackPatch)
      .eq("id", id)
      .select("*")
      .single());
  }

  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  revalidatePath("/");
  revalidatePath("/menu");
  return NextResponse.json({ ok: true, category: data });
}
