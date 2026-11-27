import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Truck } from "lucide-react";
import { HeroUnfold } from "@/components/brand/HeroUnfold";
import { ProductCard, ServiceAreaBadge } from "@/components/commerce";
import { ButtonLink, Container, Eyebrow } from "@/components/ui";
import { getGallery, getHome, getNailServices, getProducts, getSettings, getTestimonials } from "@/lib/content";
import { formatPrice, servicePriceLabel, whatsappHref } from "@/lib/utils";

export default function HomePage() {
  const home = getHome();
  const settings = getSettings();
  const products = getProducts();
  const featured = home.featuredProducts.map((s) => products.find((p) => p.slug === s)).filter((p) => p !== undefined);
  const services = getNailServices();
  const featuredServices = home.featuredServices.map((s) => services.find((x) => x.slug === s)).filter((s) => s !== undefined);
  const gallery = getGallery().slice(0, 6);
  const testimonials = getTestimonials();
  const prices = products.filter((p) => p.available).map((p) => p.price);
  const fromPrice = prices.length ? Math.min(...prices) : null;

  return (
    <>
      {/* Hero: ONE composition. The owner's butterfly + headline lead; the work photo supports. */}
      <section className="relative overflow-hidden">
        <Container className="grid items-center gap-10 pt-8 pb-12 sm:pt-14 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:pb-20">
          <div>
            <HeroUnfold className="-ml-2 w-28 sm:w-48" />
            <Eyebrow className="mt-4">Handmade in Johannesburg</Eyebrow>
            <h1 className="mt-3 text-[2.6rem] leading-[1.05] font-semibold text-balance sm:text-6xl">{home.heroHeadline}</h1>
            <p className="mt-5 max-w-xl text-lg text-muted text-pretty sm:text-xl">{home.heroSub}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/beaded-crafts">Shop beadwork</ButtonLink>
              <ButtonLink href="/nails" variant="secondary">Book nails</ButtonLink>
            </div>
            {/* Service-area rules: early and obvious (brief §6), right under the CTAs */}
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
              <ServiceAreaBadge kind="jhb" text={settings.nailArea} />
              <ServiceAreaBadge kind="courier" text={`${settings.courierRule}. Courier cost is separate, paid by you`} />
            </div>
          </div>
          <Link href="/custom-orders" className="group block">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] bg-surface shadow-[var(--shadow-lift)]">
              <Image src={home.heroImage} alt={home.heroImageAlt} fill priority fetchPriority="high" quality={60} sizes="(min-width: 1024px) 42vw, 92vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
            </div>
            <p className="mt-3 flex items-center gap-1.5 px-1 text-[15px] text-muted">
              <span><span className="font-semibold text-ink">{home.heroCardTitle}:</span> {home.heroCardText}</span>
              <span className="ml-auto inline-flex items-center gap-1 font-semibold text-rose">Start yours <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" /></span>
            </p>
          </Link>
        </Container>
      </section>

      {/* DENSE: every product, with prices. The price anchor comes from the product data, never typed. */}
      <section aria-labelledby="products-heading" className="border-t border-line py-14 sm:py-20">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <h2 id="products-heading" className="text-3xl font-semibold sm:text-4xl">
                {home.productsHeading}
                {fromPrice !== null && <span className="text-rose"> from {formatPrice(fromPrice)}</span>}
              </h2>
              <p className="mt-3 text-muted">{home.productsIntro}</p>
            </div>
            <Link href="/beaded-crafts" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-rose hover:underline">
              Shop all beadwork <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
            {featured.map((p, i) => <ProductCard key={p.slug} product={p} index={i} compact />)}
          </div>
        </Container>
      </section>

      {/* How ordering works (owner-editable steps) */}
      <section aria-labelledby="how-heading" className="bg-surface py-14 sm:py-16">
        <Container>
          <h2 id="how-heading" className="text-3xl font-semibold sm:text-4xl">{home.howItWorksHeading}</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {home.howItWorks.map((step, i) => (
              <li key={step.title} className="reveal flex gap-4">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white font-semibold text-gold-text shadow-[var(--shadow-soft)]" aria-hidden="true">{i + 1}</span>
                <div>
                  <h3 className="text-lg font-semibold">{step.title}</h3>
                  <p className="mt-1 text-muted">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-8 flex items-start gap-2 text-sm text-sage-ink">
            <Truck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {settings.courierDetail}
          </p>
        </Container>
      </section>

      {/* EDITORIAL: nails. Text-led until there are real nail photos. */}
      <section aria-labelledby="nails-heading" className="py-14 sm:py-20">
        <Container className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
          <div>
            <Eyebrow>Johannesburg &amp; surrounds only</Eyebrow>
            <h2 id="nails-heading" className="mt-2 text-3xl font-semibold sm:text-4xl">{home.nailsHeading}</h2>
            <p className="mt-4 text-lg text-muted">{home.nailsIntro}</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/nails/book">Book nails</ButtonLink>
              <ButtonLink href="/nails" variant="secondary">All nail services</ButtonLink>
            </div>
          </div>
          <ul className="divide-y divide-line self-start rounded-[var(--radius-card)] border border-line bg-white px-5 sm:px-7">
            {featuredServices.map((s) => (
              <li key={s.slug}>
                <Link href={`/nails/book?service=${s.slug}`} className="group flex items-center gap-4 py-5">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold group-hover:text-rose">{s.name}</p>
                    <p className="mt-0.5 text-sm text-muted">{s.summary}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold">{servicePriceLabel(s)}</p>
                    <p className="text-sm text-muted">About {s.durationMins} min</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-rose transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* QUIET: gallery strip */}
      {gallery.length > 0 && (
        <section aria-labelledby="work-heading" className="pb-14 sm:pb-20">
          <Container>
            <div className="flex items-end justify-between gap-4">
              <h2 id="work-heading" className="text-2xl font-semibold sm:text-3xl">Our work</h2>
              <Link href="/our-work" className="inline-flex min-h-11 items-center font-semibold text-rose hover:underline">View gallery</Link>
            </div>
            <ul className="mt-6 grid grid-cols-3 gap-2 sm:gap-4 lg:grid-cols-6">
              {gallery.map((g) => (
                <li key={g.id}>
                  <Link href="/our-work" className="relative block aspect-square overflow-hidden rounded-2xl bg-surface">
                    <Image src={g.image} alt={g.alt} fill sizes="(min-width: 1024px) 16vw, 31vw" className="object-cover transition-transform duration-700 hover:scale-[1.04]" />
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {testimonials.length > 0 && (
        <section aria-labelledby="kind-words" className="pb-14">
          <Container>
            <h2 id="kind-words" className="text-3xl font-semibold">Kind words</h2>
            <ul className="mt-8 grid gap-5 md:grid-cols-3">
              {testimonials.map((t, i) => (
                <li key={i} className="rounded-[var(--radius-card)] bg-white p-6 shadow-[var(--shadow-soft)]">
                  <blockquote className="text-lg">&ldquo;{t.quote}&rdquo;</blockquote>
                  <p className="mt-4 text-sm font-semibold">{t.name}<span className="font-normal text-muted">{t.context ? ` · ${t.context}` : ""}</span></p>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {/* Closing CTA */}
      <section>
        <Container>
          <div className="relative overflow-hidden rounded-[2rem] bg-rose px-6 py-12 text-center text-white sm:px-12">
            <h2 className="text-3xl font-semibold text-balance sm:text-4xl">{home.closingHeading}</h2>
            <p className="mx-auto mt-3 max-w-xl text-white">{home.closingText} {settings.responsePromise}</p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/order?type=custom" className="inline-flex min-h-12 items-center justify-center rounded-full bg-white px-6 font-semibold text-rose-dark hover:bg-rose-soft">Request a custom piece</Link>
              <a href={whatsappHref(settings, "Hi Butterflies @ Work!")} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center rounded-full border border-white px-6 font-semibold text-white hover:bg-white/10">WhatsApp us</a>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
