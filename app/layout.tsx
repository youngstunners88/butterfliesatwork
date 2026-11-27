import type { Metadata, Viewport } from "next";
import { Outfit, Playfair_Display } from "next/font/google";
import { RevealObserver } from "@/components/brand/RevealObserver";
import { HostBadgeOffset } from "@/components/layout/HostBadgeOffset";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { WhatsAppFab } from "@/components/layout/WhatsAppFab";
import { getHome, getProducts, getSettings } from "@/lib/content";
import { openingHoursSpec } from "@/lib/hours";
import { noIndex, siteUrl } from "@/lib/utils";
import "./globals.css";

// One typeface across the whole site (brief §7). Hierarchy comes from weight + size.
const brand = Outfit({ subsets: ["latin"], variable: "--font-brand", display: "swap" });
/** Display serif for h1/h2 only: echoes the high-contrast serif of the owner's wordmark. Body stays Outfit. */
const display = Playfair_Display({ subsets: ["latin"], variable: "--font-display-brand", display: "swap" });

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
  const home = getHome();
  const prices = getProducts().filter((p) => p.available).map((p) => p.price);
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
          dangerouslySetInnerHTML={{
            __html:
              "document.documentElement.classList.add('js');for(var n=document.head.firstChild;n;){var x=n.nextSibling;if(n.nodeType===8||(n.nodeType===3&&!n.nodeValue.trim()))n.remove();n=x}",
          }}
        />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </head>
      <body className="min-h-dvh">
        <SiteHeader businessName={settings.businessName} />
        <main id="main">{children}</main>
        <SiteFooter settings={settings} />
        <WhatsAppFab contact={{ whatsapp: settings.whatsapp, whatsappLink: settings.whatsappLink }} />
        <RevealObserver />
        <HostBadgeOffset />
      </body>
    </html>
  );
}
