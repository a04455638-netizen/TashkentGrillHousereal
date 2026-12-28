# Tashkent Grill House — Web Storefront & Telegram Mini App (Phase 1)

A production-oriented, mobile-first restaurant ordering website and Telegram Mini App for **Tashkent Grill House**, located at:

> **1995 Springbrook Square Dr, #107, Naperville, IL 60564, USA**

> **Important (Phase 1 Scope):** This release uses structured local menu data with **no Supabase connection**, **no real payment processing**, and **no submitted orders**. Checkout is explicitly labeled as a **Demo Checkout** preview only.

---

## Tech Stack

- **Framework:** Next.js (App Router)
- **UI Library:** React 19
- **Language:** JavaScript (no TypeScript)
- **Styling:** Tailwind CSS v4
- **Animations:** Motion (`motion/react`)
- **State Management:** Zustand (persisted locally via `localStorage`)
- **Icons:** Lucide React
- **Images:** Next.js `<Image>` optimization + local category SVG placeholders
- **Linting:** ESLint (`eslint-config-next`)

---

## Brand Design System

- **Charcoal Black:** `#171717`
- **Signature Orange:** `#E97824`
- **Warm Cream:** `#F8F3EA`
- **Brushed Gold:** `#C6A267`
- **Typography:** Cormorant Garamond (display serif) + Plus Jakarta Sans (UI sans)
- **Themes:** Light (Warm Cream) and Dark (Charcoal) with flicker-free initialization
- **Default Language:** English (`en`) — i18n architecture prepared for Uzbek (`uz`) and Russian (`ru`)
- **Currency:** USD (all prices stored as integer cents)

---

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Quality Checks

```bash
npm run lint
npm run build
npm run start
```

---

## Project Structure

```text
├── public/
│   └── images/
│       ├── hero/
│       │   └── hero-feast.jpg              # AI-generated preview hero image
│       └── menu/
│           ├── *.jpg                       # AI-generated preview food photos (tracked in IMAGE_REGISTRY)
│           └── placeholders/               # Clean local SVG placeholders per category
│               ├── appetizers.svg
│               ├── desserts.svg
│               ├── from-the-grill.svg
│               ├── kids-menu.svg
│               ├── main-courses.svg
│               ├── salads.svg
│               ├── sides.svg
│               └── soups.svg
├── src/
│   ├── app/
│   │   ├── api/telegram/validate/route.js  # Phase 2 stub (returns 501)
│   │   ├── cart/page.jsx                   # Shopping bag page
│   │   ├── checkout/page.jsx               # Demo checkout preview page
│   │   ├── menu/page.jsx                   # Filterable & searchable menu page
│   │   ├── orders/page.jsx                 # Demo empty orders history page
│   │   ├── product/[slug]/page.jsx         # Static-generated product details page
│   │   ├── profile/page.jsx                # Telegram auth-ready profile page
│   │   ├── error.jsx                       # Route error boundary
│   │   ├── globals.css                     # Theme variables, Tailwind v4, safe-area styles
│   │   ├── layout.jsx                      # Root layout, fonts, Telegram script, providers
│   │   ├── loading.jsx                     # Global loading skeleton
│   │   ├── not-found.jsx                   # 404 page
│   │   └── page.jsx                        # Home page
│   ├── components/
│   │   ├── AppShell.jsx                    # Header, desktop nav, mobile bottom nav, sticky cart bar
│   │   ├── BrandMark.jsx                   # Custom SVG emblem + wordmark
│   │   ├── CartClient.jsx                  # Interactive cart UI
│   │   ├── CheckoutClient.jsx              # Demo checkout form & preview modal
│   │   ├── HomeClient.jsx                  # Hero, categories, featured dishes, location banner
│   │   ├── LanguageProvider.jsx            # i18n context (en active, uz/ru ready)
│   │   ├── MenuBrowser.jsx                 # Category pills, search, grouped/filtered grids
│   │   ├── OrdersClient.jsx                # Empty order history view
│   │   ├── ProductCard.jsx                 # Reusable rounded menu card with quick-add
│   │   ├── ProductDetailClient.jsx         # Quantity, special instructions, add to cart
│   │   ├── ProductImage.jsx                # Optimized image wrapper with safe SVG fallback
│   │   ├── ProfileClient.jsx               # Telegram detection, theme, locale, address
│   │   ├── TelegramProvider.jsx            # Safe WebApp init, safe-area vars, BackButton, haptics
│   │   ├── ThemeProvider.jsx               # Light/Dark persistence + Telegram colorScheme sync
│   │   ├── ThemeToggle.jsx                 # Accessible theme switch button
│   │   └── ToastProvider.jsx               # Animated feedback toasts
│   ├── data/
│   │   ├── menu.js                         # 8 categories, 55 SKUs, IMAGE_REGISTRY
│   │   └── restaurant.js                   # Restaurant metadata & unconfigured Phase 2 fields
│   ├── hooks/
│   │   └── useHasHydrated.js               # Hydration guard for persisted Zustand state
│   ├── i18n/
│   │   └── messages.js                     # English messages + uz/ru placeholders
│   ├── lib/
│   │   ├── supabase/schema.js              # Phase 2 Supabase schema blueprint (7 tables)
│   │   ├── format.js                       # Integer-cent USD formatting & cart math
│   │   ├── menuService.js                  # Local repository layer (swap for Supabase later)
│   │   ├── orderService.js                 # Demo order summary builder stub
│   │   ├── telegram.js                     # Safe client-side Telegram WebApp helpers
│   │   └── telegramAuth.js                 # HMAC-SHA256 initData validator for Phase 2
│   └── stores/
│       └── cartStore.js                    # Zustand cart store persisted in localStorage
├── eslint.config.mjs
├── jsconfig.json
├── next.config.mjs
├── package.json
└── postcss.config.mjs
```

---

## Completed Phase 1 Features

- **Full Menu Catalog (55 items, 8 categories):** Appetizers (9), Soups (5), Kids Menu (5), Main Courses (11), From the Grill (5), Salads (9), Sides (5), Desserts (6).
- **Separate SKUs for Duplicate Names:**
  - `French Fries` in **Kids Menu** → `id: "kids-french-fries"`, `$5.10` (`510` cents)
  - `French Fries` in **Sides** → `id: "side-french-fries"`, `$5.99` (`599` cents)
- **Strict Price Verification Guard:**
  - `Greek Salad` and `Eclair` are marked `PRICE_PENDING` (`priceCents: null`, `priceVerified: false`, `isAvailable: false`) and are strictly blocked from cart additions and checkout.
- **No Fabricated Data:** No invented prices, taxes, delivery fees, operating hours, phone numbers, ingredient lists, or allergen claims.
- **Image Provenance Tracking:** Every AI-generated preview photograph is separated and logged in `IMAGE_REGISTRY` (`src/data/menu.js`) with `imageSource: "ai-generated"`, while missing items use local SVGs tagged `imageSource: "placeholder"`. Replace any file and switch `imageSource` to `"restaurant"` when official photography is ready.
- **Safe Telegram Mini App Support:** Client-side detection, `ready()` / `expand()`, viewport height & safe-area inset CSS variables, native `BackButton` routing on subpages, theme color synchronization, and haptic feedback — gracefully degrading in standard browsers.
- **Mobile Navigation & Sticky Cart Bar:** Fixed bottom nav (`Home`, `Menu`, `Cart`, `Orders`, `Profile`) with dynamic badge count and sticky floating subtotal bar on Home/Menu when the bag contains items.
- **Demo Checkout Safety:** Prominent demo warning banner, pickup/delivery form validation, and a modal explicitly confirming **No Real Order Was Submitted**.

---

## Menu Verification Note

A printed menu photograph was referenced in the project brief but was **not attached** to the workspace request. Before launching Phase 2, cross-check all 55 prices, spellings, and dish descriptions—especially `Greek Salad` and `Eclair`—against the restaurant's physical or digital menu photograph.

---

## Steps Required for Phase 2

1. **Supabase Setup:** Create tables documented in `src/lib/supabase/schema.js`:
   - `categories`
   - `products`
   - `customers`
   - `orders`
   - `order_items`
   - `admin_users`
   - `restaurant_settings`
2. **Swap Data Access Layer:** Replace local arrays in `src/lib/menuService.js` and stubs in `src/lib/orderService.js` with Supabase queries and server-side mutations.
3. **Confirm Unverified Data:** Add confirmed prices for `Greek Salad` and `Eclair`, verified descriptions/allergens, restaurant operating hours, phone number, tax rate, and delivery fees in `restaurant_settings`.
4. **Replace Preview Images:** Swap files in `public/images/hero/` and `public/images/menu/` with official restaurant photography and update `imageSource` to `"restaurant"`.
5. **Enable Telegram Auth:** Configure `TELEGRAM_BOT_TOKEN` in server environment variables and wire `/api/telegram/validate/route.js` using `validateTelegramInitData()` from `src/lib/telegramAuth.js`.
6. **Payments & Notifications:** Integrate real payment processing (e.g., Stripe or Telegram Payments) and order confirmation/status notifications.
7. **Complete Localization:** Fill in full `uz` (Uzbek) and `ru` (Russian) message trees in `src/i18n/messages.js` and store localized product fields in Supabase.
8. **Admin Panel:** Build authenticated order management and menu editor routes backed by `admin_users`.


---

## Manual Bank Transfer & Mandatory Receipt Verification (Two-Bot System)

Tashkent Grill House uses **manual bank transfer + mandatory payment receipt verification** instead of Stripe or automatic payment gateways.

### Two Separate Telegram Bots
- **Bot 1 — Customer Bot** (`TELEGRAM_CUSTOMER_BOT_TOKEN`, `TELEGRAM_CUSTOMER_WEBHOOK_SECRET`): Telegram Mini App, restaurant menu, customer orders, live order tracking, and payment status notifications.
- **Bot 2 — Private Payment Admin Bot** (`TELEGRAM_PAYMENT_BOT_TOKEN`, `TELEGRAM_PAYMENT_ADMIN_CHAT_ID`, `TELEGRAM_PAYMENT_ADMIN_USER_IDS`, `TELEGRAM_PAYMENT_WEBHOOK_SECRET`): Receives uploaded receipt photos privately, displays Order ID / Submission ID / Customer / Items / Expected Amount / Status, and exposes **Approve Payment**, **Reject Payment**, and **Request Recheck** inline buttons.

### Payment Status Lifecycle
`AWAITING_PAYMENT` → `PENDING_REVIEW` → `APPROVED` | `REJECTED` | `RECHECK_REQUIRED` | `CANCELLED`

- Unpaid orders are **never** sent to the kitchen (`kitchenSent: false` guard).
- Approvals require explicit confirmation that funds arrived in the restaurant bank account and dispatch to the kitchen **exactly once**.
- Rejected / Recheck orders remain open so customers can resubmit a receipt or additional evidence without creating a duplicate order.
- Duplicate receipt SHA-256 hashes are automatically flagged for admin review.

### Routes
- `/payment/[orderId]` — Customer manual transfer & mandatory receipt upload page (`JPG/JPEG/PNG/WEBP`, max `8MB`, mobile camera + gallery, preview, replace, server magic-byte check, copy details, Contact Support).
- `/admin/payments` — Demo Payment Management panel (tabs, search by Order ID, zoomable receipt viewer, approve/reject/recheck, payment destination settings editor, audit activity history).
- `POST /api/payments/receipt` — Server-side binary signature (`magic bytes`) & SHA-256 validation endpoint.
- `POST /api/telegram/payment-webhook` — Private Payment Admin Bot webhook (secret + admin ID authorized; returns `501` until Supabase is connected).
- `POST /api/telegram/customer-webhook` — Customer Bot webhook (secret verified; returns `501` until Phase 5).

### Supabase Tables & Storage (Phase 5 Blueprint — `src/lib/supabase/schema.js`)
- Tables: `payments`, `payment_receipts`, `payment_attempts`, `payment_settings`, `payment_audit_logs`
- Private Storage bucket: **`payment-receipts`** (strictly `public: false`; never expose public URLs)
- Realtime: subscribe to `payments` row updates with automatic reconnection and fallback polling.

### Environment Variables (see `.env.example`)
- `TELEGRAM_CUSTOMER_BOT_TOKEN`
- `TELEGRAM_PAYMENT_BOT_TOKEN`
- `TELEGRAM_PAYMENT_ADMIN_CHAT_ID`
- `TELEGRAM_PAYMENT_ADMIN_USER_IDS`
- `TELEGRAM_CUSTOMER_WEBHOOK_SECRET`
- `TELEGRAM_PAYMENT_WEBHOOK_SECRET`
- `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY`
