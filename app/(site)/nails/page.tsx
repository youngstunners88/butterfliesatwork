import type { Metadata } from "next";
import { headers } from "next/headers";
import { SafeImage as Image } from "@/components/SafeImage";
import { ServiceList, StickyCta } from "@/components/commerce";
import { BeadDivider } from "@/components/brand/BeadDivider";
import { ButtonLink, Container, Eyebrow } from "@/components/ui";
import { getGallery, getNailServices, getSettings } from "@/lib/content";
import { MapPin } from "lucide-react";
import { formatOpeningHours } from "@/lib/hours";
import { serializeJsonLd, siteUrl } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Nail Services in Johannesburg",
  description: "Gel overlays, acrylic sets, nail art and pedicures in Johannesburg & surrounds. See prices and request a booking.",
};

export default async function NailsPage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const services = (await getNailServices());
  const settings = (await getSettings());
  const work = (await getGallery()).filter((g) => g.category === "nails").slice(0, 6);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: services.map((s, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Service",
        name: s.name,
        description: s.summary,
        serviceType: "Nail care",
        provider: { "@id": `${siteUrl}/#business` },
        areaServed: { "@type": "City", name: "Johannesburg" },
        // Price only once the owner has confirmed it
        ...(s.priceConfirmed ? { offers: { "@type": "Offer", priceCurrency: "ZAR", price: s.price } } : {}),
      },
    })),
  };
  return (
    <>
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      {/* Area rule FIRST (brief §6) */}
      <div className="border-b border-sage/20 bg-sage-soft">
        <Container className="flex items-start gap-3 py-3.5 text-sage-ink">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p><strong className="font-semibold">Johannesburg &amp; surrounds only.</strong> {settings.nailAreaDetail}</p>
        </Container>
      </div>
      <Container className="pt-10 pb-6 sm:pt-16">
        <Eyebrow>Creative Studio</Eyebrow>
        <h1 className="mt-2 max-w-3xl text-4xl font-semibold text-balance sm:text-5xl">Nails, done with care</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">Clean, long-lasting sets and detailed nail art. Pick a service, choose a date and time, and we&apos;ll confirm your booking on WhatsApp.</p>
        <p className="mt-3 text-[15px] text-muted">Hours: {formatOpeningHours(settings.openingHours)}</p>
        <ButtonLink href="/nails/book" className="mt-7">Book an appointment</ButtonLink>
      </Container>

      <section aria-labelledby="menu-heading" className="mt-10">
        <Container>
          <h2 id="menu-heading" className="text-3xl font-semibold">Services</h2>
          {services.some((s) => !s.priceConfirmed) && (
            <p className="mt-2 text-muted">Prices are confirmed with you on WhatsApp before your appointment.</p>
          )}
          <ServiceList services={services} className="mt-6 max-w-3xl" />
        </Container>
      </section>

      {work.length > 0 && (
        <>
          <BeadDivider className="my-16" />
          <section aria-labelledby="sets-heading">
            <Container>
              <h2 id="sets-heading" className="text-3xl font-semibold tracking-tight">Recent sets</h2>
              <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
                {work.map((g) => (
                  <li key={g.id}>
                    <figure>
                      <div className="relative aspect-square overflow-hidden rounded-2xl bg-surface">
                        <Image src={g.image} alt={g.alt} fill sizes="(min-width: 1024px) 30vw, 45vw" className="polish object-cover" />
                      </div>
                      <figcaption className="mt-2 text-sm text-muted">{g.caption}</figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
            </Container>
          </section>
        </>
      )}
      <StickyCta href="/nails/book" label="Book an appointment" />
    </>
  );
}
