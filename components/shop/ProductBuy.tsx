"use client";

import { SafeImage as Image } from "@/components/SafeImage";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Minus, Plus, Sparkles } from "lucide-react";
import type { Product } from "@/lib/content/schema";
import { cn, formatPrice } from "@/lib/utils";
import { useCart } from "./CartProvider";

type Media = { src: string; alt: string; styled: boolean; width: number; height: number };

export function ProductBuy({ product }: { product: Product }) {
  const router = useRouter();
  const { add } = useCart();
  const [qty, setQty] = useState(1);
  const [option, setOption] = useState(() =>
    product.options[0] ? `${product.options[0].name}: ${product.options[0].values[0]}` : "",
  );
  const [added, setAdded] = useState(false);

  const media: Media[] = [
    ...product.images.map((i) => ({ src: i.src, alt: i.alt, styled: false, width: i.width, height: i.height })),
    ...product.styledOn.map((i) => ({ src: i.src, alt: i.alt, styled: true, width: i.width, height: i.height })),
  ];
  const [active, setActive] = useState(0);
  const current = media[active] ?? media[0];
  const landscape = current.width > 0 && current.width / current.height > 1.1;

  const line = {
    slug: product.slug,
    name: product.name,
    sku: product.sku,
    price: product.price,
    option,
    image: product.images[0]?.src ?? "",
  };

  const addToCart = () => {
    add(line, qty);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  };

  const buyNow = () => {
    add(line, qty);
    router.push("/checkout");
  };

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
      {/* ------------------------------------------------------------ gallery */}
      <div>
        <div className="relative aspect-[4/5] overflow-hidden rounded-[var(--radius-card)] bg-surface ring-1 ring-line">
          {landscape && (
            <Image src={current.src} alt="" aria-hidden="true" fill sizes="(min-width: 1024px) 45vw, 92vw" className="scale-125 object-cover opacity-60 blur-2xl" />
          )}
          <Image
            key={current.src}
            src={current.src}
            alt={current.alt}
            fill
            priority
            sizes="(min-width: 1024px) 45vw, 92vw"
            className={landscape ? "object-contain" : "object-cover"}
          />
          {current.styled && (
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-ink/85 px-3 py-1.5 text-xs font-medium text-white">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> AI-styled on a model · the piece is real
            </span>
          )}
        </div>
        {media.length > 1 && (
          <div className="mt-3 flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {media.map((m, i) => (
              <button
                key={m.src}
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Show image ${i + 1}${m.styled ? " (AI-styled)" : ""}`}
                aria-current={i === active}
                className={cn(
                  "relative h-20 w-16 shrink-0 overflow-hidden rounded-xl ring-2 transition-all",
                  i === active ? "ring-rose" : "ring-transparent hover:ring-ink/20",
                )}
              >
                <Image src={m.src} alt="" fill sizes="64px" className="object-cover" />
                {m.styled && <span className="absolute bottom-0 right-0 bg-ink/80 px-1 text-[9px] font-bold text-white">AI</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ------------------------------------------------------------ buy box */}
      <div>
        {product.badge && (
          <span className="inline-block rounded-full bg-gold px-3 py-1 text-xs font-bold uppercase tracking-wide text-ink">{product.badge}</span>
        )}
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{product.name}</h1>
        <p className="mt-2 text-lg text-muted">{product.summary}</p>

        <p className="mt-5 text-2xl font-bold tabular-nums text-rose-dark">
          {product.priceConfirmed ? formatPrice(product.price, product.priceFrom) : "Price on request"}
        </p>
        {product.leadTime && <p className="mt-1 text-sm text-muted">{product.leadTime} · courier quoted separately</p>}

        {product.options.map((o) => (
          <fieldset key={o.name} className="mt-6">
            <legend className="text-sm font-semibold">{o.name}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {o.values.map((v) => {
                const value = `${o.name}: ${v}`;
                const on = option === value;
                return (
                  <label
                    key={v}
                    className={cn(
                      "inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-medium transition-colors",
                      on ? "border-rose bg-rose text-white" : "border-line bg-white hover:border-ink/30",
                    )}
                  >
                    <input type="radio" name={o.name} value={value} checked={on} onChange={() => setOption(value)} className="sr-only" />
                    {v}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}

        <div className="mt-6 flex items-center gap-3">
          <div className="inline-flex items-center rounded-full border border-line bg-white">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted hover:text-ink"
              aria-label="One fewer"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="w-9 text-center font-semibold tabular-nums" aria-live="polite">
              {qty}
            </span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(20, q + 1))}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted hover:text-ink"
              aria-label="One more"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            onClick={addToCart}
            className={cn(
              "inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full px-6 font-semibold transition-colors",
              added ? "bg-sage text-white" : "bg-ink text-white hover:bg-rose-dark",
            )}
          >
            {added ? <Check className="h-4 w-4" aria-hidden="true" /> : null}
            {added ? "Added to basket" : "Add to basket"}
          </button>
        </div>

        <button
          type="button"
          onClick={buyNow}
          className="mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-rose px-6 font-semibold text-white transition-colors hover:bg-rose-dark"
        >
          Buy now
        </button>

        {product.details && (
          <div className="mt-8 rounded-[var(--radius-card)] bg-surface p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-gold-ink">The details</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">{product.details}</p>
          </div>
        )}

        <dl className="mt-6 space-y-3 text-sm">
          {[
            ["Delivery", "Couriered anywhere in South Africa. The courier cost is quoted separately and paid by you."],
            ["Payment", "EFT into our business account. You'll get a reference and a QR code at checkout."],
            ["Making time", product.leadTime || "Made to order"],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-3 border-b border-line pb-3 last:border-0">
              <dt className="w-28 shrink-0 font-semibold">{k}</dt>
              <dd className="text-muted">{v}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-6 text-sm text-muted">
          Not sure about a colour?{" "}
          <Link href="/about-contact" className="font-semibold text-rose underline underline-offset-4">
            Ask us first
          </Link>{" "}
          — we answer within a business day.
        </p>
      </div>
    </div>
  );
}
