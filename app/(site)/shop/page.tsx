import type { Metadata } from "next";
import { SafeImage as Image } from "@/components/SafeImage";
import Link from "next/link";
import { Heart, Package, ShieldCheck, Sparkles } from "lucide-react";
import { CatalogueGrid } from "@/components/shop/CatalogueGrid";
import { Container, Eyebrow } from "@/components/ui";
import { getProducts, getSettings } from "@/lib/content";
import { paymentsConfigured } from "@/lib/payments";

export const metadata: Metadata = {
  title: "The catalogue",
  description:
    "Every handmade piece from Butterflies @ Work: beaded charms, bracelets, earrings, bookmarks and matching sets. Order online, pay by EFT, couriered across South Africa.",
};

export default async function ShopPage() {
  const products = (await getProducts()).filter((p) => p.category === "beaded");
  const settings = (await getSettings());
  const canPay = paymentsConfigured();
  const live = products.filter((p) => p.available);
  const from = live.length ? Math.min(...live.filter((p) => p.priceConfirmed).map((p) => p.price)) : 0;

  return (
    <>
      {/* ---------------------------------------------------------------- hero */}
      <section className="wash-warm grain relative overflow-hidden">
        <Container className="relative pb-14 pt-12 sm:pb-20 sm:pt-16">
          <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <Eyebrow>The catalogue</Eyebrow>
              <h1 className="mt-3 text-4xl font-semibold leading-[1.05] tracking-tight text-balance sm:text-5xl lg:text-6xl">
                Small things,{" "}
                <span className="text-flight">made to be worn.</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg text-muted text-pretty">
                Every piece below is strung, knotted or beaded by hand in Johannesburg. Pick your colours, add to your
                basket, and pay by EFT when you’re ready. {from ? `From R${from}.` : ""}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="#catalogue"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-rose px-6 font-semibold text-white shadow-[var(--shadow-soft)] transition-colors hover:bg-rose-dark"
                >
                  Shop the pieces
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/custom-orders"
                  className="inline-flex min-h-12 items-center rounded-full border border-ink/15 bg-white/80 px-6 font-semibold backdrop-blur hover:border-rose hover:text-rose"
                >
                  Want something custom?
                </Link>
              </div>

              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted">
                {[
                  [Heart, "Handmade to order"],
                  [Package, "Couriered SA-wide"],
                  [ShieldCheck, canPay ? "Secure EFT checkout" : "Order now, pay by EFT"],
                ].map(([Icon, label]) => {
                  const I = Icon as typeof Heart;
                  return (
                    <li key={label as string} className="inline-flex items-center gap-2">
                      <I className="h-4 w-4 text-rose" aria-hidden="true" />
                      {label as string}
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="relative mx-auto w-full max-w-sm lg:max-w-none">
              <div className="absolute -inset-6 rounded-[3rem] bg-gradient-to-br from-rose/25 via-lilac/20 to-gold/25 blur-2xl" aria-hidden="true" />
              <div className="relative aspect-square overflow-hidden rounded-[2.5rem] ring-1 ring-white/60">
                <Image
                  src="/images/catalogue/bead-plate.jpg"
                  alt="Four handmade pieces from the studio on a wooden table: a lime and black beaded set, a beaded Bible bookmark, pink beaded drop earrings and a pink butterfly bracelet"
                  fill
                  priority
                  sizes="(min-width: 1024px) 40vw, 90vw"
                  className="object-cover"
                />
              </div>
              <div className="absolute -bottom-4 -left-4 rotate-[-4deg] rounded-2xl bg-white px-4 py-3 shadow-[var(--shadow-lift)]">
                <p className="text-xs font-semibold uppercase tracking-wider text-gold-ink">Made by hand</p>
                <p className="text-sm font-semibold text-ink">one bead at a time</p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* ------------------------------------------------------------ catalogue */}
      <section id="catalogue" className="scroll-mt-20 bg-bg">
        <Container className="py-12 sm:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Everything in the studio</h2>
              <p className="mt-2 max-w-xl text-muted">{settings.courierRule}. Courier is quoted separately and paid by you.</p>
            </div>
            <p className="text-sm text-muted">{products.length} pieces</p>
          </div>

          <div className="mt-8">
            <CatalogueGrid products={products} />
          </div>
        </Container>
      </section>

      {/* -------------------------------------------------------------- how it works */}
      <section className="wash-cool grain relative">
        <Container className="relative py-14 sm:py-20">
          <h2 className="max-w-xl text-2xl font-semibold tracking-tight sm:text-3xl">Three steps, no surprises</h2>
          <ol className="mt-8 grid gap-5 sm:grid-cols-3">
            {[
              {
                n: "01",
                title: "Build your basket",
                text: "Add the pieces you love, choose your colours, tell us anything special in the notes.",
                tone: "bg-blush/70",
              },
              {
                n: "02",
                title: "Pay by EFT",
                text: canPay
                  ? "You get a reference and our bank details, plus a QR code to open the payment page on your phone."
                  : "Place the order and we’ll send our banking details straight back to you.",
                tone: "bg-gold-soft/80",
              },
              {
                n: "03",
                title: "Made and couriered",
                text: "We confirm the courier cost, make your piece by hand and send it anywhere in South Africa.",
                tone: "bg-mint/80",
              },
            ].map((s) => (
              <li key={s.n} className={`reveal rounded-[var(--radius-card)] ${s.tone} p-6 ring-1 ring-white/50`}>
                <p className="text-xs font-bold tracking-[0.2em] text-muted">{s.n}</p>
                <h3 className="mt-2 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>
    </>
  );
}
