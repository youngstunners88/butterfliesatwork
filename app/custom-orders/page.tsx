import type { Metadata } from "next";
import Image from "next/image";
import { Clock } from "lucide-react";
import { Price, ServiceAreaBadge, StickyCta } from "@/components/commerce";
import { BeadDivider } from "@/components/brand/BeadDivider";
import { ButtonLink, Container, PageIntro } from "@/components/ui";
import { getProducts, getSettings } from "@/lib/content";

export const metadata: Metadata = {
  title: "Custom & Bedazzled Orders",
  description: "Personalised and bedazzled pieces made to your colours and occasion. Shipped across South Africa.",
};

const STEPS = [
  { title: "Tell us your idea", text: "Send a custom request: what it is, your colours, names and when you need it." },
  { title: "We confirm the details", text: "We'll reply on WhatsApp with a price, timeline and courier quote. No payment is taken on this site." },
  { title: "We make it by hand", text: "Once you approve, we make your piece, check it carefully and send it to you." },
];

export default function CustomOrdersPage() {
  const items = getProducts("custom");
  const settings = getSettings();
  return (
    <>
      <PageIntro eyebrow="Creative Studio" title="Custom & bedazzled pieces">
        <p>Personalised, embellished and made just for you: tell us the piece, the colours and the occasion, and we&apos;ll make it by hand.</p>
      </PageIntro>
      <Container>
        <ServiceAreaBadge kind="courier" text={settings.courierDetail} className="max-w-2xl" />
        <ButtonLink href="/order?type=custom" className="mt-6">Request a custom piece</ButtonLink>
      </Container>

      <section aria-labelledby="how-heading" className="mt-16">
        <Container>
          <h2 id="how-heading" className="text-3xl font-semibold tracking-tight">How it works</h2>
          <ol className="mt-8 grid gap-5 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="reveal rounded-[var(--radius-card)] border border-line bg-white p-6" style={{ ["--i" as string]: i }}>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gold/20 font-semibold text-gold-text" aria-hidden="true">{i + 1}</span>
                <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* Examples only render when the owner adds custom pieces (category "custom"); never an empty heading. */}
      {items.length > 0 && (
      <>
      <BeadDivider className="my-16" />

      <section aria-labelledby="examples-heading">
        <Container>
          <h2 id="examples-heading" className="text-3xl font-semibold tracking-tight">Ideas to start from</h2>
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
