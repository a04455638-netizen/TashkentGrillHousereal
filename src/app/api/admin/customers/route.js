import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/auth";
import { PERMISSIONS } from "@/lib/admin/roles";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  const auth = await requireAdminApi(PERMISSIONS.customers);
  if (!auth.ok) return auth.response;

  const admin = createAdminSupabaseClient();
  const [{ data: customers, error: custErr }, { data: orders }] = await Promise.all([
    admin.from("customers").select("*").order("created_at", { ascending: false }).limit(200),
    admin
      .from("orders")
      .select("id, order_number, customer_id, contact_name, contact_phone, total_cents, payment_status, status, is_test, created_at")
      .order("created_at", { ascending: false })
      .limit(500),
  ]);

  if (custErr) return NextResponse.json({ ok: false, error: custErr.message }, { status: 500 });

  // Aggregate real stats cleanly from REAL DB orders only (exclude test orders)
  const byCustomer = {};
  for (const o of orders || []) {
    if (o.is_test) continue;
    const key = o.customer_id || `phone:${o.contact_phone}`;
    if (!byCustomer[key]) {
      byCustomer[key] = {
        key,
        name: o.contact_name,
        phone: o.contact_phone,
        totalOrders: 0,
        totalApprovedCents: 0,
        lastOrderAt: o.created_at,
        orders: [],
      };
    }
    byCustomer[key].totalOrders += 1;
    if (o.payment_status === "APPROVED") {
      byCustomer[key].totalApprovedCents += o.total_cents || 0;
    }
    byCustomer[key].orders.push(o);
  }

  return NextResponse.json({
    ok: true,
    customers: customers || [],
    aggregated: Object.values(byCustomer),
  });
}
