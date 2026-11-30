import type { Metadata } from "next";
import { ProductCard, ServiceAreaBadge } from "@/components/commerce";
import { BeadDivider } from "@/components/brand/BeadDivider";
import { ButtonLink, Container, PageIntro } from "@/components/ui";
import { getProducts, getSettings } from "@/lib/content";
import { formatPrice } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const prices = (await getProducts("beaded")).filter((p) => p.available).map((p) => p.price);
  const from = prices.length ? ` from ${formatPrice(Math.min(...prices))}` : "";
  return {
    title: "Beaded Crafts",
    alternates: { canonical: "/shop" },
    description: `Handmade bracelets, phone charms, earrings and Bible bookmarks${from}, made to order and shipped anywhere in South Africa.`,
  };
}

export default async function BeadedCraftsPage() {
  const products = (await getProducts("beaded"));
  const settings = (await getSettings());
  const prices = products.filter((p) => p.available).map((p) => p.price);
  return (
    <>
      <PageIntro eyebrow={prices.length ? `Handmade · from ${formatPrice(Math.min(...prices))}` : "Handmade"} title="Beaded Crafts">
        <p>Bracelets, phone charms, earrings and Bible bookmarks, made by hand one bead at a time. Choose a piece, then send an order request. We confirm everything with you before it&apos;s made.</p>
      </PageIntro>
      <Container>
        <ServiceAreaBadge kind="courier" text={settings.courierDetail} className="max-w-2xl" />
        <h2 className="mt-12 text-2xl font-semibold">All beaded pieces</h2>
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-8 lg:grid-cols-4">
          {products.map((p, i) => <ProductCard key={p.slug} product={p} index={i % 4} priority={i === 0} compact />)}
        </div>
      </Container>
      <BeadDivider className="mt-20" />
      <Container className="mt-12 text-center">
        <h2 className="text-2xl font-semibold">Want something a little different?</h2>
        <p className="mt-2 text-muted">Your colours, your name, your occasion.</p>
        <ButtonLink href="/custom-orders" variant="secondary" className="mt-6">See custom orders</ButtonLink>
      </Container>
    </>
  );
}
