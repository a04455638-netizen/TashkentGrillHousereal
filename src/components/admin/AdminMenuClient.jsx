"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Plus,
  Search,
  Upload,
  X,
  Edit3,
  Copy,
  EyeOff,
  Eye,
  Archive,
  RotateCcw,
  ImageOff,
  DollarSign,
  Leaf,
  Flame,
  Star,
  Sparkles,
  Check,
  Loader2,
  Trash2,
} from "lucide-react";
import { formatUSD } from "@/lib/format";
import { useToast } from "@/components/ToastProvider";
import { useAdminLocale } from "@/components/admin/AdminShell";
import { localizeCategory, localizeProduct } from "@/i18n/catalog";

const EMPTY_FORM = {
  id: null,
  name: "",
  name_uz: "",
  name_ru: "",
  description: "",
  description_uz: "",
  description_ru: "",
  price_usd: "",
  category_id: "",
  image_url: "",
  gallery: [],
  image_source: "restaurant",
  is_available: true,
  is_published: true,
  is_featured: false,
  is_popular: false,
  is_vegetarian: false,
  is_spicy: false,
};

function isMissingPhoto(product) {
  return !product.image_url || product.image_source === "placeholder" || product.image_url.includes("/placeholders/");
}

function isMissingPrice(product) {
  return product.price_cents === null || product.price_cents === undefined || !product.price_verified;
}

export function AdminMenuClient({ initialProducts, initialCategories, role }) {
  const { showToast } = useToast();
  const { t, locale } = useAdminLocale();
  const m = t.menu;
  const cm = t.common;
  const searchParams = useSearchParams();
  const fileInputRef = useRef(null);

  const [products, setProducts] = useState(initialProducts || []);
  const [categories, setCategories] = useState(initialCategories || []);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all"); // all | available | sold_out | hidden | missing_photos | missing_prices | archived
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(null);
  const [creatingCat, setCreatingCat] = useState(false);
  const [newCatName, setNewCatName] = useState("");

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      openNew();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const catMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])),
    [categories]
  );

  const counts = useMemo(() => {
    const missingPhotos = products.filter(isMissingPhoto).length;
    const missingPrices = products.filter(isMissingPrice).length;
    const hidden = products.filter((p) => !p.is_published).length;
    const soldOut = products.filter((p) => p.is_published && !p.is_available && !isMissingPrice(p)).length;
    return { total: products.length, missingPhotos, missingPrices, hidden, soldOut };
  }, [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "all" && p.category_id !== categoryFilter) return false;
      if (statusFilter === "available" && (!p.is_published || !p.is_available)) return false;
      if (statusFilter === "sold_out" && (p.is_available || !p.is_published)) return false;
      if (statusFilter === "hidden" && p.is_published) return false;
      if (statusFilter === "archived" && p.is_published) return false;
      if (statusFilter === "missing_photos" && !isMissingPhoto(p)) return false;
      if (statusFilter === "missing_prices" && !isMissingPrice(p)) return false;
      if (q) {
        const hay = `${p.name} ${p.name_uz || ""} ${p.name_ru || ""} ${p.description || ""} ${p.slug || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, query, categoryFilter, statusFilter]);

  function openNew() {
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0]?.id || "main-courses",
    });
    setCreatingCat(false);
    setNewCatName("");
    setModalOpen(true);
  }

  function openEdit(product) {
    setForm({
      id: product.id,
      name: product.name || "",
      name_uz: product.name_uz || "",
      name_ru: product.name_ru || "",
      description: product.description || "",
      description_uz: product.description_uz || "",
      description_ru: product.description_ru || "",
      price_usd:
        product.price_cents !== null && product.price_cents !== undefined
          ? (product.price_cents / 100).toFixed(2)
          : "",
      category_id: product.category_id || categories[0]?.id || "",
      image_url: product.image_url || "",
      gallery: Array.isArray(product.gallery) && product.gallery.length > 0
        ? product.gallery
        : product.image_url && !product.image_url.includes("/placeholders/")
        ? [product.image_url]
        : [],
      image_source: product.image_source || "restaurant",
      is_available: Boolean(product.is_available),
      is_published: Boolean(product.is_published),
      is_featured: Boolean(product.is_featured),
      is_popular: Boolean(product.is_hit),
      is_vegetarian: Boolean(product.is_vegetarian),
      is_spicy: Boolean(product.is_spicy),
    });
    setCreatingCat(false);
    setNewCatName("");
    setModalOpen(true);
  }

  async function handleFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    setUploading(true);
    try {
      const uploadedUrls = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("folder", "dishes");
        const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          showToast(data.error || "Image upload failed.", "error");
        } else {
          uploadedUrls.push(data.url);
        }
      }
      if (uploadedUrls.length > 0) {
        setForm((prev) => {
          const nextGallery = [...prev.gallery, ...uploadedUrls];
          return {
            ...prev,
            gallery: nextGallery,
            image_url: prev.image_url && !prev.image_url.includes("/placeholders/") ? prev.image_url : uploadedUrls[0],
            image_source: "restaurant",
          };
        });
        showToast(`${uploadedUrls.length} photo${uploadedUrls.length > 1 ? "s" : ""} optimized & uploaded.`);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleInlineCreateCategory() {
    if (!newCatName.trim()) return;
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCatName.trim() }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      showToast(data.error || "Could not create category.", "error");
      return;
    }
    setCategories((prev) => [...prev, data.category]);
    setForm((prev) => ({ ...prev, category_id: data.category.id }));
    setNewCatName("");
    setCreatingCat(false);
    showToast(`Category "${data.category.name}" created.`);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.category_id) {
      showToast(m.requiredErr, "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        name_uz: form.name_uz.trim() || null,
        name_ru: form.name_ru.trim() || null,
        description: form.description.trim() || null,
        description_uz: form.description_uz.trim() || null,
        description_ru: form.description_ru.trim() || null,
        price_usd: form.price_usd.trim() === "" ? null : Number(form.price_usd),
        category_id: form.category_id,
        image_url: form.image_url || form.gallery[0] || `/images/menu/placeholders/${form.category_id}.svg`,
        gallery: form.gallery,
        image_source: form.gallery.length > 0 || (form.image_url && !form.image_url.includes("/placeholders/")) ? form.image_source : "placeholder",
        is_available: form.is_available,
        is_published: form.is_published,
        is_featured: form.is_featured,
        is_popular: form.is_popular,
        is_vegetarian: form.is_vegetarian,
        is_spicy: form.is_spicy,
      };

      const isEdit = Boolean(form.id);
      const res = await fetch(isEdit ? `/api/admin/products/${form.id}` : "/api/admin/products", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast(data.error || "Failed to save dish.", "error");
        return;
      }

      if (isEdit) {
        setProducts((prev) => prev.map((p) => (p.id === data.product.id ? data.product : p)));
        showToast(m.savedToast);
      } else {
        setProducts((prev) => [data.product, ...prev]);
        showToast(m.createdToast);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function quickPatch(product, patch, msg) {
    const res = await fetch(`/api/admin/products/${product.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      showToast(data.error || "Update failed.", "error");
      return;
    }
    setProducts((prev) => prev.map((p) => (p.id === data.product.id ? data.product : p)));
    showToast(msg);
  }

  async function duplicateProduct(product) {
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `${product.name} (Copy)`,
        name_uz: product.name_uz,
        name_ru: product.name_ru,
        description: product.description,
        description_uz: product.description_uz,
        description_ru: product.description_ru,
        price_usd: product.price_cents !== null ? (product.price_cents / 100).toFixed(2) : null,
        category_id: product.category_id,
        image_url: product.image_url,
        gallery: product.gallery || [],
        image_source: product.image_source,
        is_available: false,
        is_published: false,
        is_featured: false,
        is_popular: false,
        is_vegetarian: product.is_vegetarian,
        is_spicy: product.is_spicy,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      showToast(data.error || "Duplicate failed.", "error");
      return;
    }
    setProducts((prev) => [data.product, ...prev]);
    showToast(m.duplicatedToast);
  }

  async function archiveProduct(product) {
    const res = await fetch(`/api/admin/products/${product.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      showToast(data.error || "Archive failed.", "error");
      return;
    }
    setProducts((prev) => prev.map((p) => (p.id === data.product.id ? data.product : p)));
    setConfirmArchive(null);
    showToast(`"${product.name}" ${m.archivedToast}`);
  }

  const previewPriceCents =
    form.price_usd !== "" && Number.isFinite(Number(form.price_usd))
      ? Math.round(Number(form.price_usd) * 100)
      : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
            {m.eyebrow}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">{m.title}</h1>
          <p className="mt-1 text-xs text-[#756b60] dark:text-[#a89f93]">
            {m.summaryLine
              .replace("{total}", String(counts.total))
              .replace("{photos}", String(counts.missingPhotos))
              .replace("{prices}", String(counts.missingPrices))}
          </p>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#E97824] px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#E97824]/25 transition hover:bg-[#d46515]"
        >
          <Plus className="h-5 w-5" />
          <span>{m.addDish}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="space-y-3 rounded-3xl border border-[#171717]/10 bg-white p-4 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c9184]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={m.searchPlaceholder}
              className="w-full rounded-2xl border border-[#171717]/12 bg-[#F8F3EA]/60 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/12 dark:bg-[#171717] [&::-webkit-search-cancel-button]:appearance-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label={m.filterCategoryAria}
            className="rounded-2xl border border-[#171717]/12 bg-[#F8F3EA]/60 px-4 py-2.5 text-sm font-medium outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/12 dark:bg-[#171717]"
          >
            <option value="all">{m.allCategories} ({categories.length})</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {localizeCategory(cat, locale).name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", label: `${cm.all} (${counts.total})` },
            { id: "available", label: m.filterAvailable },
            { id: "sold_out", label: `${m.filterSoldOut} (${counts.soldOut})` },
            { id: "missing_photos", label: `${m.missingPhotos} (${counts.missingPhotos})`, warn: counts.missingPhotos > 0 },
            { id: "missing_prices", label: `${m.missingPrices} (${counts.missingPrices})`, warn: counts.missingPrices > 0 },
            { id: "hidden", label: `${m.filterHidden} (${counts.hidden})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab.id
                  ? "bg-[#171717] text-[#F8F3EA] dark:bg-[#E97824] dark:text-white"
                  : tab.warn
                  ? "border border-[#E97824]/40 bg-[#E97824]/10 text-[#c95e12] dark:text-[#f29b59]"
                  : "border border-[#171717]/12 bg-[#F8F3EA]/60 text-[#4e473f] dark:border-[#F8F3EA]/12 dark:bg-[#171717] dark:text-[#d4cbc0]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#171717]/20 bg-white/60 p-12 text-center dark:border-[#F8F3EA]/20 dark:bg-[#201f1e]/60">
          <p className="font-serif text-xl font-semibold">{m.noResultsTitle}</p>
          <p className="mt-1 text-xs text-[#756b60]">{m.noResultsSub}</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((product) => {
            const noPhoto = isMissingPhoto(product);
            const noPrice = isMissingPrice(product);
            const locProd = localizeProduct(product, locale);
            const locCatName = catMap[product.category_id]
              ? localizeCategory(catMap[product.category_id], locale).name
              : product.category_id;
            return (
              <div
                key={product.id}
                className={`flex flex-col overflow-hidden rounded-3xl border bg-white shadow-sm transition dark:bg-[#201f1e] ${
                  !product.is_published
                    ? "border-dashed border-[#171717]/25 opacity-75 dark:border-[#F8F3EA]/25"
                    : "border-[#171717]/10 dark:border-[#F8F3EA]/10"
                }`}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F8F3EA] dark:bg-[#171717]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={product.image_url || "/images/menu/placeholders/main-courses.svg"}
                    alt={locProd.name}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
                    {!product.is_published && (
                      <span className="rounded-full bg-zinc-900/85 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                        {cm.hidden}
                      </span>
                    )}
                    {product.is_published && !product.is_available && !noPrice && (
                      <span className="rounded-full bg-red-600/90 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                        {cm.soldOut}
                      </span>
                    )}
                    {noPhoto && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                        <ImageOff className="h-3 w-3" /> {m.photoNeeded}
                      </span>
                    )}
                    {noPrice && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#E97824] px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                        <DollarSign className="h-3 w-3" /> {cm.pricePending}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#C6A267]">
                        {locCatName}
                      </p>
                      <h3 className="truncate font-serif text-lg font-semibold">{locProd.name}</h3>
                    </div>
                    <span className="shrink-0 text-sm font-bold text-[#E97824]">
                      {noPrice ? m.pendingShort : formatUSD(product.price_cents)}
                    </span>
                  </div>

                  {locProd.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-[#756b60] dark:text-[#a89f93]">
                      {locProd.description}
                    </p>
                  )}

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {product.is_featured && (
                      <span className="rounded-full bg-[#C6A267]/15 px-2 py-0.5 text-[10px] font-semibold text-[#9a783d] dark:text-[#C6A267]">
                        {m.featured}
                      </span>
                    )}
                    {product.is_hit && (
                      <span className="rounded-full bg-[#E97824]/15 px-2 py-0.5 text-[10px] font-semibold text-[#E97824]">
                        {m.popular}
                      </span>
                    )}
                    {product.is_vegetarian && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        {m.vegetarian}
                      </span>
                    )}
                    {product.is_spicy && (
                      <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-400">
                        {m.spicy}
                      </span>
                    )}
                    <span className="rounded-full bg-[#171717]/6 px-2 py-0.5 text-[10px] font-medium text-[#655c52] dark:bg-white/8 dark:text-[#a89f93]">
                      {product.image_source === "restaurant"
                        ? m.realPhoto
                        : product.image_source === "ai-generated"
                        ? m.aiPhoto
                        : m.placeholder}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 pt-2 border-t border-[#171717]/8 dark:border-[#F8F3EA]/8">
                    <button
                      type="button"
                      onClick={() => openEdit(product)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#171717] px-3 py-2 text-xs font-semibold text-[#F8F3EA] hover:bg-[#E97824] dark:bg-[#F8F3EA] dark:text-[#171717] dark:hover:bg-[#E97824] dark:hover:text-white"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> {cm.edit}
                    </button>

                    <button
                      type="button"
                      disabled={noPrice}
                      onClick={() =>
                        quickPatch(
                          product,
                          { is_available: !product.is_available },
                          !product.is_available ? `${locProd.name} — ${cm.available}` : `${locProd.name} — ${cm.soldOut}`
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#171717]/12 px-3 py-2 text-xs font-semibold hover:border-[#E97824] disabled:opacity-40 dark:border-[#F8F3EA]/12"
                    >
                      {product.is_available ? m.markSoldOut : m.markAvailable}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        quickPatch(
                          product,
                          { is_published: !product.is_published },
                          !product.is_published ? `${locProd.name} — ${m.restore}` : `${locProd.name} — ${cm.hidden}`
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#171717]/12 px-2.5 py-1.5 text-[11px] font-semibold hover:border-[#C6A267] dark:border-[#F8F3EA]/12"
                    >
                      {product.is_published ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" /> {cm.hide}
                        </>
                      ) : (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" /> {m.restore}
                        </>
                      )}
                    </button>

                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => duplicateProduct(product)}
                        title={m.duplicate}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-[#171717]/12 px-2 py-1.5 text-[11px] font-semibold hover:border-[#C6A267] dark:border-[#F8F3EA]/12"
                      >
                        <Copy className="h-3.5 w-3.5" /> {cm.copy}
                      </button>
                      {(role === "owner" || role === "manager") && product.is_published && (
                        <button
                          type="button"
                          onClick={() => setConfirmArchive(product)}
                          title={m.archive}
                          className="inline-flex items-center justify-center rounded-xl border border-red-500/25 px-2.5 py-1.5 text-red-600 hover:bg-red-500/10 dark:text-red-400"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !saving && setModalOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: 28, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 28, scale: 0.98 }}
              className="relative z-10 flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-[#1e1d1c] sm:rounded-3xl"
            >
              <div className="flex items-center justify-between border-b border-[#171717]/10 px-6 py-4 dark:border-[#F8F3EA]/10">
                <h2 className="font-serif text-2xl font-semibold">
                  {form.id ? m.editDish : m.addDish}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label={cm.close}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#171717]/12 dark:border-[#F8F3EA]/15"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSave} className="grid flex-1 gap-6 overflow-y-auto p-6 lg:grid-cols-12">
                {/* Left Form Fields */}
                <div className="space-y-4 lg:col-span-7">
                  {/* Photo Drag & Drop */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-[#C6A267]">
                      {m.photosLabel}
                    </label>
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragActive(true);
                      }}
                      onDragLeave={() => setDragActive(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragActive(false);
                        handleFiles(e.dataTransfer.files);
                      }}
                      onClick={() => fileInputRef.current?.click()}
                      className={`mt-2 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition ${
                        dragActive
                          ? "border-[#E97824] bg-[#E97824]/10"
                          : "border-[#171717]/20 bg-[#F8F3EA]/60 hover:border-[#E97824] dark:border-[#F8F3EA]/20 dark:bg-[#171717]"
                      }`}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        className="hidden"
                        onChange={(e) => handleFiles(e.target.files)}
                      />
                      {uploading ? (
                        <Loader2 className="h-6 w-6 animate-spin text-[#E97824]" />
                      ) : (
                        <Upload className="h-6 w-6 text-[#C6A267]" />
                      )}
                      <p className="mt-2 text-xs font-semibold">
                        {uploading ? m.uploadingHint : m.uploadHint}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#756b60]">{m.uploadLimit}</p>
                    </div>

                    {form.gallery.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {form.gallery.map((url, idx) => (
                          <div
                            key={`${url}-${idx}`}
                            className={`group relative h-20 w-24 overflow-hidden rounded-xl border-2 ${
                              form.image_url === url ? "border-[#E97824]" : "border-transparent"
                            }`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={url} alt="" className="h-full w-full object-cover" />
                            <button
                              type="button"
                              onClick={() => setForm((p) => ({ ...p, image_url: url }))}
                              className="absolute bottom-0 inset-x-0 bg-black/60 py-0.5 text-[9px] font-bold text-white"
                            >
                              {form.image_url === url ? m.main : m.setMain}
                            </button>
                            <button
                              type="button"
                              aria-label={m.removePhoto}
                              onClick={() =>
                                setForm((p) => {
                                  const next = p.gallery.filter((g) => g !== url);
                                  return {
                                    ...p,
                                    gallery: next,
                                    image_url: p.image_url === url ? next[0] || "" : p.image_url,
                                  };
                                })
                              }
                              className="absolute right-1 top-1 rounded-full bg-red-600 p-0.5 text-white"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Names (EN / UZ / RU) */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="text-xs font-semibold">{m.nameEn}</label>
                      <input
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder={m.nameEnPlaceholder}
                        className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold">{m.nameUz}</label>
                      <input
                        value={form.name_uz}
                        onChange={(e) => setForm({ ...form, name_uz: e.target.value })}
                        placeholder={m.nameUzPlaceholder}
                        className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold">{m.nameRu}</label>
                      <input
                        value={form.name_ru}
                        onChange={(e) => setForm({ ...form, name_ru: e.target.value })}
                        placeholder={m.nameRuPlaceholder}
                        className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                      />
                    </div>
                  </div>

                  {/* Descriptions (EN / UZ / RU) */}
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-semibold">{m.descEn}</label>
                      <textarea
                        rows={2}
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                        placeholder={m.descEnPlaceholder}
                        className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="text-xs font-semibold">{m.descUz}</label>
                        <textarea
                          rows={2}
                          value={form.description_uz}
                          onChange={(e) => setForm({ ...form, description_uz: e.target.value })}
                          placeholder={m.descUzPlaceholder}
                          className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold">{m.descRu}</label>
                        <textarea
                          rows={2}
                          value={form.description_ru}
                          onChange={(e) => setForm({ ...form, description_ru: e.target.value })}
                          placeholder={m.descRuPlaceholder}
                          className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Price & Category */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-semibold">{m.priceUsd}</label>
                      <div className="relative mt-1">
                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#756b60]">$</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={form.price_usd}
                          onChange={(e) => setForm({ ...form, price_usd: e.target.value })}
                          placeholder="16.50"
                          className="w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 py-2.5 pl-8 pr-3.5 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold">{m.categoryLabel}</label>
                        <button
                          type="button"
                          onClick={() => setCreatingCat((v) => !v)}
                          className="text-[11px] font-bold text-[#E97824]"
                        >
                          {creatingCat ? cm.cancel : m.newCategory}
                        </button>
                      </div>
                      {creatingCat ? (
                        <div className="mt-1 flex gap-1.5">
                          <input
                            value={newCatName}
                            onChange={(e) => setNewCatName(e.target.value)}
                            placeholder={m.newCategoryPlaceholder}
                            className="flex-1 rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3 py-2 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                          />
                          <button
                            type="button"
                            onClick={handleInlineCreateCategory}
                            className="rounded-xl bg-[#E97824] px-3 py-2 text-xs font-bold text-white"
                          >
                            {cm.add}
                          </button>
                        </div>
                      ) : (
                        <select
                          required
                          value={form.category_id}
                          onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>{localizeCategory(c, locale).name}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  {/* Toggles */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {[
                      { key: "is_available", label: cm.available, icon: Check },
                      { key: "is_published", label: m.published, icon: Eye },
                      { key: "is_featured", label: m.featured, icon: Star },
                      { key: "is_popular", label: m.popular, icon: Sparkles },
                      { key: "is_vegetarian", label: m.vegetarian, icon: Leaf },
                      { key: "is_spicy", label: m.spicy, icon: Flame },
                    ].map((tgl) => {
                      const Icon = tgl.icon;
                      const active = Boolean(form[tgl.key]);
                      return (
                        <button
                          key={tgl.key}
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, [tgl.key]: !p[tgl.key] }))}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                            active
                              ? "border-[#E97824] bg-[#E97824]/12 text-[#171717] dark:text-[#F8F3EA]"
                              : "border-[#171717]/12 text-[#756b60] dark:border-[#F8F3EA]/12"
                          }`}
                        >
                          <Icon className={`h-3.5 w-3.5 ${active ? "text-[#E97824]" : "text-[#9c9184]"}`} />
                          <span>{tgl.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right Live Product Card Preview */}
                <div className="flex flex-col gap-4 lg:col-span-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#C6A267]">
                    {m.livePreview} ({locale.toUpperCase()})
                  </p>
                  <div className="overflow-hidden rounded-3xl border border-[#171717]/10 bg-[#F8F3EA]/40 shadow-md dark:border-[#F8F3EA]/10 dark:bg-[#171717]">
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[#ebe3d5] dark:bg-[#262523]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={
                          form.image_url ||
                          form.gallery[0] ||
                          `/images/menu/placeholders/${form.category_id || "main-courses"}.svg`
                        }
                        alt={form.name || m.previewPlaceholderName}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C6A267]">
                        {catMap[form.category_id]
                          ? localizeCategory(catMap[form.category_id], locale).name
                          : m.categoryLabel}
                      </p>
                      <h3 className="mt-1 font-serif text-xl font-semibold">
                        {(locale === "uz" ? form.name_uz : locale === "ru" ? form.name_ru : form.name) ||
                          form.name ||
                          m.previewPlaceholderName}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-[#655c52] dark:text-[#a89f93]">
                        {(locale === "uz"
                          ? form.description_uz
                          : locale === "ru"
                          ? form.description_ru
                          : form.description) ||
                          form.description ||
                          m.previewPlaceholderDesc}
                      </p>
                      <div className="mt-4 flex items-center justify-between">
                        <span className="text-base font-bold text-[#E97824]">
                          {previewPriceCents !== null ? formatUSD(previewPriceCents) : cm.pricePending}
                        </span>
                        <span className="rounded-full bg-[#171717] px-3.5 py-1.5 text-xs font-bold text-[#F8F3EA] dark:bg-[#E97824] dark:text-white">
                          {form.is_available && previewPriceCents !== null ? m.previewAdd : m.previewUnavailable}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-auto flex flex-col gap-2 pt-4">
                    <button
                      type="submit"
                      disabled={saving || uploading}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#E97824] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#E97824]/25 hover:bg-[#d46515] disabled:opacity-60"
                    >
                      {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                      <span>{form.id ? m.saveChanges : m.publishDish}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="w-full rounded-2xl border border-[#171717]/15 py-2.5 text-xs font-semibold dark:border-[#F8F3EA]/15"
                    >
                      {cm.cancel}
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Archive Confirmation Modal */}
      <AnimatePresence>
        {confirmArchive && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmArchive(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl dark:bg-[#201f1e]"
            >
              <h3 className="font-serif text-xl font-semibold">{m.archiveTitle}</h3>
              <p className="mt-2 text-xs text-[#655c52] dark:text-[#a89f93]">
                <strong>{localizeProduct(confirmArchive, locale).name}</strong> {m.archiveBody}
              </p>
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmArchive(null)}
                  className="flex-1 rounded-xl border border-[#171717]/15 py-2.5 text-xs font-semibold dark:border-[#F8F3EA]/15"
                >
                  {cm.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => archiveProduct(confirmArchive)}
                  className="flex-1 rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white hover:bg-red-700"
                >
                  {m.archiveBtn}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
