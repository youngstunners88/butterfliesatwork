"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * Route-level error boundary. Catches render errors and failed server-action transport
 * (e.g. submitting while offline) so the visitor gets a designed recovery path instead of
 * React's default crash screen. Form input is preserved by the offline outbox wrapper.
 */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Log the digest only; never print raw error details that could contain internals.
    console.error("[baw] route error", error?.digest ?? error?.name);
  }, [error]);

  const offline = typeof navigator !== "undefined" && !navigator.onLine;

  return (
    <div className="wash-warm grain relative min-h-[70vh]">
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="rounded-[var(--radius-card)] bg-white p-7 text-center ring-1 ring-line">
          <h1 className="text-2xl font-semibold">{offline ? "You’re offline" : "Something went wrong"}</h1>
          <p className="mt-2 text-muted">
            {offline
              ? "We couldn’t reach the shop because there’s no connection. Your basket is saved on this device — try again once you’re back online."
              : "That didn’t load properly. Please try again — if it keeps happening, message us on WhatsApp and we’ll help."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-11 items-center rounded-full bg-rose px-5 font-semibold text-white hover:bg-rose-dark"
            >
              Try again
            </button>
            <Link href="/" className="inline-flex min-h-11 items-center rounded-full border border-line px-5 font-semibold hover:border-rose hover:text-rose">
              Back to the shop
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
