/**
 * Pickup-only Order Service summary builder.
 * Never claims a real order was submitted until confirmed by Supabase.
 */

export async function getCustomerOrders() {
  return [];
}

export function buildDemoOrderSummary({ items, contact, notes }) {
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
    fulfillmentType: "pickup",
    itemCount: validItems.reduce((sum, item) => sum + item.quantity, 0),
    subtotalCents,
    taxCents: null,
    contact,
    notes: notes?.trim() || "",
    items: validItems,
    generatedAt: new Date().toISOString(),
  };
}
