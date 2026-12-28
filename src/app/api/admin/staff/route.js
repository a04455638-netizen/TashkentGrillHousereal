import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["owner", "manager", "kitchen", "developer"];

export async function GET() {
  const auth = await requireAdminApi(PERMISSIONS.staff);
  if (!auth.ok) return auth.response;

  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from("admin_users")
    .select("id, auth_user_id, email, telegram_user_id, role, is_active, created_at")
    .order("created_at", { ascending: true });

  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, staff: data || [] });
}

export async function POST(request) {
  const auth = await requireAdminApi(PERMISSIONS.staff);
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const email = String(body?.email || "").trim().toLowerCase();
  const authUserId = String(body?.auth_user_id || "").trim() || null;
  const role = ALLOWED_ROLES.includes(body?.role) ? body.role : "kitchen";
  const telegramId = body?.telegram_user_id ? Number(body.telegram_user_id) : null;

  if (!email) {
    return NextResponse.json({ ok: false, error: "Staff email is required." }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from("admin_users")
    .insert({
      auth_user_id: authUserId,
      email,
      telegram_user_id: telegramId,
      role,
      is_active: true,
    })
    .select("*")
    .single();

  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, member: data }, { status: 201 });
}

export async function PATCH(request) {
  const auth = await requireAdminApi(PERMISSIONS.staff);
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const id = String(body?.id || "").trim();
  if (!id) return NextResponse.json({ ok: false, error: "Staff id required." }, { status: 400 });

  const patch = {};
  if (body.role !== undefined && ALLOWED_ROLES.includes(body.role)) patch.role = body.role;
  if (body.is_active !== undefined) patch.is_active = Boolean(body.is_active);
  if (body.telegram_user_id !== undefined) {
    patch.telegram_user_id = body.telegram_user_id ? Number(body.telegram_user_id) : null;
  }

  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from("admin_users")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, member: data });
}
