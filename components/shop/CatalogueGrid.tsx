"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, Plus, Sparkles } from "lucide-react";
import type { Product } from "@/lib/content/schema";
import { cn, formatPrice } from "@/lib/utils";
import { useCart } from "./CartProvider";

const COLLECTIONS: { key: string; label: string; tone: string }[] = [
  { key: "all", label: "Everything", tone: "bg-ink text-white" },
  { key: "charms", label: "Charms", tone: "bg-sky-soft text-sky-ink" },
  { key: "bracelets", label: "Bracelets", tone: "bg-lilac-soft text-lilac-ink" },
  { key: "earrings", label: "Earrings", tone: "bg-blush text-rose-dark" },
  { key: "bookmarks", label: "Bookmarks", tone: "bg-gold-soft text-gold-ink" },
  { key: "sets", label: "Sets", tone: "bg-mint text-mint-ink" },
  { key: "necklaces", label: "Necklaces", tone: "bg-peach-soft text-peach-ink" },
];

export function priceLabel(p: Product) {
  return p.priceConfirmed ? formatPrice(p.price, p.priceFrom) : "Price on request";
}

/** Default option string for a one-click add, e.g. "Colour: Pink". */
export function defaultOption(p: Product) {
  const first = p.options[0];
  return first ? `${first.name}: ${first.values[0]}` : "";
}

function AddButton({ product, className }: { product: Product; className?: string }) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        add(
          {
            slug: product.slug,
            name: product.name,
            sku: product.sku,
            price: product.price,
            option: defaultOption(product),
            image: product.images[0]?.src ?? "",
          },
          1,
        );
        setAdded(true);
        window.setTimeout(() => setAdded(false), 1400);
      }}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors",
        added ? "bg-sage text-white" : "bg-ink text-white hover:bg-rose-dark",
        className,
      )}
      aria-label={added ? `${product.name} added to cart` : `Add ${product.name} to cart`}
    >
      {added ? <Check className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
      {added ? "Added" : "Add"}
    </button>
  );
}

function Card({ product, index }: { product: Product; index: number }) {
  const [hovered, setHovered] = useState(false);
  const styled = product.styledOn[0];
  const photo = product.images[0];
  // Cards lead with the campaign shot when there is one (it sells), and reveal the real
  // product photo on hover. The badge keeps it honest either way.
  const showingPhoto = hovered && !!styled;
  const hero = styled ?? photo;
  const heroLandscape = hero.width > 0 && hero.width / hero.height > 1.1;

  return (
    <article
      className="group relative"
      style={{ ["--i" as string]: index }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <Link href={`/shop/${product.slug}`} className="block focus-visible:outline-none">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[var(--radius-card)] bg-surface ring-1 ring-line transition-shadow duration-300 group-hover:shadow-[var(--shadow-lift)] group-hover:ring-2 group-hover:ring-rose/30">
          {heroLandscape && (
            <Image
              src={hero.src}
              alt=""
              aria-hidden="true"
              fill
              sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
              className={cn("scale-125 object-cover opacity-60 blur-2xl transition-opacity duration-500", showingPhoto && "opacity-0")}
            />
          )}
          {/* campaign shot, or the product photo when there is no campaign shot yet */}
          <Image
            src={hero.src}
            alt={hero.alt}
            fill
            sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
            className={cn(
              "transition-all duration-500",
              heroLandscape ? "object-contain" : "object-cover",
              showingPhoto ? "scale-105 opacity-0" : "opacity-100 group-hover:scale-[1.03]",
            )}
          />
          {/* the real product, revealed on hover */}
          {styled && (
            <Image
              src={photo.src}
              alt={photo.alt}
              fill
              sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
              className={cn("object-cover transition-opacity duration-500", showingPhoto ? "opacity-100" : "opacity-0")}
            />
          )}

          {product.badge && (
            <span className="absolute left-3 top-3 rounded-full bg-gold px-3 py-1 text-xs font-bold uppercase tracking-wide text-ink shadow-sm">
              {product.badge}
            </span>
          )}
          {!product.available && (
            <span className="absolute right-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-ink">Sold out</span>
          )}
          {styled && (
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-ink/85 px-2.5 py-1 text-[11px] font-medium text-white">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {showingPhoto ? "Real product photo" : "AI-styled · piece is real"}
            </span>
          )}
        </div>
      </Link>

      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold leading-snug">
            <Link href={`/shop/${product.slug}`} className="hover:text-rose">
              {product.name}
            </Link>
          </h3>
          <p className="mt-0.5 text-sm text-muted">{product.summary.split(".")[0]}.</p>
        </div>
        <p className="shrink-0 text-[15px] font-bold tabular-nums text-rose-dark">{priceLabel(product)}</p>
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <AddButton product={product} className="flex-1" />
        <Link
          href={`/shop/${product.slug}`}
          className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-ink/12 px-4 text-sm font-semibold hover:border-rose hover:text-rose"
        >
          Look closer
        </Link>
      </div>
    </article>
  );
}

export function CatalogueGrid({ products }: { products: Product[] }) {
  const [active, setActive] = useState("all");
  const filtered = useMemo(
    () => (active === "all" ? products : products.filter((p) => p.collection === active)),
    [products, active],
  );
  const counts = useMemo(() => {
    const map: Record<string, number> = { all: products.length };
    for (const p of products) map[p.collection] = (map[p.collection] ?? 0) + 1;
    return map;
  }, [products]);

  return (
    <div>
      <div className="-mx-5 overflow-x-auto px-5 pb-2 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap" role="tablist" aria-label="Filter the catalogue">
          {COLLECTIONS.filter((c) => counts[c.key]).map((c) => {
            const on = active === c.key;
            return (
              <button
                key={c.key}
                role="tab"
                aria-selected={on}
                onClick={() => setActive(c.key)}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-all",
                  on ? cn(c.tone, "border-transparent shadow-sm") : "border-line bg-white text-muted hover:border-ink/25 hover:text-ink",
                )}
              >
                {c.label}
                <span className={cn("rounded-full px-1.5 text-xs tabular-nums", on ? "bg-white/25" : "bg-surface")}>{counts[c.key]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((p, i) => (
          <Card key={p.slug} product={p} index={i} />
        ))}
      </div>

      {filtered.length === 0 && (
        <p className="mt-10 rounded-3xl bg-surface p-8 text-center text-muted">
          Nothing in this collection yet. Try <button className="font-semibold text-rose underline" onClick={() => setActive("all")}>everything</button>.
        </p>
      )}
    </div>
  );
}
