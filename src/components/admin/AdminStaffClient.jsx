"use client";

import { useState } from "react";
import { UserPlus, Shield, CheckCircle2, Ban } from "lucide-react";
import { ROLE_LABELS } from "@/lib/admin/roles";
import { formatChicagoDateTime } from "@/lib/admin/timezone";
import { useToast } from "@/components/ToastProvider";

const ROLE_DESC = {
  owner: "Full administrative access including payment destination & staff management.",
  manager: "Menu, categories, orders, customers, analytics & payment verification.",
  kitchen: "Paid approved orders only and preparation status transitions.",
  developer: "Technical diagnostics, system health, menu & non-sensitive settings.",
};

export function AdminStaffClient({ initialStaff, currentAdminId }) {
  const { showToast } = useToast();
  const [staff, setStaff] = useState(initialStaff || []);
  const [form, setForm] = useState({ email: "", auth_user_id: "", telegram_user_id: "", role: "manager" });
  const [adding, setAdding] = useState(false);

  async function handleAdd(e) {
    e.preventDefault();
    const res = await fetch("/api/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      showToast(data.error || "Could not add staff member.", "error");
      return;
    }
    setStaff((prev) => [...prev, data.member]);
    setForm({ email: "", auth_user_id: "", telegram_user_id: "", role: "manager" });
    setAdding(false);
    showToast("Staff record created.");
  }

  async function updateMember(id, patch, msg) {
    const res = await fetch("/api/admin/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      showToast(data.error || "Update failed.", "error");
      return;
    }
    setStaff((prev) => prev.map((m) => (m.id === id ? data.member : m)));
    showToast(msg);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
            Owner Only · Enforced on Server & Database
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">Staff & Permissions</h1>
        </div>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#E97824] px-5 py-3 text-xs font-bold text-white"
        >
          <UserPlus className="h-4 w-4" /> Add Staff Record
        </button>
      </div>

      {/* Role Legend */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(ROLE_LABELS).map(([key, label]) => (
          <div key={key} className="rounded-2xl border border-[#171717]/10 bg-white p-4 dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-[#E97824]">
              <Shield className="h-3.5 w-3.5" /> {label}
            </p>
            <p className="mt-1.5 text-xs text-[#655c52] dark:text-[#a89f93]">{ROLE_DESC[key]}</p>
          </div>
        ))}
      </div>

      {adding && (
        <form
          onSubmit={handleAdd}
          className="grid gap-3 rounded-3xl border border-[#E97824]/40 bg-white p-5 dark:bg-[#201f1e] sm:grid-cols-2"
        >
          <input
            required
            type="email"
            placeholder="Staff email *"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2.5 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2.5 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
          >
            <option value="owner">Owner</option>
            <option value="manager">Manager</option>
            <option value="kitchen">Kitchen</option>
            <option value="developer">Developer</option>
          </select>
          <input
            placeholder="Supabase Auth User UUID (create user in Supabase Auth first)"
            value={form.auth_user_id}
            onChange={(e) => setForm({ ...form, auth_user_id: e.target.value })}
            className="rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2.5 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
          />
          <input
            placeholder="Telegram User ID (optional, for Phase 7 bot)"
            value={form.telegram_user_id}
            onChange={(e) => setForm({ ...form, telegram_user_id: e.target.value })}
            className="rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2.5 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
          />
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" className="rounded-xl bg-[#E97824] px-5 py-2.5 text-xs font-bold text-white">
              Save Staff Member
            </button>
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="rounded-xl border border-[#171717]/15 px-4 py-2.5 text-xs font-semibold dark:border-[#F8F3EA]/15"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Table / Cards */}
      <div className="space-y-3">
        {staff.map((m) => (
          <div
            key={m.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#171717]/10 bg-white p-4 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]"
          >
            <div>
              <p className="font-semibold">
                {m.email} {m.id === currentAdminId && <span className="text-xs text-[#C6A267]">(You)</span>}
              </p>
              <p className="text-xs text-[#756b60]">
                Added {formatChicagoDateTime(m.created_at)}
                {m.telegram_user_id ? ` · Telegram ID: ${m.telegram_user_id}` : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={m.role}
                disabled={m.id === currentAdminId}
                onChange={(e) => updateMember(m.id, { role: e.target.value }, "Role updated.")}
                className="rounded-xl border border-[#171717]/15 bg-transparent px-3 py-1.5 text-xs font-bold uppercase dark:border-[#F8F3EA]/15"
              >
                <option value="owner">Owner</option>
                <option value="manager">Manager</option>
                <option value="kitchen">Kitchen</option>
                <option value="developer">Developer</option>
              </select>

              {m.id !== currentAdminId && (
                <button
                  type="button"
                  onClick={() =>
                    updateMember(
                      m.id,
                      { is_active: !m.is_active },
                      m.is_active ? "Staff account disabled." : "Staff account enabled."
                    )
                  }
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                    m.is_active
                      ? "bg-red-500/10 text-red-700 dark:text-red-400"
                      : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                  }`}
                >
                  {m.is_active ? <Ban className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  {m.is_active ? "Disable" : "Enable"}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
