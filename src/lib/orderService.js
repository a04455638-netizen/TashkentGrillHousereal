/**
 * Phase 1 Order Service (Demo-Only Stub).
 *
 * Never claims or simulates that a real order was submitted to a kitchen
 * or payment processor. In Phase 2, replace with authenticated server
 * action / API route writing to Supabase `orders` and `order_items`.
 */

export async function getCustomerOrders() {
  return [];
}

export function buildDemoOrderSummary({ items, fulfillmentType, contact, deliveryAddress, notes }) {
  const validItems = (items || []).filter(
    (item) => item.priceVerified && typeof item.priceCents === "number"
  );
  const subtotalCents = validItems.reduce(
    (sum, item) => sum + item.priceCents * item.quantity,
    0
  );

  return {
    isDemo: true,
    submitted: false,
    fulfillmentType,
    itemCount: validItems.reduce((sum, item) => sum + item.quantity, 0),
    subtotalCents,
    taxCents: null,
    deliveryFeeCents: null,
    contact,
    deliveryAddress: fulfillmentType === "delivery" ? deliveryAddress : null,
    notes: notes?.trim() || "",
    items: validItems,
    generatedAt: new Date().toISOString(),
  };
}
