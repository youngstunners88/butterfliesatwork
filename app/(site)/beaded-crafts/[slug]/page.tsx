import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Clock, Hand, MessageCircle, ShieldCheck } from "lucide-react";
import { FramedImage, Price, ProductCard, ServiceAreaBadge, StickyCta } from "@/components/commerce";
import { ButtonLink, Container, Eyebrow } from "@/components/ui";
import { getProduct, getProducts, getSettings } from "@/lib/content";
import { serializeJsonLd, siteUrl, whatsappHref } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

// Next must render the product document with the nonce from this request.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = (await getProduct((await params).slug));
  if (!p) return {};
  return {
    title: p.name,
    description: p.summary,
    alternates: { canonical: `/shop/${p.slug}` },
    openGraph: { images: [{ url: p.images[0].src, alt: p.images[0].alt }] },
  };
}

export default async function ProductPage({ params }: Props) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const product = (await getProduct((await params).slug));
  if (!product || product.category !== "beaded") notFound();
  const settings = (await getSettings());
  const others = (await getProducts("beaded")).filter((p) => p.slug !== product.slug).slice(0, 3);
  const orderHref = `/order?item=${product.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.summary,
    image: product.images.map((i) => `${siteUrl}${i.src}`),
    brand: { "@type": "Brand", name: settings.businessName },
    offers: {
      "@type": "Offer",
      url: `${siteUrl}/beaded-crafts/${product.slug}`,
      priceCurrency: "ZAR",
      price: product.price,
      availability: product.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      areaServed: "ZA",
      seller: { "@id": `${siteUrl}/#business` },
    },
  };

  return (
    <>
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <Container className="pt-6">
        <Link href="/beaded-crafts" className="inline-flex min-h-11 items-center gap-1 rounded-lg text-muted hover:text-rose">
          <ChevronLeft className="h-4 w-4" aria-hidden="true" /> All beaded crafts
        </Link>
      </Container>
      <Container className="grid gap-10 pt-4 lg:grid-cols-2 lg:gap-16">
        <div className="grid gap-4">
          {product.images.map((img, i) => (
            <div key={img.src} className="relative aspect-[4/5] overflow-hidden rounded-[var(--radius-card)] bg-surface">
              <FramedImage img={img} priority={i === 0} sizes="(min-width: 1024px) 45vw, 92vw" />
            </div>
          ))}
        </div>
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Eyebrow>Beaded Crafts</Eyebrow>
          <h1 className="mt-2 text-4xl font-semibold text-balance">{product.name}</h1>
          <Price amount={product.price} from={product.priceFrom} className="mt-3 block text-2xl" />
          <p className="mt-1 text-sm text-muted">Excludes courier. Quoted separately, paid by you.</p>
          <p className="mt-6 text-lg">{product.summary}</p>
          {product.details && <p className="mt-3 text-muted">{product.details}</p>}
          {product.options.map((o) => (
            <div key={o.name} className="mt-5">
              <p className="text-[15px] font-semibold">{o.name}</p>
              <ul className="mt-2 flex flex-wrap gap-2" aria-label={`${o.name} choices`}>
                {o.values.map((v) => (
                  <li key={v} className="rounded-full border border-line bg-white px-4 py-1.5 text-[15px]">{v}</li>
                ))}
              </ul>
              <p className="mt-1.5 text-sm text-muted">Choose on the order form.</p>
            </div>
          ))}
          {product.leadTime && (
            <p className="mt-4 inline-flex items-center gap-2 text-[15px] text-muted"><Clock className="h-4 w-4" aria-hidden="true" /> {product.leadTime}</p>
          )}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            {product.available ? <ButtonLink href={orderHref}>Order this</ButtonLink> : <span className="inline-flex min-h-12 items-center rounded-full bg-surface px-6 font-semibold text-muted">Sold out for now</span>}
            <ButtonLink href={whatsappHref(settings, `Hi! I have a question about the ${product.name}.`)} variant="secondary" target="_blank" rel="noopener noreferrer">
              Ask on WhatsApp
            </ButtonLink>
          </div>
          {/* Trust signals: real promises, no invented reviews */}
          <ul className="mt-6 space-y-2 text-[15px]">
            <li className="flex gap-2.5"><MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-sage" aria-hidden="true" /> {settings.responsePromise}</li>
            <li className="flex gap-2.5"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage" aria-hidden="true" /> No payment on this website. We confirm the total and courier cost with you first.</li>
            <li className="flex gap-2.5"><Hand className="mt-0.5 h-4 w-4 shrink-0 text-sage" aria-hidden="true" /> Made by hand, checked before it leaves us.</li>
          </ul>
          <ServiceAreaBadge kind="courier" text={settings.courierDetail} className="mt-6" />
        </div>
      </Container>

      {others.length > 0 && (
        <Container className="mt-24">
          <h2 className="text-2xl font-semibold">You might also love</h2>
          <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((p) => <ProductCard key={p.slug} product={p} />)}
          </div>
        </Container>
      )}
      {product.available && <StickyCta href={orderHref} label={`Order this · R${product.price}${product.priceFrom ? "+" : ""}`} />}
    </>
  );
}
