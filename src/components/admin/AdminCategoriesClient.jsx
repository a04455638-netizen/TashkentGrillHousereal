"use client";

import { useState } from "react";
import { Plus, ArrowUp, ArrowDown, Edit3, Check, X, Eye, EyeOff } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { useAdminLocale } from "@/components/admin/AdminShell";
import { localizeCategory } from "@/i18n/catalog";

const EMPTY_CAT = {
  name: "",
  name_uz: "",
  name_ru: "",
  description: "",
  description_uz: "",
  description_ru: "",
};

export function AdminCategoriesClient({ initialCategories, productCounts }) {
  const { showToast } = useToast();
  const { t, locale } = useAdminLocale();
  const c = t.categories;
  const cm = t.common;

  const [categories, setCategories] = useState(initialCategories || []);
  const [adding, setAdding] = useState(false);
  const [newForm, setNewForm] = useState(EMPTY_CAT);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});

  async function handleCreate(e) {
    e.preventDefault();
    if (!newForm.name.trim()) return;
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newForm),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      showToast(data.error || c.createError, "error");
      return;
    }
    setCategories((prev) => [...prev, data.category]);
    setNewForm(EMPTY_CAT);
    setAdding(false);
    showToast(c.created);
  }

  async function patchCategory(id, patch, msg) {
    const res = await fetch("/api/admin/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      showToast(data.error || c.updateError, "error");
      return;
    }
    setCategories((prev) =>
      prev
        .map((cat) => (cat.id === id ? data.category : cat))
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    );
    if (msg) showToast(msg);
  }

  async function move(idx, dir) {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= categories.length) return;
    const a = categories[idx];
    const b = categories[targetIdx];
    const orderA = a.sort_order ?? idx;
    const orderB = b.sort_order ?? targetIdx;
    await Promise.all([
      patchCategory(a.id, { sort_order: orderB }),
      patchCategory(b.id, { sort_order: orderA }),
    ]);
    showToast(c.orderUpdated);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
            {c.eyebrow}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">{c.title}</h1>
        </div>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#E97824] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-[#E97824]/25 hover:bg-[#d46515]"
        >
          <Plus className="h-4 w-4" /> {c.addCategory}
        </button>
      </div>

      {adding && (
        <form
          onSubmit={handleCreate}
          className="grid gap-3 rounded-3xl border border-[#E97824]/40 bg-white p-5 shadow-sm dark:bg-[#201f1e] sm:grid-cols-3"
        >
          <div>
            <label className="text-xs font-semibold">{c.nameEn}</label>
            <input
              required
              placeholder={c.nameEnPlaceholder}
              value={newForm.name}
              onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold">{c.nameUz}</label>
            <input
              placeholder={c.nameUzPlaceholder}
              value={newForm.name_uz}
              onChange={(e) => setNewForm({ ...newForm, name_uz: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold">{c.nameRu}</label>
            <input
              placeholder={c.nameRuPlaceholder}
              value={newForm.name_ru}
              onChange={(e) => setNewForm({ ...newForm, name_ru: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold">{c.descEn}</label>
            <input
              placeholder={c.descEnPlaceholder}
              value={newForm.description}
              onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold">{c.descUz}</label>
            <input
              placeholder={c.descUzPlaceholder}
              value={newForm.description_uz}
              onChange={(e) => setNewForm({ ...newForm, description_uz: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold">{c.descRu}</label>
            <input
              placeholder={c.descRuPlaceholder}
              value={newForm.description_ru}
              onChange={(e) => setNewForm({ ...newForm, description_ru: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
            />
          </div>
          <div className="flex gap-2 sm:col-span-3">
            <button type="submit" className="rounded-xl bg-[#E97824] px-5 py-2.5 text-xs font-bold text-white">
              {c.createCategory}
            </button>
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="rounded-xl border border-[#171717]/15 px-4 py-2.5 text-xs font-semibold dark:border-[#F8F3EA]/15"
            >
              {cm.cancel}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {categories.map((cat, idx) => {
          const isEditing = editingId === cat.id;
          const locCat = localizeCategory(cat, locale);
          return (
            <div
              key={cat.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#171717]/10 bg-white p-4 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    aria-label={c.moveUp}
                    className="rounded-lg border border-[#171717]/12 p-1 hover:border-[#E97824] disabled:opacity-30 dark:border-[#F8F3EA]/12"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === categories.length - 1}
                    onClick={() => move(idx, 1)}
                    aria-label={c.moveDown}
                    className="rounded-lg border border-[#171717]/12 p-1 hover:border-[#E97824] disabled:opacity-30 dark:border-[#F8F3EA]/12"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>

                {isEditing ? (
                  <div className="grid flex-1 gap-2 sm:grid-cols-3">
                    <input
                      placeholder={c.nameEnPlaceholder}
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      className="rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3 py-1.5 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                    />
                    <input
                      placeholder={c.nameUzPlaceholder}
                      value={editForm.name_uz}
                      onChange={(e) => setEditForm({ ...editForm, name_uz: e.target.value })}
                      className="rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3 py-1.5 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                    />
                    <input
                      placeholder={c.nameRuPlaceholder}
                      value={editForm.name_ru}
                      onChange={(e) => setEditForm({ ...editForm, name_ru: e.target.value })}
                      className="rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3 py-1.5 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                    />
                    <input
                      placeholder={c.descEnPlaceholder}
                      value={editForm.description}
                      onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                      className="rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3 py-1.5 text-xs dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                    />
                    <input
                      placeholder={c.descUzPlaceholder}
                      value={editForm.description_uz}
                      onChange={(e) => setEditForm({ ...editForm, description_uz: e.target.value })}
                      className="rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3 py-1.5 text-xs dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                    />
                    <input
                      placeholder={c.descRuPlaceholder}
                      value={editForm.description_ru}
                      onChange={(e) => setEditForm({ ...editForm, description_ru: e.target.value })}
                      className="rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3 py-1.5 text-xs dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                    />
                  </div>
                ) : (
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate font-serif text-xl font-semibold">{locCat.name}</h3>
                      <span className="rounded-full bg-[#C6A267]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#9a783d] dark:text-[#C6A267]">
                        {productCounts[cat.id] || 0} {cm.dishes}
                      </span>
                      {!cat.is_active && (
                        <span className="rounded-full bg-zinc-500/20 px-2 py-0.5 text-[10px] font-bold">
                          {cm.hidden}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#756b60] dark:text-[#a89f93]">
                      {c.orderPrefix}{cat.sort_order} · EN: {cat.name}
                      {cat.name_uz ? ` · UZ: ${cat.name_uz}` : ""}
                      {cat.name_ru ? ` · RU: ${cat.name_ru}` : ""}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {isEditing ? (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        await patchCategory(cat.id, editForm, c.updated);
                        setEditingId(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#E97824] px-3 py-2 text-xs font-bold text-white"
                    >
                      <Check className="h-3.5 w-3.5" /> {cm.save}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label={cm.cancel}
                      className="inline-flex items-center rounded-xl border border-[#171717]/15 p-2 dark:border-[#F8F3EA]/15"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(cat.id);
                        setEditForm({
                          name: cat.name || "",
                          name_uz: cat.name_uz || "",
                          name_ru: cat.name_ru || "",
                          description: cat.description || "",
                          description_uz: cat.description_uz || "",
                          description_ru: cat.description_ru || "",
                        });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#171717]/12 px-3 py-2 text-xs font-semibold hover:border-[#E97824] dark:border-[#F8F3EA]/12"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> {cm.edit}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchCategory(
                          cat.id,
                          { is_active: !cat.is_active },
                          cat.is_active ? c.hiddenMsg : c.visibleMsg
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#171717]/12 px-3 py-2 text-xs font-semibold hover:border-[#C6A267] dark:border-[#F8F3EA]/12"
                    >
                      {cat.is_active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {cat.is_active ? cm.hide : cm.show}
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
