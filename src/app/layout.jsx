import Script from "next/script";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LanguageProvider } from "@/components/LanguageProvider";
import { TelegramProvider } from "@/components/TelegramProvider";
import { ToastProvider } from "@/components/ToastProvider";
import { MotionProvider } from "@/components/MotionProvider";
import { AppShell } from "@/components/AppShell";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin", "cyrillic"],
  weight: ["500", "600", "700"],
  variable: "--font-cormorant",
  display: "swap",
});

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://tashkent-grill-housereal.vercel.app")
).replace(/\/$/, "");

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Tashkent Grill House — Naperville, IL",
    template: "%s",
  },
  description:
    "100% Halal Uzbek cuisine and Josper charcoal-grilled signatures at 1995 Springbrook Square Dr, #107, Naperville, IL 60564, USA. Order online or through our Telegram Mini App.",
  openGraph: {
    title: "Tashkent Grill House — Naperville, IL",
    description:
      "Authentic 100% Halal Uzbek cuisine and Josper charcoal grill at 1995 Springbrook Square Dr, #107, Naperville, IL 60564.",
    type: "website",
    locale: "en_US",
    siteName: "Tashkent Grill House",
    images: [
      {
        url: "/images/hero/hero-feast.webp",
        width: 1200,
        height: 675,
        alt: "Tashkent Grill House — Uzbek cuisine and Josper charcoal grill",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Tashkent Grill House — Naperville, IL",
    description:
      "Authentic 100% Halal Uzbek cuisine and Josper charcoal grill in Naperville, IL.",
    images: ["/images/hero/hero-feast.webp"],
  },
};

// Verified restaurant structured data (no invented phone, ratings, or opening hours)
const restaurantJsonLd = {
  "@context": "https://schema.org",
  "@type": "Restaurant",
  name: "Tashkent Grill House",
  servesCuisine: ["Uzbek", "Central Asian", "Grill"],
  address: {
    "@type": "PostalAddress",
    streetAddress: "1995 Springbrook Square Dr, #107",
    addressLocality: "Naperville",
    addressRegion: "IL",
    postalCode: "60564",
    addressCountry: "US",
  },
  currenciesAccepted: "USD",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8F3EA" },
    { media: "(prefers-color-scheme: dark)", color: "#171717" },
  ],
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('tgh-theme-v1');
    var theme = saved;
    if (theme !== 'light' && theme !== 'dark') {
      var tgScheme = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.colorScheme;
      if (tgScheme === 'light' || tgScheme === 'dark') {
        theme = tgScheme;
      } else {
        theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      }
    }
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    document.documentElement.style.colorScheme = theme;
  } catch (e) {}
})();
`;

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${cormorant.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(restaurantJsonLd) }}
        />
      </head>
      <body className="font-sans antialiased">
        <Script
          src="https://telegram.org/js/telegram-web-app.js"
          strategy="beforeInteractive"
        />
        <MotionProvider>
          <ThemeProvider>
            <LanguageProvider>
              <TelegramProvider>
                <ToastProvider>
                  <AppShell>{children}</AppShell>
                </ToastProvider>
              </TelegramProvider>
            </LanguageProvider>
          </ThemeProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
