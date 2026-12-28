import { CartClient } from "@/components/CartClient";

export const metadata = {
  title: "Cart — Tashkent Grill House",
  description: "Review your selected dishes and subtotal.",
  robots: { index: false, follow: false },
};

export default function CartPage() {
  return <CartClient />;
}
