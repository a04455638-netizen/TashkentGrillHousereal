import fs from "fs";
import { CATEGORIES, MENU_ITEMS } from "../src/data/menu.js";
import { RESTAURANT_INFO } from "../src/data/restaurant.js";

const esc = (v) => {
  if (v === null || v === undefined) return "null";
  return "'" + String(v).replace(/'/g, "''") + "'";
};

const lines = [];
lines.push("-- =============================================================================");
lines.push("-- Tashkent Grill House — Idempotent Seed Script (8 Categories, 55 Products)");
lines.push("-- Safe to re-run: ON CONFLICT DO NOTHING preserves all administrator edits.");
lines.push("-- =============================================================================");
lines.push("");
lines.push("-- 1. Categories (8)");
lines.push(
  "insert into public.categories (id, slug, name, description, sort_order, image_url, image_source, is_active)"
);
lines.push("values");
lines.push(
  CATEGORIES.map(
    (c) =>
      "  (" +
      [
        esc(c.id),
        esc(c.slug),
        esc(c.name),
        esc(c.description),
        c.sortOrder,
        esc(c.image),
        esc(c.imageSource),
        "true",
      ].join(", ") +
      ")"
  ).join(",\n")
);
lines.push("on conflict (id) do nothing;");
lines.push("");
lines.push("-- 2. Products (55)");
lines.push(
  "insert into public.products (id, slug, category_id, name, description, description_verified, price_cents, price_verified, image_url, gallery, image_source, is_published, is_available, is_featured, is_hit, is_vegetarian, is_spicy, review_flag)"
);
lines.push("values");
lines.push(
  MENU_ITEMS.map(
    (i) =>
      "  (" +
      [
        esc(i.id),
        esc(i.slug),
        esc(i.categoryId),
        esc(i.name),
        esc(i.description),
        Boolean(i.descriptionVerified),
        i.priceCents === null ? "null" : i.priceCents,
        Boolean(i.priceVerified),
        esc(i.image),
        esc(JSON.stringify(i.gallery || [i.image])) + "::jsonb",
        esc(i.imageSource),
        "true",
        Boolean(i.isAvailable),
        Boolean(i.isFeatured),
        Boolean(i.isHit),
        Boolean(i.isVegetarian),
        Boolean(i.isSpicy),
        esc(i.reviewFlag || null),
      ].join(", ") +
      ")"
  ).join(",\n")
);
lines.push("on conflict (id) do nothing;");
lines.push("");
lines.push("-- 3. Restaurant Settings (verified facts only; zero invented hours/fees/taxes)");
lines.push("insert into public.restaurant_settings (key, value, is_public, description)");
lines.push("values");
const settingsRows = [
  ["address", RESTAURANT_INFO.address, true, "Verified physical restaurant location"],
  ["halal_notice", { text: RESTAURANT_INFO.halalNotice }, true, "Verified printed menu notice"],
  ["grill_notice", { text: RESTAURANT_INFO.grillNotice }, true, "Verified cooking method notice"],
  ["allergen_notice", { text: RESTAURANT_INFO.allergenNotice }, true, "Verified allergen notice"],
  [
    "service_charge_notice",
    { text: RESTAURANT_INFO.serviceChargeNotice },
    true,
    "Verified gratuity policy",
  ],
  ["currency", { code: "USD" }, true, "Default currency"],
  ["hours", { confirmed: false, schedule: null }, false, "Pending confirmation by owner"],
  [
    "fees",
    {
      tax_rate: null,
      delivery_fee_cents: null,
      minimum_order_cents: null,
      tips_enabled: false,
    },
    false,
    "Pending confirmation by owner",
  ],
  ["fulfillment", RESTAURANT_INFO.ordering.fulfillment, true, "Configurable fulfillment methods"],
];
lines.push(
  settingsRows
    .map(
      ([k, v, pub, d]) =>
        `  (${esc(k)}, ${esc(JSON.stringify(v))}::jsonb, ${Boolean(pub)}, ${esc(d)})`
    )
    .join(",\n")
);
lines.push("on conflict (key) do nothing;");
lines.push("");
lines.push("-- 4. Unconfigured Payment Settings row (no hardcoded real banking details)");
lines.push(
  "insert into public.payment_settings (id, is_configured, method_label, recipient_name, destination_details, instructions)"
);
lines.push(
  "values (1, false, 'Manual Bank Transfer (Not Yet Configured)', '', '', 'Include your unique Order ID in the transfer memo, then upload a clear receipt photo.')"
);
lines.push("on conflict (id) do nothing;");
lines.push("");

fs.writeFileSync("supabase/seed.sql", lines.join("\n"), "utf8");
console.log(
  `Generated supabase/seed.sql: ${CATEGORIES.length} categories, ${MENU_ITEMS.length} products, ${settingsRows.length} settings`
);
