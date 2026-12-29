import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { safePublicError } from "@/lib/security/errors";

const ALLOWED_ROLES = ["owner", "manager", "kitchen", "developer"];

function parsePositiveTelegramId(raw) {
  if (raw === null || raw === undefined || String(raw).trim() === "") return null;
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num <= 0) return NaN;
  return num;
}

export async function GET() {
  const auth = await requireAdminApi(PERMISSIONS.staff);
  if (!auth.ok) return auth.response;

  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from("admin_users")
    .select("id, auth_user_id, email, telegram_user_id, role, is_active, created_at")
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json(
      { ok: false, error: safePublicError(error, "Unable to load staff list.") },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true, staff: data || [] });
}

export async function POST(request) {
  const rl = checkRateLimit(request, { keyPrefix: "admin-staff", limit: 20, windowMs: 60_000 });
  if (!rl.allowed) return rl.response;

  const auth = await requireAdminApi(PERMISSIONS.staff);
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const email = String(body?.email || "").trim().toLowerCase();
  const authUserId = String(body?.auth_user_id || "").trim() || null;
  const role = ALLOWED_ROLES.includes(body?.role) ? body.role : "kitchen";
  const telegramId = parsePositiveTelegramId(body?.telegram_user_id);

  if (!email) {
    return NextResponse.json({ ok: false, error: "Staff email is required." }, { status: 400 });
  }
  if (Number.isNaN(telegramId)) {
    return NextResponse.json({ ok: false, error: "Invalid Telegram user ID." }, { status: 400 });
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
    .select("id, auth_user_id, email, telegram_user_id, role, is_active, created_at")
    .single();

  if (error) {
    return NextResponse.json(
      { ok: false, error: safePublicError(error, "Unable to add staff member.") },
      { status: 400 }
    );
  }
  return NextResponse.json({ ok: true, member: data }, { status: 201 });
}

export async function PATCH(request) {
  const rl = checkRateLimit(request, { keyPrefix: "admin-staff", limit: 20, windowMs: 60_000 });
  if (!rl.allowed) return rl.response;

  const auth = await requireAdminApi(PERMISSIONS.staff);
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const id = String(body?.id || "").trim();
  if (!id) return NextResponse.json({ ok: false, error: "Staff id required." }, { status: 400 });

  const isSelf = id === auth.session.admin.id;
  if (isSelf && body.is_active === false) {
    return NextResponse.json(
      { ok: false, error: "You cannot deactivate your own owner account." },
      { status: 400 }
    );
  }
  if (isSelf && body.role !== undefined && body.role !== "owner") {
    return NextResponse.json(
      { ok: false, error: "You cannot remove your own owner role." },
      { status: 400 }
    );
  }

  const patch = {};
  if (body.role !== undefined && ALLOWED_ROLES.includes(body.role)) patch.role = body.role;
  if (body.is_active !== undefined) patch.is_active = Boolean(body.is_active);
  if (body.telegram_user_id !== undefined) {
    const telegramId = parsePositiveTelegramId(body.telegram_user_id);
    if (Number.isNaN(telegramId)) {
      return NextResponse.json({ ok: false, error: "Invalid Telegram user ID." }, { status: 400 });
    }
    patch.telegram_user_id = telegramId;
  }

  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from("admin_users")
    .update(patch)
    .eq("id", id)
    .select("id, auth_user_id, email, telegram_user_id, role, is_active, created_at")
    .single();

  if (error) {
    return NextResponse.json(
      { ok: false, error: safePublicError(error, "Unable to update staff member.") },
      { status: 400 }
    );
  }
  return NextResponse.json({ ok: true, member: data });
}
