import { PaymentClient } from "@/components/PaymentClient";

export const metadata = {
  title: "Manual Payment — Tashkent Grill House",
  description:
    "Upload your bank transfer receipt for manual payment verification.",
};

export default async function PaymentPage({ params }) {
  const { orderId } = await params;
  return <PaymentClient orderId={decodeURIComponent(orderId)} />;
}
