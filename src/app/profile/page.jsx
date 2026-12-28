import { ProfileClient } from "@/components/ProfileClient";

export const metadata = {
  title: "Profile — Tashkent Grill House",
  description: "Manage language, appearance, and Telegram Mini App preferences.",
  robots: { index: false, follow: false },
};

export default function ProfilePage() {
  return <ProfileClient />;
}
