import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import localFont from "next/font/local";
import { CartProvider } from "@/components/shop/CartProvider";
import { OutboxProvider } from "@/components/OutboxProvider";
import { PWA } from "@/components/PWA";
import { getHome, getProducts, getSettings } from "@/lib/content";
import { openingHoursSpec } from "@/lib/hours";
import { noIndex, serializeJsonLd, siteUrl } from "@/lib/utils";
import "./globals.css";

// Self-hosted, so a Google Fonts outage can never fail our build or slow a first paint.
// One typeface across the whole site (brief §7). Hierarchy comes from weight + size.
const brand = localFont({
  src: [
    { path: "./fonts/outfit-latin.woff2", weight: "100 900", style: "normal" },
    { path: "./fonts/outfit-latin-ext.woff2", weight: "100 900", style: "normal" },
  ],
  variable: "--font-brand",
  display: "swap",
});
/** Display serif for h1/h2 only: echoes the high-contrast serif of the owner's wordmark. Body stays Outfit. */
const display = localFont({
  src: [
    { path: "./fonts/playfair-latin.woff2", weight: "400 900", style: "normal" },
    { path: "./fonts/playfair-latin-ext.woff2", weight: "400 900", style: "normal" },
  ],
  variable: "--font-display-brand",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const s = (await getSettings());
  return {
    metadataBase: new URL(siteUrl),
    title: { default: `${s.businessName}: Handmade beadwork, custom pieces & nails`, template: `%s · ${s.businessName}` },
    description: `${s.tagline} Beaded crafts and custom pieces shipped across South Africa. Nail services in Johannesburg & surrounds.`,
    openGraph: { type: "website", locale: "en_ZA", siteName: s.businessName },
    twitter: { card: "summary_large_image" },
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    ...(noIndex ? { robots: { index: false, follow: false } } : {}),
  };
}

export const viewport: Viewport = { themeColor: "#fffbf7", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const settings = (await getSettings());
  const home = (await getHome());
  const prices = (await getProducts()).filter((p) => p.available).map((p) => p.price);
  const sameAs = [settings.instagram, settings.facebook, settings.tiktok].filter(Boolean);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "NailSalon"],
    "@id": `${siteUrl}/#business`,
    name: settings.businessName,
    logo: `${siteUrl}/images/brand/butterfly-mark.png`,
    image: `${siteUrl}${home.heroImage}`,
    ...(prices.length ? { priceRange: `R${Math.min(...prices)}–R${Math.max(...prices)}` } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    description: settings.tagline,
    url: siteUrl,
    email: settings.email,
    ...(settings.whatsapp ? { telephone: `+${settings.whatsapp}` } : {}),
    areaServed: [
      { "@type": "City", name: "Johannesburg" },
      { "@type": "Country", name: "South Africa" },
    ],
    // Street address only once the owner confirms it is a business address (settings.address).
    address: {
      "@type": "PostalAddress",
      ...(settings.address ? { streetAddress: settings.address } : {}),
      addressLocality: "Johannesburg",
      addressCountry: "ZA",
    },
    openingHoursSpecification: openingHoursSpec(settings.openingHours),
  };
  return (
    <html lang="en-ZA" className={`${brand.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        {/* 1) Enables scroll-reveal hidden states only when JS runs; no-JS visitors see everything.
            2) Netlify's edge injects an HTML comment (plus line breaks) into <head> on *.netlify.app; React then
               sees text it didn't render and throws hydration error #418. Strip comment/whitespace nodes first. */}
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html:
              "document.documentElement.classList.add('js');for(var n=document.head.firstChild;n;){var x=n.nextSibling;if(n.nodeType===8||(n.nodeType===3&&!n.nodeValue.trim()))n.remove();n=x}",
          }}
        />
        <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      </head>
      <body className="min-h-dvh">
        <CartProvider>{children}</CartProvider>
        <OutboxProvider />
        <PWA />
      </body>
    </html>
  );
}
