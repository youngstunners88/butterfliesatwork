"use client";

import { SafeImage as Image } from "@/components/SafeImage";
import Link from "next/link";
import { useActionState } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { ErrorSummary, Field, FormMessage, Honeypot, Select, Submit, TextArea } from "@/components/forms/fields";
import { Turnstile } from "@/components/forms/Turnstile";
import { Container } from "@/components/ui";
import { placeOrder, type CheckoutState } from "@/lib/orders/actions";
import { PROVINCES } from "@/lib/forms/locations";
import { formatPrice } from "@/lib/utils";
import { useCart } from "./CartProvider";

const provinces = PROVINCES.map((p) => ({ value: p, label: p }));

export function CheckoutForm({ paymentsReady }: { paymentsReady: boolean }) {
  const { lines, subtotal, ready, clear, checkoutKey } = useCart();
  // Checkout is a payment flow, so it is never auto-replayed from the outbox. Instead an
  // offline submit is caught here: the basket (localStorage) and the typed details are kept,
  // and the customer is told to reconnect — no crash, no lost order, no silent duplicate.
  const [state, action] = useActionState<CheckoutState, FormData>(async (prev, fd) => {
    const values = Object.fromEntries(fd) as Record<string, string>;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return { ok: false, message: "You’re offline. Your basket is saved on this device — reconnect and press Place order again, or WhatsApp us.", values };
    }
    fd.set("checkoutKey", checkoutKey);
    try {
      return await placeOrder(prev, fd);
    } catch (e) {
      if (typeof e === "object" && e !== null && "digest" in e && String(e.digest).startsWith("NEXT_REDIRECT")) {
        // placeOrder only redirects after the order has been saved (or on the honeypot
        // path), so this is the moment the basket stops being useful - empty it before the
        // navigation so a refresh, back-button or second order cannot duplicate it.
        clear();
        throw e; // redirect — let React handle it
      }
      return { ok: false, message: "We couldn’t reach the shop just now. Your basket is saved — please try again, or WhatsApp us.", values };
    }
  }, null);
  const v = state && "values" in state ? (state.values ?? {}) : {};

  if (!ready) {
    return (
      <Container className="py-20">
        <div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-surface" />
      </Container>
    );
  }

  if (lines.length === 0) {
    return (
      <Container className="py-20 text-center">
        <h1 className="text-3xl font-semibold">Nothing to check out yet</h1>
        <Link href="/shop" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-rose px-6 font-semibold text-white">
          Browse the catalogue
        </Link>
      </Container>
    );
  }

  return (
    <Container className="py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Checkout</h1>
          <p className="mt-1 text-muted">Two minutes. We confirm everything before anything ships.</p>
        </div>
        <p className="inline-flex items-center gap-2 rounded-full bg-sage-soft px-4 py-2 text-sm font-medium text-sage-ink">
          <Lock className="h-4 w-4" aria-hidden="true" /> No card details on this site
        </p>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1.5fr_1fr]">
        {/* --------------------------------------------------------------- form */}
        <form action={action} className="space-y-6" noValidate>
          <input type="hidden" name="items" value={JSON.stringify(lines.map((l) => ({ slug: l.slug, quantity: l.quantity, option: l.option })))} />
          <Honeypot />
          <Turnstile action="checkout" />

          <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line sm:p-6">
            <h2 className="text-lg font-semibold">Who’s it for?</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field name="name" label="Full name" required autoComplete="name" defaultValue={v.name} error={state?.errors?.name} />
              <Field name="phone" label="Phone (WhatsApp)" required type="tel" autoComplete="tel" defaultValue={v.phone} error={state?.errors?.phone} hint="We confirm your order on WhatsApp." />
              <Field name="email" label="Email" required type="email" autoComplete="email" defaultValue={v.email} error={state?.errors?.email} className="sm:col-span-2" hint="Your receipt and payment reference go here." />
            </div>
          </section>

          <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line sm:p-6">
            <h2 className="text-lg font-semibold">Where should it go?</h2>
            <p className="mt-1 text-sm text-muted">Courier is quoted separately and paid by you. We confirm the amount before sending.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field name="address" label="Street address" required autoComplete="street-address" defaultValue={v.address} error={state?.errors?.address} className="sm:col-span-2" />
              <Field name="city" label="Town or city" required autoComplete="address-level2" defaultValue={v.city} error={state?.errors?.city} />
              <Select name="province" label="Province" required options={provinces} placeholder="Choose a province" defaultValue={v.province} error={state?.errors?.province} />
              <Field name="postalCode" label="Postal code" required inputMode="numeric" autoComplete="postal-code" defaultValue={v.postalCode} error={state?.errors?.postalCode} />
            </div>
            <div className="mt-4">
              <TextArea
                name="notes"
                label="Anything we should know?"
                defaultValue={v.notes}
                error={state?.errors?.notes}
                placeholder="Colours you love, a name you'd like on a bookmark, a deadline…"
              />
            </div>

            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-bg p-4 text-sm">
              <input type="checkbox" name="marketingOptIn" className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-rose)]" />
              <span className="text-muted">Send me the occasional new-drop message. No spam, unsubscribe any time.</span>
            </label>
          </section>

          <ErrorSummary errors={state?.errors} />
          <FormMessage message={state && "message" in state ? state.message : undefined} />

          <div className="flex flex-wrap items-center gap-4">
            <Submit>Place order</Submit>
            <p className="text-sm text-muted">
              {paymentsReady ? "You’ll get our banking details and a QR code on the next screen." : "We’ll send banking details right after you order."}
            </p>
          </div>
        </form>

        {/* -------------------------------------------------------------- summary */}
        <aside className="h-fit rounded-[var(--radius-card)] bg-white p-6 ring-1 ring-line lg:sticky lg:top-24">
          <h2 className="text-lg font-semibold">Your order</h2>
          <ul className="mt-4 space-y-4">
            {lines.map((l) => (
              <li key={`${l.slug}-${l.option}`} className="flex gap-3">
                <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-xl bg-surface">
                  {l.image ? <Image src={l.image} alt="" fill sizes="56px" className="object-cover" /> : null}
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-semibold leading-tight">{l.name}</p>
                  <p className="text-muted">
                    {l.quantity} × {formatPrice(l.price)}
                    {l.option ? ` · ${l.option}` : ""}
                  </p>
                </div>
                <p className="shrink-0 text-sm font-semibold tabular-nums">{formatPrice(l.price * l.quantity)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-5 space-y-2 border-t border-line pt-4 text-[15px]">
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd className="font-semibold tabular-nums">{formatPrice(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Courier</dt>
              <dd className="text-muted">Quoted after</dd>
            </div>
          </dl>
          <div className="mt-3 flex justify-between border-t border-line pt-3 text-lg font-bold">
            <span>Due now</span>
            <span className="tabular-nums text-rose-dark">{formatPrice(subtotal)}</span>
          </div>
          <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
            We never ask for card or bank login details. Payment is a plain EFT into the business account.
          </p>
        </aside>
      </div>
    </Container>
  );
}
