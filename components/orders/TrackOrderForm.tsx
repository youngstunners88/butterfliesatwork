"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CheckCircle2, Clock, MessageCircle } from "lucide-react";
import { trackOrder, type TrackState } from "@/lib/orders/actions";
import { statusLabel, statusTone, type OrderStatus } from "@/lib/orders/types";
import { cn, formatPrice } from "@/lib/utils";
import { formatDate } from "@/lib/format-date";

export function TrackOrderForm({ waHref }: { waHref: string }) {
  const [state, action, pending] = useActionState<TrackState, FormData>(trackOrder, null);

  return (
    <div className="mx-auto max-w-lg">
      <form action={action} className="rounded-[var(--radius-card)] bg-white p-6 ring-1 ring-line">
        <label htmlFor="track-reference" className="block text-sm font-semibold">
          Order number
        </label>
        <input
          id="track-reference"
          name="reference"
          required
          placeholder="BAW-261129-A7F3"
          autoComplete="off"
          className="mt-1.5 block w-full rounded-xl border border-line px-3 py-2.5 font-mono text-sm focus:border-rose focus:outline-none focus:ring-2 focus:ring-rose/25"
        />
        <label htmlFor="track-email" className="mt-4 block text-sm font-semibold">
          Email used on the order
        </label>
        <input
          id="track-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="mt-1.5 block w-full rounded-xl border border-line px-3 py-2.5 text-sm focus:border-rose focus:outline-none focus:ring-2 focus:ring-rose/25"
        />
        <button
          type="submit"
          disabled={pending}
          className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-rose px-5 font-semibold text-white hover:bg-rose-dark disabled:opacity-60"
        >
          {pending ? "Looking…" : "Find my order"}
        </button>

        {state && !state.ok && (
          <p role="alert" className="mt-4 rounded-2xl bg-rose-soft px-4 py-3 text-sm font-medium text-rose-dark">
            {state.message}
          </p>
        )}
      </form>

      {state?.ok && (
        <section aria-live="polite" className="mt-4 rounded-[var(--radius-card)] bg-white p-6 ring-1 ring-line">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted">Order</p>
              <p className="mt-0.5 font-mono text-lg font-semibold">{state.order.reference}</p>
            </div>
            <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold", statusTone[state.order.status as OrderStatus])}>
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {statusLabel[state.order.status as OrderStatus] ?? state.order.status}
            </span>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-muted">Items</dt>
              <dd className="font-semibold">{state.order.itemCount}</dd>
            </div>
            <div>
              <dt className="text-muted">Total</dt>
              <dd className="font-semibold">{formatPrice(state.order.total)}</dd>
            </div>
            <div>
              <dt className="text-muted">Placed</dt>
              <dd className="font-semibold">{formatDate(state.order.placed, "medium")}</dd>
            </div>
            <div>
              <dt className="text-muted">Proof of payment</dt>
              <dd className="inline-flex items-center gap-1 font-semibold">
                {state.order.hasProof ? <CheckCircle2 className="h-3.5 w-3.5 text-sage" aria-hidden="true" /> : null}
                {state.order.hasProof ? "Received" : "Not yet"}
              </dd>
            </div>
          </dl>
          {!state.order.courierQuoted && <p className="mt-3 text-xs text-muted">Courier is still to be quoted.</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/pay/${state.order.reference}`} className="inline-flex min-h-10 items-center rounded-full bg-ink px-4 text-sm font-semibold text-white hover:bg-rose-dark">
              Open order &amp; pay
            </Link>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-semibold hover:border-rose hover:text-rose"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> Ask a person
            </a>
          </div>
        </section>
      )}
    </div>
  );
}
