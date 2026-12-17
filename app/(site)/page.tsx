import { SafeImage as Image } from "@/components/SafeImage";
import Link from "next/link";
import { ArrowRight, Truck } from "lucide-react";
import { HeroUnfold } from "@/components/brand/HeroUnfold";
import { ProductCard, ServiceAreaBadge, ServiceList } from "@/components/commerce";
import { ButtonLink, Container, Eyebrow } from "@/components/ui";
import { getGallery, getHome, getNailServices, getProducts, getSettings, getTestimonials } from "@/lib/content";
import { cn, formatPrice, whatsappHref } from "@/lib/utils";

export default async function HomePage() {
  const home = (await getHome());
  const settings = (await getSettings());
  const products = (await getProducts());
  const featured = home.featuredProducts.map((s) => products.find((p) => p.slug === s)).filter((p) => p !== undefined);
  const services = (await getNailServices());
  const featuredServices = home.featuredServices.map((s) => services.find((x) => x.slug === s)).filter((s) => s !== undefined);
  const gallery = (await getGallery()).slice(0, 6);
  const testimonials = (await getTestimonials());
  const prices = products.filter((p) => p.available).map((p) => p.price);
  const fromPrice = prices.length ? Math.min(...prices) : null;
  // Last two words get the rose->lilac->sky gradient; the rest stays ink for contrast.
  const heroWords = home.heroHeadline.trim().split(/\s+/);
  const headlineTail = heroWords.slice(-2).join(" ");
  const headlineHead = heroWords.slice(0, -2).join(" ");

  return (
    <>
      {/* Hero: ONE composition. The owner's butterfly + headline lead; the work photo supports. */}
      <section className="wash-warm grain relative overflow-hidden">
        <Container className="relative grid items-center gap-10 pt-8 pb-12 sm:pt-14 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:pb-20">
          <div>
            <HeroUnfold className="-ml-2 w-28 sm:w-48" />
            <Eyebrow className="mt-4">Handmade in Johannesburg</Eyebrow>
            <h1 className="mt-3 text-[2.6rem] leading-[1.05] font-semibold text-balance sm:text-6xl">
              {headlineHead} <span className="text-flight">{headlineTail}</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted text-pretty sm:text-xl">{home.heroSub}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/shop">Shop the pieces</ButtonLink>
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
            <Link href="/shop" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-rose hover:underline">
              Shop the whole catalogue <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
            {featured.map((p) => <ProductCard key={p.slug} product={p} compact />)}
          </div>
        </Container>
      </section>

      {/* How ordering works (owner-editable steps) */}
      <section aria-labelledby="how-heading" className="wash-cool grain relative py-14 sm:py-16">
        <Container className="relative">
          <h2 id="how-heading" className="text-3xl font-semibold sm:text-4xl">{home.howItWorksHeading}</h2>
          <ol className="mt-8 grid gap-5 md:grid-cols-3">
            {home.howItWorks.map((step, i) => (
              <li key={step.title} className={cn("reveal flex gap-4 rounded-[var(--radius-card)] p-5 ring-1 ring-white/60", ["bg-blush/70", "bg-gold-soft/80", "bg-mint/80"][i % 3])}>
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
          <ServiceList services={featuredServices} className="self-start" />
        </Container>
      </section>

      {/* QUIET: gallery strip */}
      {gallery.length > 0 && (
        <section aria-labelledby="work-heading" className="wash-festive grain relative py-14 sm:py-20">
          <Container className="relative">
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
