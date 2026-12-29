import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdminApi } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  const auth = await requireAdminApi(["owner", "manager", "developer"]);
  if (!auth.ok) return auth.response;

  const admin = createAdminSupabaseClient();
  const { data: settingsRows } = await admin
    .from("restaurant_settings")
    .select("*")
    .order("key", { ascending: true });

  let paymentSettings = null;
  if (auth.session.role === "owner" || auth.session.role === "manager") {
    const { data: payRow } = await admin
      .from("payment_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    paymentSettings = payRow || null;
  }

  return NextResponse.json({
    ok: true,
    role: auth.session.role,
    settings: settingsRows || [],
    paymentSettings,
  });
}

export async function PATCH(request) {
  const body = await request.json();
  const target = body?.target || "restaurant";

  if (target === "payment") {
    // Strictly OWNER ONLY for payment destination settings
    const auth = await requireAdminApi(PERMISSIONS.paymentSettings);
    if (!auth.ok) return auth.response;

    const admin = createAdminSupabaseClient();
    const payload = {
      id: 1,
      is_configured: Boolean(body?.is_configured),
      method_label: String(body?.method_label || "").trim(),
      recipient_name: String(body?.recipient_name || "").trim(),
      destination_details: String(body?.destination_details || "").trim(),
      instructions: String(body?.instructions || "").trim(),
      test_mode_enabled: Boolean(body?.test_mode_enabled),
      test_mode_tester_telegram_ids: String(body?.test_mode_tester_telegram_ids || "").trim(),
      test_mode_tester_emails: String(body?.test_mode_tester_emails || "").trim(),
      updated_by: auth.session.admin.id,
    };

    const { data, error } = await admin
      .from("payment_settings")
      .upsert(payload, { onConflict: "id" })
      .select("*")
      .single();

    if (error && /test_mode_/i.test(error.message || "")) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Run migration 202612280005_test_payment_mode.sql in Supabase SQL Editor first to enable Test Payment Mode.",
        },
        { status: 400 }
      );
    }

    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, paymentSettings: data });
  }

  // Restaurant/Content settings: owner or developer (managers may update gallery/content)
  const auth = await requireAdminApi(
    body?.key === "gallery" || body?.key === "site_content" || body?.key === "announcement"
      ? ["owner", "manager", "developer"]
      : PERMISSIONS.settings
  );
  if (!auth.ok) return auth.response;

  const key = String(body?.key || "").trim();
  if (!key) return NextResponse.json({ ok: false, error: "Setting key required." }, { status: 400 });

  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from("restaurant_settings")
    .upsert(
      {
        key,
        value: body?.value ?? {},
        is_public: Boolean(body?.is_public),
        description: body?.description || null,
        updated_by: auth.session.admin.id,
      },
      { onConflict: "key" }
    )
    .select("*")
    .single();

  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });

  revalidatePath("/");
  revalidatePath("/menu");
  return NextResponse.json({ ok: true, setting: data });
}
