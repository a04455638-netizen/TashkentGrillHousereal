import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { hasRole } from "@/lib/admin/roles";

/**
 * Resolve the currently authenticated Supabase user + verified active row
 * in `public.admin_users`. Server-only; never trusts client-supplied roles.
 */
export async function getAdminSession() {
  const userClient = await createServerSupabaseClient();
  if (!userClient) return null;

  const {
    data: { user },
    error: authErr,
  } = await userClient.auth.getUser();

  if (authErr || !user) return null;

  const adminClient = createAdminSupabaseClient();
  const lookupClient = adminClient || userClient;

  const { data: adminRow, error: adminErr } = await lookupClient
    .from("admin_users")
    .select("id, auth_user_id, email, telegram_user_id, role, is_active")
    .eq("auth_user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (adminErr || !adminRow) return null;

  return {
    user: { id: user.id, email: user.email },
    admin: adminRow,
    role: adminRow.role,
  };
}

/**
 * Enforce authentication + role check inside Server Component admin pages.
 */
export async function requireAdminPage(allowedRoles = null) {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }
  if (allowedRoles && !hasRole(session.role, allowedRoles)) {
    redirect("/admin?forbidden=1");
  }
  return session;
}

/**
 * Enforce authentication + role check inside `/api/admin/**` route handlers.
 */
export async function requireAdminApi(allowedRoles = null) {
  const session = await getAdminSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  if (allowedRoles && !hasRole(session.role, allowedRoles)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Insufficient permissions for this action." },
        { status: 403 }
      ),
    };
  }
  return { ok: true, session };
}
