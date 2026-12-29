export const RESTAURANT_INFO = {
  name: "Tashkent Grill House",
  shortName: "Tashkent",
  tagline: "Uzbek Heritage & Charcoal Grill",
  logo: "/images/brand/tashkent-logo.png",
  logoWidth: 1909,
  logoHeight: 431,
  address: {
    street: "1995 Springbrook Square Dr, #107",
    city: "Naperville",
    state: "IL",
    postalCode: "60564",
    country: "USA",
    formatted: "1995 Springbrook Square Dr, #107, Naperville, IL 60564, USA",
  },
  // Verified from printed restaurant menu photograph
  halalNotice:
    "100% Halal. All certifications are available at the restaurant upon request.",
  grillNotice: "Cooked in a josper grill over natural wood charcoal.",
  allergenNotice:
    "Dishes may contain allergens. Please inform your server of any food allergies or dietary restrictions.",
  serviceChargeNotice:
    "A 10% service charge applies to parties of up to 4 guests. An 18% gratuity is automatically added to the final bill for parties of 5 or more.",
  currency: "USD",
  defaultLocale: "en",
  supportedLocales: ["en", "uz", "ru"],
  // Unconfirmed fields intentionally left null (do not invent)
  hours: null,
  phone: null,
  email: null,
  taxRate: null,
  minimumOrderCents: null,
  tipsEnabled: false,
  /**
   * Pickup-only ordering configuration.
   * Unconfirmed payment methods remain disabled until approved by the restaurant.
   */
  ordering: {
    demoMode: true,
    fulfillment: {
      pickup: {
        id: "pickup",
        enabled: true,
        label: "Pickup",
        description: "Pick up at 1995 Springbrook Square Dr, #107, Naperville, IL.",
      },
    },
    payments: [
      {
        id: "pay_at_pickup",
        label: "Pay at Pickup",
        description: "Payment confirmation pending — unavailable yet.",
        availableFor: ["pickup"],
        enabled: false,
        confirmed: false,
        statusLabel: "Pending confirmation",
      },
      {
        id: "online_payment",
        label: "Online Payment",
        description: "Not connected yet — will enable when approved.",
        availableFor: ["pickup"],
        enabled: false,
        confirmed: false,
        statusLabel: "Coming soon",
      },
    ],
  },
};

export const ORDER_STATUSES = [
  {
    id: "pending",
    label: "Payment Pending",
    description: "Order created and awaiting payment verification.",
  },
  {
    id: "accepted",
    label: "Payment Approved",
    description: "Payment confirmed and order sent to our kitchen.",
  },
  {
    id: "preparing",
    label: "Preparing",
    description: "Dishes are being cooked fresh by our kitchen.",
  },
  {
    id: "ready",
    label: "Ready for Pickup",
    description: "Packed and ready for pickup at 1995 Springbrook Square Dr, #107.",
  },
  {
    id: "completed",
    label: "Completed",
    description: "Order picked up and completed.",
  },
  {
    id: "cancelled",
    label: "Cancelled",
    description: "Order was cancelled.",
  },
];
