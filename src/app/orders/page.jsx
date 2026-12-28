import { OrdersClient } from "@/components/OrdersClient";

export const metadata = {
  title: "Orders — Tashkent Grill House",
  description: "Track your order and payment verification status.",
  robots: { index: false, follow: false },
};

export default function OrdersPage() {
  return <OrdersClient />;
}
