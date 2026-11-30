import Image from "next/image";
import Link from "next/link";
import { MapPin, Truck } from "lucide-react";
import type { NailService, Product, SizedImage } from "@/lib/content/schema";
import { cn, formatPrice, servicePriceLabel } from "@/lib/utils";

export function Price({ amount, from, className }: { amount: number; from?: boolean; className?: string }) {
  return <span className={cn("font-semibold text-ink tabular-nums", className)}>{formatPrice(amount, from)}</span>;
}

/** Price as shown in the catalogue: unconfirmed prices ask for an enquiry instead of guessing. */
export function ProductPrice({ product, className }: { product: { price: number; priceFrom: boolean; priceConfirmed?: boolean }; className?: string }) {
  if (product.priceConfirmed === false) return <span className={cn("font-semibold text-muted", className)}>Price on request</span>;
  return <Price amount={product.price} from={product.priceFrom} className={className} />;
}

/** Service-area rule chip. `jhb` = nails, `courier` = physical products. */
export function ServiceAreaBadge({ kind, text, className }: { kind: "jhb" | "courier"; text: string; className?: string }) {
  const Icon = kind === "jhb" ? MapPin : Truck;
  return (
    <p className={cn("inline-flex items-start gap-2 rounded-2xl bg-sage-soft px-4 py-2.5 text-sm font-medium text-sage-ink", className)}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </p>
  );
}

/**
 * Photo in a fixed portrait frame. Portrait shots fill the frame; landscape shots (e.g. a matching set laid flat)
 * are shown whole on a soft, blurred copy of themselves so nothing in the product gets cropped out.
 */
export function FramedImage({ img, sizes, priority, className }: { img: SizedImage; sizes: string; priority?: boolean; className?: string }) {
  const landscape = img.width > 0 && img.width / img.height > 1.1;
  if (!landscape) return <Image src={img.src} alt={img.alt} fill priority={priority} fetchPriority={priority ? "high" : undefined} quality={priority ? 60 : undefined} sizes={sizes} className={cn("object-cover", className)} />;
  return (
    <>
      {/* Same src/sizes/quality/priority as the photo below => same URL, one request, no late LCP. */}
      <Image src={img.src} alt="" aria-hidden="true" fill priority={priority} fetchPriority={priority ? "high" : undefined} quality={priority ? 60 : undefined} sizes={sizes} className="scale-125 object-cover opacity-60 blur-2xl" />
      <Image src={img.src} alt={img.alt} fill priority={priority} fetchPriority={priority ? "high" : undefined} quality={priority ? 60 : undefined} sizes={sizes} className={cn("object-contain", className)} />
    </>
  );
}

export function ProductCard({ product, index = 0, priority, compact }: { product: Product; index?: number; priority?: boolean; compact?: boolean }) {
  const img = product.images[0];
  const href = product.category === "beaded" ? `/shop/${product.slug}` : `/custom-orders#${product.slug}`;
  return (
    <article className="reveal group" style={{ ["--i" as string]: index }} id={product.category === "custom" ? product.slug : undefined}>
      <Link href={href} className="block rounded-[var(--radius-card)]">
        <div className="sparkle relative aspect-[4/5] overflow-hidden rounded-[var(--radius-card)] bg-surface shadow-[var(--shadow-soft)] transition-shadow group-hover:shadow-[var(--shadow-lift)]">
          <FramedImage
            img={img}
            priority={priority}
            sizes={compact ? "(min-width: 1024px) 23vw, 45vw" : "(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"}
            className="transition-transform duration-700 group-hover:scale-[1.03]"
          />
          {!product.available && <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold">Sold out</span>}
        </div>
        <div className={cn("mt-4 flex justify-between", compact ? "flex-col gap-0.5" : "items-baseline gap-4")}>
          <h3 className={cn("font-semibold group-hover:text-rose", compact ? "text-base" : "text-lg")}>{product.name}</h3>
          <ProductPrice product={product} />
        </div>
        {!compact && <p className="mt-1 text-muted">{product.summary}</p>}
        {product.leadTime && <p className="mt-1 text-sm text-muted">{product.leadTime}</p>}
      </Link>
    </article>
  );
}

/**
 * Nail service menu: one row per service (thumbnail, name, summary, duration, price label, Book).
 * Used on /nails and the home page. Unconfirmed prices read "Price on request" (servicePriceLabel).
 */
export function ServiceList({ services, className }: { services: NailService[]; className?: string }) {
  return (
    <ul className={cn("divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white px-4 sm:px-6", className)}>
      {services.map((s) => (
        <li key={s.slug} className="flex items-center gap-4 py-4 sm:py-5">
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-surface sm:h-16 sm:w-16">
            <Image src={s.image} alt="" fill sizes="64px" className="object-cover" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{s.name}</p>
            <p className="mt-0.5 text-sm text-muted">{s.summary}</p>
            <p className="mt-1 text-sm">
              <span className="font-semibold">{servicePriceLabel(s)}</span>
              <span className="text-muted"> · about {s.durationMins} min</span>
            </p>
          </div>
          <Link
            href={`/nails/book?service=${s.slug}`}
            className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-rose px-4 text-sm font-semibold text-rose hover:bg-rose hover:text-white"
            aria-label={`Book ${s.name}`}
          >
            Book
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Mobile-only sticky action bar (sits left of the WhatsApp button). */
export function StickyCta({ href, label }: { href: string; label: string }) {
  return (
    <aside
      aria-label="Quick action"
      style={{ paddingBottom: "calc(max(0.75rem, env(safe-area-inset-bottom)) + var(--badge-h, 0px))" }}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 px-4 pt-3 backdrop-blur md:hidden"
    >
      <Link href={href} className="mr-16 flex min-h-12 items-center justify-center rounded-full bg-rose font-semibold text-white">
        {label}
      </Link>
    </aside>
  );
}
