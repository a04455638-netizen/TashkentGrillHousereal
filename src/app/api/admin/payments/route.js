import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  const auth = await requireAdminApi(PERMISSIONS.payments);
  if (!auth.ok) return auth.response;

  const admin = createAdminSupabaseClient();
  const { data: payments, error } = await admin
    .from("payments")
    .select(
      `*, orders(id, order_number, contact_name, contact_phone, fulfillment_type, status, total_cents, kitchen_sent, created_at), payment_attempts(*), payment_receipts(*)`
    )
    .order("updated_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  // Generate short-lived PRIVATE signed URLs (never expose public receipt URLs!)
  const enriched = await Promise.all(
    (payments || []).map(async (payment) => {
      const receipts = await Promise.all(
        (payment.payment_receipts || []).map(async (receipt) => {
          let signedUrl = null;
          if (receipt.storage_path) {
            const { data } = await admin.storage
              .from("payment-receipts")
              .createSignedUrl(receipt.storage_path, 120);
            signedUrl = data?.signedUrl || null;
          }
          return { ...receipt, signedUrl };
        })
      );
      return { ...payment, payment_receipts: receipts };
    })
  );

  const { data: auditLogs } = await admin
    .from("payment_audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  return NextResponse.json({
    ok: true,
    payments: enriched,
    auditLogs: auditLogs || [],
  });
}
