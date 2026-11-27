import type { Metadata } from "next";
import { ProductCard, ServiceAreaBadge } from "@/components/commerce";
import { BeadDivider } from "@/components/brand/BeadDivider";
import { ButtonLink, Container, PageIntro } from "@/components/ui";
import { getProducts, getSettings } from "@/lib/content";

export const metadata: Metadata = {
  title: "Beaded Crafts",
  description: "Handmade bracelets, phone charms, earrings and Bible bookmarks from R20, made to order and shipped anywhere in South Africa.",
};

export default function BeadedCraftsPage() {
  const products = getProducts("beaded");
  const settings = getSettings();
  return (
    <>
      <PageIntro eyebrow="Creative Studio" title="Beaded Crafts">
        <p>Bracelets, phone charms, earrings and Bible bookmarks, made by hand one bead at a time. Choose a piece, then send an order request. We confirm everything with you before it&apos;s made.</p>
      </PageIntro>
      <Container>
        <ServiceAreaBadge kind="courier" text={settings.courierDetail} className="max-w-2xl" />
        <h2 className="mt-12 text-2xl font-semibold tracking-tight">All beaded pieces</h2>
        <div className="mt-6 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p, i) => <ProductCard key={p.slug} product={p} index={i % 3} priority={i === 0} />)}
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
