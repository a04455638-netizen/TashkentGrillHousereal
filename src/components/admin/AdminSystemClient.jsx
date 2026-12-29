"use client";

import { useState, useEffect, useCallback } from "react";
import { RefreshCw, Activity, BellRing, CheckCircle2, AlertTriangle, XCircle, Circle } from "lucide-react";
import { formatChicagoDateTime } from "@/lib/admin/timezone";

function statusMeta(status) {
  switch (status) {
    case "operational":
      return { label: "Operational", dot: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-400", border: "border-emerald-500/30", Icon: CheckCircle2 };
    case "warning":
      return { label: "Warning", dot: "bg-amber-500", text: "text-amber-700 dark:text-amber-300", border: "border-amber-500/35", Icon: AlertTriangle };
    case "critical":
      return { label: "Critical", dot: "bg-red-500", text: "text-red-700 dark:text-red-400", border: "border-red-500/35", Icon: XCircle };
    default:
      return { label: "Not Configured", dot: "bg-zinc-400", text: "text-zinc-600 dark:text-zinc-400", border: "border-zinc-400/30", Icon: Circle };
  }
}

export function AdminSystemClient() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);

  const runCheck = useCallback(async (fresh = false) => {
    setLoading(true);
    try {
      const res = await fetch(fresh ? "/api/health/system?fresh=1" : "/api/health/system", {
        cache: "no-store",
      });
      const data = await res.json();
      setHealth(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runCheck();
  }, [runCheck]);

  const entries = health?.checks ? Object.entries(health.checks) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
            Live Endpoint: /api/health/system
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">System Health</h1>
          <p className="mt-1 text-xs text-[#756b60]">
            Last check: {health?.checkedAt ? formatChicagoDateTime(health.checkedAt) : "Checking..."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => runCheck(true)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#E97824] px-5 py-3 text-xs font-bold text-white"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Run Health Check
        </button>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 text-xs font-semibold">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Operational</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Warning</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Critical</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-zinc-400" /> Not Configured</span>
      </div>

      {/* Checks Grid */}
      {loading && !health ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((k) => (
            <div key={k} className="h-28 animate-pulse rounded-3xl bg-white/60 dark:bg-[#201f1e]/60" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map(([key, item]) => {
            const meta = statusMeta(item.status);
            const Icon = meta.Icon;
            return (
              <div
                key={key}
                className={`rounded-3xl border bg-white p-5 shadow-sm dark:bg-[#201f1e] ${meta.border}`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                    <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                    {meta.label}
                  </span>
                  <Icon className={`h-4 w-4 ${meta.text}`} />
                </div>
                <h3 className="mt-3 font-serif text-xl font-semibold">{item.label}</h3>
                <p className="mt-1 text-xs text-[#655c52] dark:text-[#a89f93]">{item.detail}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Monitoring & Alert Events */}
      <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
        <div className="flex items-center gap-2">
          <BellRing className="h-4 w-4 text-[#C6A267]" />
          <h2 className="font-serif text-xl font-semibold">Uptime Monitoring & Telegram Alerts</h2>
        </div>
        <p className="mt-2 text-xs text-[#655c52] dark:text-[#a89f93]">
          All checks above run live against Supabase and the Telegram Bot API. Point an
          independent external monitor (e.g., UptimeRobot or Better Stack) at{" "}
          <code className="rounded bg-[#F8F3EA] px-1.5 py-0.5 font-mono text-[#171717] dark:bg-[#171717] dark:text-[#F8F3EA]">
            GET /api/health/system
          </code>{" "}
          to monitor the events below:
        </p>
        <ul className="mt-3 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
          {[
            "Website offline",
            "Website recovered",
            "Database connection failed",
            "Order submission failed",
            "Payment processing error",
            "Critical application error",
          ].map((ev) => (
            <li key={ev} className="flex items-center gap-2 rounded-xl bg-[#F8F3EA]/70 px-3 py-2 dark:bg-[#171717]">
              <Activity className="h-3.5 w-3.5 text-[#C6A267]" />
              <span>{ev}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
