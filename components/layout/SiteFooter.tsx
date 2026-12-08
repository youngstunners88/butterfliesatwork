import Link from "next/link";
import { MapPin, Truck } from "lucide-react";
import { ButterflyMark } from "@/components/brand/ButterflyMark";
import type { Settings } from "@/lib/content/schema";
import { formatOpeningHours } from "@/lib/hours";
import { ContactBlock } from "./ContactBlock";
import { NAV } from "./nav";

export function SiteFooter({ settings }: { settings: Settings }) {
  return (
    <footer className="mt-24 border-t border-line bg-surface pb-28 md:pb-10">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.4fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <ButterflyMark className="h-10 w-auto" />
            <span className="text-lg font-semibold">{settings.businessName}</span>
          </div>
          <p className="mt-3 max-w-sm text-muted">{settings.tagline}</p>
          <ul className="mt-6 space-y-2.5" aria-label="Service areas">
            <li className="flex gap-2.5">
              <MapPin className="mt-1 h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
              <span><strong className="font-semibold">Nails:</strong> Johannesburg &amp; surrounds only</span>
            </li>
            <li className="flex gap-2.5">
              <Truck className="mt-1 h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
              <span><strong className="font-semibold">Products:</strong> couriered across South Africa. Courier cost is separate, paid by you</span>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="font-sans text-sm font-semibold uppercase tracking-[0.14em] text-gold-text">Get in touch</h2>
          <div className="mt-3">
            <ContactBlock settings={settings} />
          </div>
          <p className="mt-3 text-sm text-muted">{settings.responsePromise}</p>
          <p className="mt-1 text-sm text-muted">{formatOpeningHours(settings.openingHours)}</p>
        </div>
      </div>
      <div className="mx-auto max-w-6xl border-t border-line px-5 pt-6 sm:px-8">
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {NAV.map((n) => (
              <li key={n.href}><Link href={n.href} className="inline-flex min-h-11 items-center text-sm text-muted hover:text-rose">{n.label}</Link></li>
            ))}
            <li><Link href="/track" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-rose">Track an order</Link></li>
            <li><Link href="/privacy" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-rose">Privacy (POPIA)</Link></li>
            <li><Link href="/terms" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-rose">Terms</Link></li>
            <li><Link href="/security" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-rose">Security</Link></li>
          </ul>
        </nav>
        <p className="mt-2 text-sm text-muted">
          © {new Date().getFullYear()}{" "}
          <Link href="/office" className="hover:text-rose" aria-label="Open the back office">
            {settings.businessName}
          </Link>
        </p>
      </div>
    </footer>
  );
}
