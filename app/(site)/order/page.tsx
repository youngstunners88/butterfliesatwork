import type { Metadata } from "next";
import { SafeImage as Image } from "@/components/SafeImage";
import { OrderRequestForm } from "@/components/forms/OrderRequestForm";
import { Price } from "@/components/commerce";
import { Container, PageIntro } from "@/components/ui";
import { getProducts, getSettings } from "@/lib/content";
import { formatPrice, whatsappHref } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Order Request",
  description: "Send an order or custom request. We confirm the price, timing and courier cost with you before anything is made.",
  robots: { index: false },
};

type Props = { searchParams: Promise<{ item?: string; type?: string }> };

export default async function OrderPage({ searchParams }: Props) {
  const { item, type } = await searchParams;
  const settings = (await getSettings());
  const isCustom = type === "custom";
  const pool = (await getProducts(isCustom ? "custom" : "beaded")).filter((p) => p.available);
  const selected = pool.find((p) => p.slug === item);
  const products = pool.map((p) => ({ slug: p.slug, name: p.name, priceLabel: formatPrice(p.price, p.priceFrom), options: p.options }));

  return (
    <>
      <PageIntro eyebrow={isCustom ? "Custom Orders" : "Beaded Crafts"} title={isCustom ? "Request a custom piece" : "Order request"}>
        <p>No payment is taken here. Send your request and we&apos;ll confirm availability, timing and the courier cost with you first.</p>
      </PageIntro>
      <Container className="grid max-w-5xl gap-8 lg:grid-cols-[1fr_18rem]">
        <div className="rounded-[2rem] border border-line bg-white p-5 shadow-[var(--shadow-soft)] sm:p-10">
          <OrderRequestForm products={products} initialItem={selected?.slug} initialType={isCustom ? "custom" : "product"} courierDetail={settings.courierDetail} />
        </div>
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          {selected && (
            <div className="overflow-hidden rounded-[var(--radius-card)] bg-white shadow-[var(--shadow-soft)]">
              <div className="relative aspect-[4/3]">
                <Image src={selected.images[0].src} alt={selected.images[0].alt} fill sizes="18rem" className="object-cover" />
              </div>
              <div className="p-4">
                <p className="font-semibold">{selected.name}</p>
                <Price amount={selected.price} from={selected.priceFrom} />
              </div>
            </div>
          )}
          <div className="rounded-[var(--radius-card)] bg-surface p-5 text-[15px]">
            <h2 className="font-semibold">What happens next</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted">
              <li>We receive your request instantly.</li>
              <li>We reply within 1 business day with the total + courier quote.</li>
              <li>Once you confirm, we make and send your piece.</li>
            </ol>
            <a className="mt-3 inline-flex min-h-11 items-center font-semibold text-rose underline-offset-4 hover:underline" href={whatsappHref(settings, selected ? `Hi! I'd like to order the ${selected.name}.` : "Hi! I'd like to place an order.")} target="_blank" rel="noopener noreferrer">
              Prefer WhatsApp? Order there
            </a>
          </div>
        </aside>
      </Container>
    </>
  );
}
