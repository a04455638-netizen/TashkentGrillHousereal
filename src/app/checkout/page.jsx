import { CheckoutClient } from "@/components/CheckoutClient";

export const metadata = {
  title: "Pickup Checkout — Tashkent Grill House",
  description: "Review your pickup order summary and continue to payment.",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return <CheckoutClient />;
}
