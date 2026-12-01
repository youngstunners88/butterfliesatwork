import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Container } from "@/components/ui";

export const metadata: Metadata = { title: "You’re offline", robots: { index: false, follow: false } };

/**
 * Shown by the service worker when a page isn’t cached and there’s no connection.
 * The catalogue, basket and any enquiry you already started are kept on this device.
 */
export default function OfflinePage() {
  return (
    <div className="wash-warm grain relative min-h-[70vh]">
      <Container className="relative py-16">
        <div className="mx-auto max-w-lg rounded-[var(--radius-card)] bg-white p-7 text-center ring-1 ring-line">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-rose-soft text-rose">
            <WifiOff className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-2xl font-semibold">You’re offline</h1>
          <p className="mt-2 text-muted">
            No internet or mobile data right now. Pages you’ve already opened are still here, and your basket is
            saved on this device. Anything you send while offline is kept safely and goes out automatically the
            moment you reconnect.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/shop" className="inline-flex min-h-11 items-center rounded-full bg-rose px-5 font-semibold text-white hover:bg-rose-dark">
              Browse the catalogue
            </Link>
            <Link href="/cart" className="inline-flex min-h-11 items-center rounded-full border border-line px-5 font-semibold hover:border-rose hover:text-rose">
              View your basket
            </Link>
          </div>
          <p className="mt-5 text-sm text-muted">
            Need a person? WhatsApp us once you’re back online — the button is at the bottom of every page.
          </p>
        </div>
      </Container>
    </div>
  );
}
