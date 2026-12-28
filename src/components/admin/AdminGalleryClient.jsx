"use client";

import { useState, useRef } from "react";
import { Upload, Save, Trash2, Loader2, Megaphone, Images, Globe } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

const DEFAULT_INTERIOR = [
  { url: "/images/restaurant/dining-room-wide.webp", caption: "Main Dining Room" },
  { url: "/images/restaurant/dining-room-angle.webp", caption: "Table Settings & Seating" },
  { url: "/images/restaurant/window-dining-area.webp", caption: "Window Seating & Patio View" },
  { url: "/images/restaurant/coffee-bar-mural.webp", caption: "Hand-painted Uzbek Mural & Espresso Bar" },
];

export function AdminGalleryClient({ initialGallery, initialContent, initialAnnouncement }) {
  const { showToast } = useToast();
  const fileRef = useRef(null);
  const [photos, setPhotos] = useState(
    Array.isArray(initialGallery?.photos) && initialGallery.photos.length > 0
      ? initialGallery.photos
      : DEFAULT_INTERIOR
  );
  const [content, setContent] = useState({
    logoUrl: initialContent?.logoUrl || "/images/brand/tashkent-logo.png",
    description: initialContent?.description || "",
    phone: initialContent?.phone || "",
    address: initialContent?.address || "1995 Springbrook Square Dr, #107, Naperville, IL 60564, USA",
    instagram: initialContent?.instagram || "",
    telegram: initialContent?.telegram || "",
    hours: initialContent?.hours || "",
    heroBannerUrl: initialContent?.heroBannerUrl || "",
  });
  const [announcement, setAnnouncement] = useState({
    enabled: Boolean(initialAnnouncement?.enabled),
    text: initialAnnouncement?.text || "",
  });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  async function saveKey(key, value, msg) {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: "restaurant", key, value, is_public: true }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast(data.error || "Failed to save.", "error");
        return;
      }
      showToast(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleUpload(files) {
    const list = Array.from(files || []);
    if (!list.length) return;
    setUploading(true);
    try {
      const added = [];
      for (const file of list) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("folder", "gallery");
        const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
        const data = await res.json();
        if (res.ok && data.ok) {
          added.push({ url: data.url, caption: "Restaurant Photo" });
        } else {
          showToast(data.error || "Upload failed.", "error");
        }
      }
      if (added.length) {
        const next = [...photos, ...added];
        setPhotos(next);
        await saveKey("gallery", { photos: next }, "Gallery photo uploaded & saved.");
      }
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C6A267]">
          Website Branding & Atmosphere · No Table Reservations
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">Content & Gallery</h1>
      </div>

      {/* Announcement Banner */}
      <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
        <div className="flex items-center gap-2">
          <Megaphone className="h-4 w-4 text-[#E97824]" />
          <h2 className="font-serif text-xl font-semibold">Storefront Announcement</h2>
        </div>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="inline-flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={announcement.enabled}
              onChange={(e) => setAnnouncement({ ...announcement, enabled: e.target.checked })}
              className="h-4 w-4 accent-[#E97824]"
            />
            Show banner
          </label>
          <input
            value={announcement.text}
            onChange={(e) => setAnnouncement({ ...announcement, text: e.target.value })}
            placeholder="e.g., Fresh Tashkent Plov ready daily at 12:00 PM!"
            className="flex-1 rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#E97824] dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => saveKey("announcement", announcement, "Announcement saved.")}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E97824] px-4 py-2.5 text-xs font-bold text-white"
          >
            <Save className="h-3.5 w-3.5" /> Save
          </button>
        </div>
      </section>

      {/* Contact, Brand & Social */}
      <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-[#C6A267]" />
          <h2 className="font-serif text-xl font-semibold">Restaurant Details & Social Links</h2>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold">Official Logo Path (do not replace with non-logo photo)</label>
            <div className="mt-1 flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={content.logoUrl} alt="Official Logo" className="h-12 w-auto object-contain" />
              <input
                value={content.logoUrl}
                onChange={(e) => setContent({ ...content, logoUrl: e.target.value })}
                className="flex-1 rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-xs dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="text-xs font-semibold">Restaurant Description</label>
            <textarea
              rows={2}
              value={content.description}
              onChange={(e) => setContent({ ...content, description: e.target.value })}
              placeholder="Authentic Uzbek cuisine & Josper charcoal grill in Naperville..."
              className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold">Address</label>
            <input
              value={content.address}
              onChange={(e) => setContent({ ...content, address: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold">Phone (leave blank if unconfirmed)</label>
            <input
              value={content.phone}
              onChange={(e) => setContent({ ...content, phone: e.target.value })}
              placeholder="(630) 000-0000"
              className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold">Instagram Link</label>
            <input
              value={content.instagram}
              onChange={(e) => setContent({ ...content, instagram: e.target.value })}
              placeholder="https://instagram.com/..."
              className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold">Telegram Link</label>
            <input
              value={content.telegram}
              onChange={(e) => setContent({ ...content, telegram: e.target.value })}
              placeholder="https://t.me/..."
              className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="text-xs font-semibold">Working Hours (display text)</label>
            <input
              value={content.hours}
              onChange={(e) => setContent({ ...content, hours: e.target.value })}
              placeholder="Enter verified hours (e.g., Tue–Sun 11:00 AM – 10:00 PM)"
              className="mt-1 w-full rounded-xl border border-[#171717]/15 bg-[#F8F3EA]/50 px-3.5 py-2 text-sm dark:border-[#F8F3EA]/15 dark:bg-[#171717]"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => saveKey("site_content", content, "Restaurant content saved.")}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#171717] px-5 py-2.5 text-xs font-bold text-[#F8F3EA] hover:bg-[#E97824] dark:bg-[#E97824]"
        >
          <Save className="h-3.5 w-3.5" /> Save Details
        </button>
      </section>

      {/* Interior Gallery */}
      <section className="rounded-3xl border border-[#171717]/10 bg-white p-5 shadow-sm dark:border-[#F8F3EA]/10 dark:bg-[#201f1e]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Images className="h-4 w-4 text-[#C6A267]" />
            <h2 className="font-serif text-xl font-semibold">Interior & Restaurant Gallery</h2>
          </div>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(e) => handleUpload(e.target.files)}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#E97824] px-4 py-2 text-xs font-bold text-white"
            >
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              Upload Photo
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {photos.map((p, idx) => (
            <div key={`${p.url}-${idx}`} className="overflow-hidden rounded-2xl border border-[#171717]/10 bg-[#F8F3EA]/40 dark:border-[#F8F3EA]/10 dark:bg-[#171717]">
              <div className="aspect-[4/3] w-full overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={p.caption || "Restaurant photo"} className="h-full w-full object-cover" />
              </div>
              <div className="flex items-center gap-2 p-2.5">
                <input
                  value={p.caption || ""}
                  onChange={(e) => {
                    const next = photos.map((item, i) => (i === idx ? { ...item, caption: e.target.value } : item));
                    setPhotos(next);
                  }}
                  className="flex-1 rounded-lg bg-transparent px-2 py-1 text-xs outline-none focus:bg-white dark:focus:bg-[#201f1e]"
                />
                <button
                  type="button"
                  aria-label="Remove gallery photo"
                  onClick={() => {
                    const next = photos.filter((_, i) => i !== idx);
                    setPhotos(next);
                    saveKey("gallery", { photos: next }, "Photo removed from gallery.");
                  }}
                  className="rounded-lg p-1.5 text-red-600 hover:bg-red-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => saveKey("gallery", { photos }, "Gallery captions saved.")}
          className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#171717]/15 px-4 py-2 text-xs font-bold hover:border-[#E97824] dark:border-[#F8F3EA]/15"
        >
          <Save className="h-3.5 w-3.5" /> Save Gallery Order & Captions
        </button>
      </section>
    </div>
  );
}
