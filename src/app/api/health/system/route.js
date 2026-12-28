import { NextResponse } from "next/server";
import { isSupabaseAdminConfigured, isSupabasePublicConfigured } from "@/lib/supabase/config";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

/**
 * External Uptime & System Health Endpoint.
 *
 * Status values:
 * - operational  (Green)
 * - warning      (Yellow)
 * - critical     (Red)
 * - not_configured (Gray)
 *
 * Never reports an integration as operational unless actively tested.
 */
export async function GET() {
  const checkedAt = new Date().toISOString();
  const checks = {
    website: { status: "operational", label: "Website", detail: "HTTP server responding" },
    supabase: { status: "not_configured", label: "Supabase Connection", detail: "Not configured" },
    database: { status: "not_configured", label: "Database Response", detail: "Not tested" },
    storage: { status: "not_configured", label: "Storage Buckets", detail: "Not tested" },
    customerBot: {
      status: process.env.TELEGRAM_CUSTOMER_BOT_TOKEN ? "warning" : "not_configured",
      label: "Customer Telegram Bot",
      detail: process.env.TELEGRAM_CUSTOMER_BOT_TOKEN
        ? "Token configured — live webhook test pending (Phase 7)"
        : "Not configured",
    },
    paymentBot: {
      status: process.env.TELEGRAM_PAYMENT_BOT_TOKEN ? "warning" : "not_configured",
      label: "Payment Admin Telegram Bot",
      detail: process.env.TELEGRAM_PAYMENT_BOT_TOKEN
        ? "Token configured — live webhook test pending (Phase 7)"
        : "Not configured",
    },
    orderProcessing: { status: "not_configured", label: "Order Processing", detail: "Awaiting DB check" },
  };

  if (isSupabasePublicConfigured() && isSupabaseAdminConfigured()) {
    const start = Date.now();
    try {
      const admin = createAdminSupabaseClient();
      const { error: dbErr } = await admin
        .from("products")
        .select("id", { count: "exact", head: true });
      const latencyMs = Date.now() - start;

      if (dbErr) {
        checks.supabase = { status: "critical", label: "Supabase Connection", detail: "Connection error" };
        checks.database = { status: "critical", label: "Database Response", detail: "Query failed" };
        checks.orderProcessing = { status: "critical", label: "Order Processing", detail: "Unavailable" };
      } else {
        checks.supabase = { status: "operational", label: "Supabase Connection", detail: "Connected" };
        checks.database = {
          status: latencyMs > 1200 ? "warning" : "operational",
          label: "Database Response",
          detail: `${latencyMs}ms`,
          latencyMs,
        };
        checks.orderProcessing = {
          status: "operational",
          label: "Order Processing",
          detail: "Ready",
        };
      }

      const { data: buckets, error: bErr } = await admin.storage.listBuckets();
      if (bErr) {
        checks.storage = { status: "critical", label: "Storage Buckets", detail: "Check failed" };
      } else {
        const names = (buckets || []).map((b) => b.id);
        const hasBoth = names.includes("food-images") && names.includes("payment-receipts");
        checks.storage = {
          status: hasBoth ? "operational" : "warning",
          label: "Storage Buckets",
          detail: hasBoth ? "Configured & accessible" : "Incomplete configuration",
        };
      }
    } catch {
      checks.supabase = {
        status: "critical",
        label: "Supabase Connection",
        detail: "Connection error",
      };
    }
  }

  return NextResponse.json({
    ok: checks.database.status !== "critical",
    checkedAt,
    checks,
  });
}
