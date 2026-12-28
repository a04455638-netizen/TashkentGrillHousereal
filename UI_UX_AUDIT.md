# Tashkent Grill House — Phase 8 Complete UI/UX Audit

**Date:** December 28, 2026  
**Scope:** Customer website, mobile/Telegram WebView, food photography audit, EN/UZ/RU localization, light/dark modes, and Admin Panel.  
**Viewports Tested:** `320×640`, `375×812`, `390×844`, `430×932`, `768×1024`, `1024×768`, `1440×900`, `1920×1080`.  
**Data Policy:** Zero business data modified, zero original photos replaced, zero deployment executed.

---

## 1. Visual & UX Fixes Completed Directly

| Area | Issue Found | Fix Applied |
|---|---|---|
| **Header Clipping (`320px` & `768px`)** | Cart button clipped past `clientWidth` (`+17.2px` at `320px`, `+8.5px` at `768px`) | Tightened responsive logo width (`w-[138px] min-[360px]:w-[164px] sm:w-[228px]` in [BrandMark.jsx](file:///c:/Users/windows/Desktop/adamni%20sayti/src/components/BrandMark.jsx)), compact header gap/padding, and hid text `"Cart"` label below `lg:` in [AppShell.jsx](file:///c:/Users/windows/Desktop/adamni%20sayti/src/components/AppShell.jsx). |
| **Floating Sticky Cart Bar** | Hardcoded `bottom-[78px]` ignored iPhone safe-area; bar sat centered over hero/category headings on desktop | Updated to `bottom-[calc(74px+env(safe-area-inset-bottom,0px))]` on mobile and docked cleanly bottom-right (`md:left-auto md:right-6 md:max-w-xs`) on desktop with compact blur pill styling. |
| **Uzbek & Russian Localization** | `LanguageProvider` blocked non-English selection (`if (nextLocale === "en")`), didn't persist, and `messages.js` lacked UZ/RU copy | Completed full **EN / UZ / RU** translations in [messages.js](file:///c:/Users/windows/Desktop/adamni%20sayti/src/i18n/messages.js), enabled switching & `localStorage` persistence in [LanguageProvider.jsx](file:///c:/Users/windows/Desktop/adamni%20sayti/src/components/LanguageProvider.jsx), added interactive selector buttons in [ProfileClient.jsx](file:///c:/Users/windows/Desktop/adamni%20sayti/src/components/ProfileClient.jsx) and quick `EN/UZ/RU` toggle in footer. |
| **Outdated Dev / Phase Labels** | Visible `"Phase 1 Demo"` header badge, `"configured in Phase 2"` footer text, `"AI Preview Photography"` hero pill, `"Supabase ready: orders · order_items"` + raw backticks in Orders, `"Auth Endpoint Stub"` / `"Phase 2"` / `"Phase 5"` copy in Profile, internal `admin_users` table name on `/admin/login` | Removed all internal development/phase text across `AppShell.jsx`, `HomeClient.jsx`, `OrdersClient.jsx`, `ProfileClient.jsx`, `CartClient.jsx`, and `AdminLoginClient.jsx`. |
| **`/menu` Narrow Mobile (`320px`)** | Search placeholder truncated mid-word; `"PRICE PENDING"` badge wrapped onto 2 lines covering thumbnail | Shortened localized placeholder (`Search dishes...`), made pending badge compact single-line `Pending` on `<360px`, and scaled card title cleanly (`text-[15px] min-[360px]:text-[17px] sm:text-[20px]`) in [ProductCard.jsx](file:///c:/Users/windows/Desktop/adamni%20sayti/src/components/ProductCard.jsx). |
| **Gallery `Branding` Card & Scroll Reveal** | `Branding` tab rendered frameless logo with no caption; scroll reveal briefly stalled grey/faint | Added proper bordered card container + caption matching the 4 interior cards, and tightened reveal threshold/duration (`amount: 0.05`, `duration: 0.22`) in [RestaurantGallery.jsx](file:///c:/Users/windows/Desktop/adamni%20sayti/src/components/RestaurantGallery.jsx). |
| **Cart Touch Targets** | Quantity `+/-` buttons were `28px` (`h-7 w-7`) | Upgraded to `h-8 w-8 sm:h-9 sm:w-9` in [CartClient.jsx](file:///c:/Users/windows/Desktop/adamni%20sayti/src/components/CartClient.jsx). |
| **Admin Login Dark Mode** | No dark mode toggle on `/admin/login` | Added [ThemeToggle](file:///c:/Users/windows/Desktop/adamni%20sayti/src/components/ThemeToggle.jsx) in top-right corner of [AdminLoginClient.jsx](file:///c:/Users/windows/Desktop/adamni%20sayti/src/components/admin/AdminLoginClient.jsx). |

---

## 2. Complete Food Photography Audit (Live Supabase — 55 Dishes)
- **Total Products:** `55`
- **Original Restaurant Photographs:** `10` (preserved untouched)
- **AI-Generated Photographs:** `10` (tracked separately via `image_source = 'ai-generated'`)
- **Placeholder SVG Images (Missing Real Photos):** `35`
- **Broken Local Image Paths:** `0`
- **Duplicate Non-Placeholder Images:** `0`
- **Pending / Unconfirmed Prices:** `2` (`Greek Salad`, `Éclair`)

### AI-Generated Dishes (Replace with real restaurant photos when available)
- Appetizers: `Assorted Pickles`, `Dolma`, `Tashkent-Style Suzma`
- Soups: `Beef Borscht`, `Lamb Shurpa`
- Main Courses: `Tashkent Plov`
- From the Grill: `Rack of Lamb with Vegetables`
- Salads: `Achichuk Salad`
- Sides: `Grilled Vegetables`
- Desserts: `Medovik Honey Cake`

### Missing Photos (`35` Placeholder Dishes)
- **Appetizers (4):** Adjarian Khachapuri, Eggplant Rolls, Imeretian Khachapuri, Kazy (4 pcs)
- **Soups (3):** Creamy Lentil Soup, Dumpling Soup, Mastava Bochka
- **Kids' Menu (4):** Chuchvara Dumpling Soup, French Fries, Ice Cream, Noodles with Chicken
- **Main Courses (5):** Beef Khinkali (3 pcs), Beef Stroganoff, Beshbarmak, Fried Lagman, Veal Qurutob
- **From the Grill (4):** Grilled Chicken Thigh, Grilled Salmon, Ribeye Steak with Vegetables, Tashkent Mixed Grill Platter
- **Salads (6):** Burrata Salad, Caesar Salad with Chicken or Salmon, Chiroqchi Salad, Greek Salad, Lazzat Salad (Vegetarian), Warm Veal Salad
- **Sides (4):** Asparagus, French Fries, Mashed Potatoes, Steamed Rice
- **Desserts (5):** Cheesecake, Éclair, Raffaello Cake, Raspberry Choux Pastry, Snickers Cake

*(Use `/admin/menu` → **Missing Photos** filter to upload real restaurant photographs directly from a phone or computer — auto-optimized to 4:3 WebP.)*

---

## 3. Verification & Remaining Items
- **Console Errors:** `0` across all audited routes and viewports.
- **Broken Images:** `0` (`naturalWidth > 0` on all tested pages).
- **Motion:** Global `<MotionConfig reducedMotion="user">` active across app.
- **Remaining Owner Content Tasks:**
  1. Upload real restaurant photos for the 35 placeholder dishes (and optionally replace the 10 AI previews).
  2. Confirm prices for `Greek Salad` and `Éclair` in `/admin/menu` → **Missing Prices**.
  3. Confirm official phone number, operating hours, delivery fee, and tax rate in `/admin/settings` and `/admin/gallery`.
