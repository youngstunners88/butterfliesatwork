import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import { RevealObserver } from "@/components/brand/RevealObserver";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { WhatsAppFab } from "@/components/layout/WhatsAppFab";
import { getSettings } from "@/lib/content";
import { noIndex, siteUrl } from "@/lib/utils";
import "./globals.css";

// One typeface across the whole site (brief §7). Hierarchy comes from weight + size.
const brand = Outfit({ subsets: ["latin"], variable: "--font-brand", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const s = getSettings();
  return {
    metadataBase: new URL(siteUrl),
    title: { default: `${s.businessName}: Handmade beadwork, custom pieces & nails`, template: `%s · ${s.businessName}` },
    description: `${s.tagline} Beaded crafts and custom pieces shipped across South Africa. Nail services in Johannesburg & surrounds.`,
    openGraph: { type: "website", locale: "en_ZA", siteName: s.businessName },
    ...(noIndex ? { robots: { index: false, follow: false } } : {}),
  };
}

export const viewport: Viewport = { themeColor: "#fffbf7", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const settings = getSettings();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "NailSalon"],
    name: settings.businessName,
    description: settings.tagline,
    url: siteUrl,
    email: settings.email,
    telephone: `+${settings.whatsapp}`,
    areaServed: [
      { "@type": "City", name: "Johannesburg" },
      { "@type": "Country", name: "South Africa" },
    ],
    address: { "@type": "PostalAddress", addressLocality: "Johannesburg", addressCountry: "ZA" },
    priceRange: "R",
  };
  return (
    <html lang="en-ZA" className={brand.variable} suppressHydrationWarning>
      <head>
        {/* Enables scroll-reveal hidden states only when JS runs; no-JS visitors see everything. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </head>
      <body className="min-h-dvh">
        <SiteHeader businessName={settings.businessName} />
        <main id="main">{children}</main>
        <SiteFooter settings={settings} />
        <WhatsAppFab number={settings.whatsapp} />
        <RevealObserver />
      </body>
    </html>
  );
}
