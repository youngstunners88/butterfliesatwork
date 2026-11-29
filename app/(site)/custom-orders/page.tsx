import type { Metadata } from "next";
import Image from "next/image";
import { Clock } from "lucide-react";
import { Price, ServiceAreaBadge, StickyCta } from "@/components/commerce";
import { BeadDivider } from "@/components/brand/BeadDivider";
import { ButtonLink, Container, Eyebrow } from "@/components/ui";
import { getCustomOrders, getGallery, getProducts, getSettings } from "@/lib/content";

export const metadata: Metadata = {
  title: "Custom & Bedazzled Orders",
  description: "Personalised and bedazzled pieces made to your colours and occasion. Shipped across South Africa.",
};


export default async function CustomOrdersPage() {
  const items = (await getProducts("custom"));
  const page = (await getCustomOrders());
  const settings = (await getSettings());
  // Real custom work from the gallery (already filtered to consentOnFile)
  const examples = (await getGallery()).filter((g) => g.category === "custom");
  const lead = examples[0];
  return (
    <>
      <Container className="grid items-center gap-10 pt-10 pb-6 sm:pt-16 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div>
          <Eyebrow>Creative Studio</Eyebrow>
          <h1 className="mt-2 text-4xl font-semibold text-balance sm:text-5xl">Custom &amp; bedazzled pieces</h1>
          <p className="mt-4 max-w-xl text-lg text-muted text-pretty">{page.intro}</p>
          <ButtonLink href="/order?type=custom" className="mt-7">Request a custom piece</ButtonLink>
          <ServiceAreaBadge kind="courier" text={settings.courierDetail} className="mt-6 max-w-xl" />
        </div>
        {lead && (
          <figure>
            <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] bg-surface shadow-[var(--shadow-lift)]">
              <Image src={lead.image} alt={lead.alt} fill priority fetchPriority="high" quality={60} sizes="(min-width: 1024px) 42vw, 92vw" className="object-cover" />
            </div>
            <figcaption className="mt-3 px-1 text-[15px] text-muted">{lead.caption}</figcaption>
          </figure>
        )}
      </Container>

      <section aria-labelledby="how-heading" className="mt-14 bg-surface py-14">
        <Container>
          <h2 id="how-heading" className="text-3xl font-semibold">How it works</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {page.steps.map((s, i) => (
              <li key={s.title} className="reveal flex gap-4">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white font-semibold text-gold-text shadow-[var(--shadow-soft)]" aria-hidden="true">{i + 1}</span>
                <div>
                  <h3 className="text-lg font-semibold">{s.title}</h3>
                  <p className="mt-1 text-muted">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <ButtonLink href="/order?type=custom" className="mt-10">Request a custom piece</ButtonLink>
        </Container>
      </section>

      {/* Examples only render when the owner adds custom pieces (category "custom"); never an empty heading. */}
      {items.length > 0 && (
      <>
      <BeadDivider className="my-16" />

      <section aria-labelledby="examples-heading">
        <Container>
          <h2 id="examples-heading" className="text-3xl font-semibold">Ideas to start from</h2>
          <div className="mt-8 grid gap-10">
            {items.map((p, i) => (
              <article key={p.slug} id={p.slug} className="reveal grid scroll-mt-24 gap-6 md:grid-cols-[1fr_1.2fr] md:items-center md:gap-12" style={{ ["--i" as string]: i }}>
                <div className="sparkle relative aspect-[4/5] overflow-hidden rounded-[var(--radius-card)] bg-surface md:aspect-[4/3]">
                  <Image src={p.images[0].src} alt={p.images[0].alt} fill sizes="(min-width: 768px) 45vw, 92vw" className="object-cover" />
                </div>
                <div>
                  <h3 className="text-2xl font-semibold">{p.name}</h3>
                  <Price amount={p.price} from={p.priceFrom} className="mt-2 block text-xl" />
                  <p className="mt-4 text-lg">{p.summary}</p>
                  {p.details && <p className="mt-2 text-muted">{p.details}</p>}
                  {p.leadTime && <p className="mt-4 inline-flex items-center gap-2 text-muted"><Clock className="h-4 w-4" aria-hidden="true" /> {p.leadTime}</p>}
                  <div className="mt-6">
                    <ButtonLink href={`/order?type=custom&item=${p.slug}`}>Request this</ButtonLink>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </Container>
      </section>
      </>
      )}
      <StickyCta href="/order?type=custom" label="Request a custom piece" />
    </>
  );
}
