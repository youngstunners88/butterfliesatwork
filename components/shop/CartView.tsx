"use client";

import { SafeImage as Image } from "@/components/SafeImage";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Container } from "@/components/ui";
import { formatPrice } from "@/lib/utils";
import { useCart } from "@/components/shop/CartProvider";

export function CartView() {
  const { lines, subtotal, setQuantity, remove, ready } = useCart();

  if (!ready) {
    return (
      <Container className="py-20">
        <div className="h-40 animate-pulse rounded-[var(--radius-card)] bg-surface" />
      </Container>
    );
  }

  if (lines.length === 0) {
    return (
      <Container className="py-20 text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-blush">
          <ShoppingBag className="h-9 w-9 text-rose" aria-hidden="true" />
        </div>
        <h1 className="mt-6 text-3xl font-semibold">Your basket is empty</h1>
        <p className="mt-2 text-muted">Have a look at what’s on the bead table.</p>
        <Link
          href="/shop"
          className="mt-6 inline-flex min-h-12 items-center rounded-full bg-rose px-6 font-semibold text-white hover:bg-rose-dark"
        >
          Browse the catalogue
        </Link>
      </Container>
    );
  }

  return (
    <Container className="py-10 sm:py-14">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Your basket</h1>
      <p className="mt-1 text-muted">
        {lines.reduce((n, l) => n + l.quantity, 0)} piece{lines.reduce((n, l) => n + l.quantity, 0) === 1 ? "" : "s"} · courier quoted at
        checkout
      </p>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
        <ul className="divide-y divide-line border-y border-line">
          {lines.map((l) => (
            <li key={`${l.slug}-${l.option}`} className="flex gap-4 py-5">
              <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-2xl bg-surface">
                {l.image ? <Image src={l.image} alt="" fill sizes="80px" className="object-cover" /> : null}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{l.name}</p>
                    {l.option && <p className="text-sm text-muted">{l.option}</p>}
                  </div>
                  <p className="shrink-0 font-semibold tabular-nums">{formatPrice(l.price * l.quantity)}</p>
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <div className="inline-flex items-center rounded-full border border-line bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity(l.slug, l.option, l.quantity - 1)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:text-ink"
                      aria-label={`One fewer ${l.name}`}
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="w-8 text-center text-sm font-semibold tabular-nums">{l.quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity(l.slug, l.option, l.quantity + 1)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:text-ink"
                      aria-label={`One more ${l.name}`}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(l.slug, l.option)}
                    className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-rose"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" /> Remove
                  </button>
                  <Link href={`/shop/${l.slug}`} className="text-sm text-muted hover:text-rose">
                    View piece
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="h-fit rounded-[var(--radius-card)] bg-white p-6 ring-1 ring-line lg:sticky lg:top-24">
          <h2 className="text-lg font-semibold">Summary</h2>
          <dl className="mt-4 space-y-2 text-[15px]">
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd className="font-semibold tabular-nums">{formatPrice(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Courier</dt>
              <dd className="text-muted">Quoted after checkout</dd>
            </div>
          </dl>
          <div className="mt-4 flex justify-between border-t border-line pt-4 text-lg font-bold">
            <span>Today</span>
            <span className="tabular-nums text-rose-dark">{formatPrice(subtotal)}</span>
          </div>
          <Link
            href="/checkout"
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-rose px-6 font-semibold text-white hover:bg-rose-dark"
          >
            Checkout
          </Link>
          <Link href="/shop" className="mt-3 inline-flex min-h-11 w-full items-center justify-center text-sm font-semibold text-muted hover:text-ink">
            Keep shopping
          </Link>
          <p className="mt-4 text-xs leading-relaxed text-muted">
            Nothing is charged automatically. You’ll pay by EFT using your order reference.
          </p>
        </aside>
      </div>
    </Container>
  );
}
