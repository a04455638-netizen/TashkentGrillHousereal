# Tashkent Grill House — Owner Admin Guide

A simple, everyday manual for managing your restaurant without writing any code.

---

## Dashboard (`/admin`)
- Shows live numbers from your database (`America/Chicago` timezone): today's orders, approved revenue, pending payments, active/completed/cancelled orders, customers, and available dishes.
- **Quick Actions:**
  - **Add New Dish** — open the dish creator immediately.
  - **Manage Menu** — edit prices, photos, or mark dishes sold out.
  - **Review Payments** — jump to receipt verification.
  - **View Orders** — track incoming paid orders.
  - **Pause Ordering** — temporarily stop new orders during peak rush hours.
- **Language Switcher:** Switch the sidebar between **EN / UZ / RU** anytime.
- **Dark / Light Mode:** Toggle from the top-right corner.

---

## Adding or Editing a Dish (`/admin/menu`)
1. Click **Add New Dish**.
2. Tap or drag a photo from your phone or computer. It is automatically resized and converted to fast WebP format inside your `food-images` bucket.
3. Fill in:
   - **Name (English)** — required. Optional Uzbek and Russian names.
   - **Description** — short verified description.
   - **Price (USD)** — leave blank only if the price is still pending.
   - **Category** — select an existing category or click **+ New Category**.
4. Toggle **Available**, **Published**, **Featured**, **Popular**, **Vegetarian**, or **Spicy**.
5. Check the **Live Customer Card Preview** on the right.
6. Click **Publish Dish** (or **Save Changes**). Your website updates automatically — no developer or redeployment needed.

### Helpful Filters
- **Missing Photos:** quickly find dishes still using placeholder images.
- **Missing Prices:** quickly complete items like pending-price dishes (`Greek Salad`, `Éclair`).
- **Sold Out / Hidden:** temporarily turn off items without deleting order history.

---

## Categories (`/admin/categories`)
- Reorder categories using the **↑ / ↓** arrows.
- Edit English, Uzbek, or Russian names.
- Hide/show a category without deleting its dishes.

---

## Verifying Manual Payments (`/admin/payments`)
1. Open **Pending Review**.
2. Tap the receipt image to open **fullscreen zoom** and inspect the amount and details carefully.
3. Watch for red **Duplicate receipt hash** warnings.
4. **Check your actual bank account** first. Never approve based only on a screenshot.
5. Check the confirmation box:
   > *"I confirm that the payment has been received in the restaurant's bank account."*
6. Click:
   - **Approve** — marks order accepted and sends it to the kitchen **once**.
   - **Reject** — pick a clear reason; customer can upload a new receipt without creating a second order.
   - **Recheck** — notifies customer that payment hasn't arrived yet and asks them to check their bank status.

---

## Managing Orders (`/admin/orders`)
- Tabs organize orders from **Awaiting Payment** through **Completed / Cancelled**.
- Only **approved paid orders** can enter kitchen preparation.
- Optional **Sound On** button plays a soft chime for new incoming orders.
- Set **ETA prep time** (`15–90 min`) and click **Ticket** to print a clean kitchen ticket.
- Kitchen staff only see approved paid orders and can advance preparation status only.

---

## Customers (`/admin/customers`)
- Owner and Manager only.
- Click any customer to inspect their order history and total approved spend.

---

## Content & Gallery (`/admin/gallery`)
- Update storefront announcement banners, restaurant description, contact phone, working hours, Instagram/Telegram links, and interior gallery photos.
- Do not replace your official transparent PNG logo with a storefront photo.

---

## Settings (`/admin/settings`)
- Turn restaurant open/closed or pause ordering.
- Configure Pickup / Delivery availability, delivery fee, minimum order, and tax rate (only enter confirmed values).
- **Payment Settings (Owner Only):** enter your approved Zelle/bank receiving details and customer instructions.

---

## System Health (`/admin/system`)
- **Green:** Operational and actively verified.
- **Yellow:** Warning or configured but not yet live-tested (e.g., Telegram bots awaiting Phase 7).
- **Red:** Critical error requiring attention.
- **Gray:** Not configured.
