import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Gem, Hand, Sparkles } from "lucide-react";
import { BeadDivider } from "@/components/brand/BeadDivider";
import { HeroUnfold } from "@/components/brand/HeroUnfold";
import { ProductCard, ServiceAreaBadge, ServiceCard } from "@/components/commerce";
import { ButtonLink, Container, Eyebrow } from "@/components/ui";
import { getGallery, getHome, getNailServices, getProducts, getSettings, getTestimonials } from "@/lib/content";

export default function HomePage() {
  const home = getHome();
  const settings = getSettings();
  const products = getProducts();
  const featured = home.featuredProducts.map((s) => products.find((p) => p.slug === s)).filter((p) => p !== undefined);
  const services = getNailServices();
  const featuredServices = home.featuredServices.map((s) => services.find((x) => x.slug === s)).filter((s) => s !== undefined);
  const gallery = getGallery().slice(0, 6);
  const testimonials = getTestimonials();

  const entries = [
    { href: "/beaded-crafts", title: "Beaded Crafts", text: "Bracelets, phone charms, earrings and bookmarks, made by hand to order.", Icon: Gem, cta: "Shop beadwork" },
    { href: "/custom-orders", title: "Custom Orders", text: "Personalised and bedazzled pieces made just for you.", Icon: Sparkles, cta: "Start a custom piece" },
    { href: "/nails", title: "Nail Services", text: "Gel, acrylic and nail art in Johannesburg & surrounds.", Icon: Hand, cta: "Book nails" },
  ];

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

      {/* Entry points */}
      <section aria-labelledby="studio-heading" className="py-14 sm:py-20">
        <Container>
          <h2 id="studio-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">What we make</h2>
          <ul className="mt-8 grid gap-5 md:grid-cols-3">
            {entries.map(({ href, title, text, Icon, cta }, i) => (
              <li key={href} className="reveal" style={{ ["--i" as string]: i }}>
                <Link href={href} className="group flex h-full flex-col rounded-[var(--radius-card)] border border-line bg-white p-6 shadow-[var(--shadow-soft)] transition-shadow hover:shadow-[var(--shadow-lift)]">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-soft text-rose">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-xl font-semibold">{title}</h3>
                  <p className="mt-2 flex-1 text-muted">{text}</p>
                  <span className="mt-5 inline-flex items-center gap-1.5 font-semibold text-rose">
                    {cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <BeadDivider />

      {/* Featured products */}
      <section aria-labelledby="featured-heading" className="py-14 sm:py-20">
        <Container>
          <div className="flex items-end justify-between gap-4">
            <h2 id="featured-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">Loved right now</h2>
            <Link href="/beaded-crafts" className="hidden font-semibold text-rose hover:underline sm:inline">See all beadwork</Link>
          </div>
          <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((p, i) => <ProductCard key={p.slug} product={p} index={i} />)}
          </div>
        </Container>
      </section>

      {/* Featured nail services */}
      <section aria-labelledby="nails-heading" className="bg-surface py-14 sm:py-20">
        <Container>
          <Eyebrow>Johannesburg &amp; surrounds only</Eyebrow>
          <h2 id="nails-heading" className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Nails, done with care</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredServices.map((s, i) => <ServiceCard key={s.slug} service={s} index={i} />)}
          </div>
          <div className="mt-8"><ButtonLink href="/nails" variant="secondary">See all nail services &amp; prices</ButtonLink></div>
        </Container>
      </section>

      {/* Gallery teaser */}
      <section aria-labelledby="work-heading" className="py-14 sm:py-20">
        <Container>
          <div className="flex items-end justify-between gap-4">
            <h2 id="work-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">Our work</h2>
            <Link href="/our-work" className="font-semibold text-rose hover:underline">View gallery</Link>
          </div>
          <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
            {gallery.map((g, i) => (
              <li key={g.id} className="reveal" style={{ ["--i" as string]: i }}>
                <Link href="/our-work" className="relative block aspect-square overflow-hidden rounded-2xl bg-surface">
                  <Image src={g.image} alt={g.alt} fill sizes="(min-width: 1024px) 30vw, 45vw" className="object-cover transition-transform duration-700 hover:scale-[1.04]" />
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {testimonials.length > 0 && (
        <section aria-labelledby="kind-words" className="py-14">
          <Container>
            <h2 id="kind-words" className="text-3xl font-semibold tracking-tight">Kind words</h2>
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
      <section className="pb-6">
        <Container>
          <div className="rounded-[2rem] bg-rose px-6 py-12 text-center text-white sm:px-12">
            <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Something special in mind?</h2>
            <p className="mx-auto mt-3 max-w-xl text-white/90">Tell us your idea and we&apos;ll help it take flight. {settings.responsePromise}</p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/order?type=custom" className="inline-flex min-h-12 items-center justify-center rounded-full bg-white px-6 font-semibold text-rose-dark hover:bg-rose-soft">Request a custom piece</Link>
              <Link href="/about-contact" className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/60 px-6 font-semibold text-white hover:bg-white/10">Enquire</Link>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
