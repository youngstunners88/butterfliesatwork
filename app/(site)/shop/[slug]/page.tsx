import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { ProductBuy } from "@/components/shop/ProductBuy";
import { Container } from "@/components/ui";
import { getProduct, getProducts } from "@/lib/content";
import { serializeJsonLd, siteUrl } from "@/lib/utils";

// Next must render the product document with the nonce from this request.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = (await getProduct(slug));
  if (!product) return { title: "Piece not found" };
  return {
    title: product.name,
    description: product.summary,
    alternates: { canonical: `${siteUrl}/shop/${product.slug}` },
    openGraph: {
      title: product.name,
      description: product.summary,
      images: [{ url: product.images[0]?.src ?? "", alt: product.images[0]?.alt }],
    },
    twitter: {
      card: "summary_large_image",
      title: product.name,
      description: product.summary,
      images: [product.images[0]?.src ?? ""],
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const { slug } = await params;
  const product = (await getProduct(slug));
  if (!product || product.category !== "beaded") notFound();

  const related = (await getProducts("beaded"))
    .filter((p) => p.slug !== product.slug)
    .slice(0, 3);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.summary,
    sku: product.sku || undefined,
    image: product.images.map((i) => `${siteUrl}${i.src}`),
    brand: { "@type": "Brand", name: "Butterflies @ Work" },
    offers: product.priceConfirmed
      ? {
          "@type": "Offer",
          price: product.price,
          priceCurrency: "ZAR",
          availability: product.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          url: `${siteUrl}/shop/${product.slug}`,
        }
      : undefined,
  };

  return (
    <div className="wash-warm grain relative">
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <Container className="relative pt-6 pb-16 sm:pt-8">
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1 text-sm text-muted">
          <Link href="/shop" className="hover:text-ink">
            Catalogue
          </Link>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
          <span className="text-ink">{product.name}</span>
        </nav>

        <ProductBuy product={product} />

        {related.length > 0 && (
          <section className="mt-20">
            <h2 className="text-2xl font-semibold tracking-tight">You might also like</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-3">
              {related.map((p) => (
                <Link
                  key={p.slug}
                  href={`/shop/${p.slug}`}
                  className="group overflow-hidden rounded-[var(--radius-card)] bg-white ring-1 ring-line transition-shadow hover:shadow-[var(--shadow-lift)]"
                >
                  <div className="relative aspect-[4/5] bg-surface">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.images[0].src} alt={p.images[0].alt} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  </div>
                  <div className="flex items-center justify-between gap-3 p-4">
                    <p className="font-semibold group-hover:text-rose">{p.name}</p>
                    <p className="shrink-0 font-bold tabular-nums text-rose-dark">R{p.price}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </Container>
    </div>
  );
}
