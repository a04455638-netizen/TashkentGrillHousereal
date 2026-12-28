import { CheckoutClient } from "@/components/CheckoutClient";

export const metadata = {
  title: "Checkout — Tashkent Grill House",
  description: "Select pickup or delivery and review your order summary.",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return <CheckoutClient />;
}
