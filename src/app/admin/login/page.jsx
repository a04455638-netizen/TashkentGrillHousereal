import { Suspense } from "react";
import { AdminLoginClient } from "@/components/admin/AdminLoginClient";

export const metadata = {
  title: "Admin Sign In — Tashkent Grill House",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#F8F3EA] dark:bg-[#171717]" />}>
      <AdminLoginClient />
    </Suspense>
  );
}
