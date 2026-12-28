# Tashkent Grill House — Phase 9 Performance, Reliability & SEO Report

**Date:** December 28, 2026  
**Framework:** Next.js `15.5.31` (App Router) · React `19.1.0` · Tailwind CSS `4.1.8` · Supabase  

---

## 1. Image & Media Optimizations
- Next.js Image Optimization enabled (`formats: ["image/avif", "image/webp"]`, `unoptimized: false`) in [next.config.mjs](file:///c:/Users/windows/Desktop/adamni%20sayti/next.config.mjs).
- Remote storage pattern restricted strictly to `https://**.supabase.co/storage/v1/object/public/**`.
- Admin uploads (`/api/admin/upload`) automatically rotate, crop to `1200×900` (`4:3`), and convert to optimized WebP (`quality: 84`) via `sharp`.
- Lazy loading default on all below-the-fold product cards and gallery images; `priority` set strictly on the hero image and top header logo.
- Responsive `sizes` attributes prevent mobile devices from downloading full-resolution desktop images.
- Clean local SVG placeholder fallback in [ProductImage.jsx](file:///c:/Users/windows/Desktop/adamni%20sayti/src/components/ProductImage.jsx) prevents broken image icons.

## 2. Font, Bundle & Runtime Performance
- **Fonts:** Loaded via `next/font/google` (`Plus Jakarta Sans` & `Cormorant Garamond`) with `display: "swap"` (zero layout shift / FOIT).
- **Shared First Load JS:** `103 kB` across all routes (compact for React 19 + Motion + Zustand + Supabase SSR).
- **Key Route Sizes (verified production build):**
  - `/` (Homepage): `9.17 kB` route JS (`174 kB` first load)
  - `/menu`: `4.95 kB` route JS (`170 kB` first load)
  - `/product/[slug]`: `7.59 kB` route JS (`166 kB` first load)
  - `/cart`: `3.27 kB` route JS (`168 kB` first load)
  - `/checkout`: `8.77 kB` route JS (`122 kB` first load)
  - `/admin`: `6.63 kB` route JS (`237 kB` first load)
- **Caching & Revalidation:** Storefront pages use ISR (`revalidate = 60`), sitemap uses `revalidate = 3600`, and admin mutations immediately call `revalidatePath()` on `/`, `/menu`, and `/product/[slug]`.
- **Realtime & Memory Cleanup:** Every Supabase Realtime channel and `setInterval` poller properly unsubscribes/clears inside `useEffect` cleanup. Zustand cart persists safely across refreshes and failed requests.

## 3. Reliability & Error Handling
- Added [error.jsx](file:///c:/Users/windows/Desktop/adamni%20sayti/src/app/error.jsx) global error boundary (preserves cart on crash).
- Added [not-found.jsx](file:///c:/Users/windows/Desktop/adamni%20sayti/src/app/not-found.jsx) custom 404 page.
- Added [NetworkStatusBanner.jsx](file:///c:/Users/windows/Desktop/adamni%20sayti/src/components/NetworkStatusBanner.jsx) offline detector reminding customers their bag stays saved locally.
- Database health endpoint (`/api/health/system`) responds cleanly (`~529ms` DB roundtrip measured live).
- Safe fallback polling (`15s`) activates automatically alongside Realtime on the Payment Waiting screen.

## 4. SEO Readiness (Verified Restaurant Info Only)
- [robots.js](file:///c:/Users/windows/Desktop/adamni%20sayti/src/app/robots.js): Allows `/`, `/menu`, `/product/*`; disallows `/admin`, `/api`, `/cart`, `/checkout`, `/payment`, `/orders`, `/profile`.
- [sitemap.js](file:///c:/Users/windows/Desktop/adamni%20sayti/src/app/sitemap.js): Dynamic sitemap including `/`, `/menu`, and published Supabase product slugs.
- [layout.jsx](file:///c:/Users/windows/Desktop/adamni%20sayti/src/app/layout.jsx): Open Graph metadata, Twitter card, favicon (`src/app/icon.png`), and verified `Restaurant` JSON-LD schema (no invented phone, ratings, or opening hours).

## 5. Independent Uptime Monitoring Setup
Point an external monitor (e.g., UptimeRobot or Better Stack) at:
- `GET https://YOUR-DOMAIN.com/api/health/system` (check interval: `5 min`, alert on HTTP `!= 200` or `"ok":false`).
- Pair with Phase 7 Telegram alerts after HTTPS deployment.
