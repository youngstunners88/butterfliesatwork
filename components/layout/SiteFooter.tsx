import Link from "next/link";
import { MapPin, Mail, Truck } from "lucide-react";
import { ButterflyMark } from "@/components/brand/ButterflyMark";
import type { Settings } from "@/lib/content/schema";
import { whatsappLink } from "@/lib/utils";
import { NAV } from "./nav";

export function SiteFooter({ settings }: { settings: Settings }) {
  const socials = [
    ["Instagram", settings.instagram],
    ["Facebook", settings.facebook],
    ["TikTok", settings.tiktok],
  ].filter(([, url]) => url);
  return (
    <footer className="mt-24 border-t border-line bg-surface pb-28 md:pb-10">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.3fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <ButterflyMark className="h-9 w-9" />
            <span className="text-lg font-semibold">{settings.businessName}</span>
          </div>
          <p className="mt-3 max-w-xs text-muted">{settings.tagline}</p>
          <ul className="mt-6 space-y-3 text-sm" aria-label="Service areas">
            <li className="flex gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
              <span><strong className="font-semibold">Nails:</strong> Johannesburg &amp; surrounds only</span>
            </li>
            <li className="flex gap-2.5">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
              <span><strong className="font-semibold">Products:</strong> shipped across South Africa. Courier cost is separate and paid by the customer</span>
            </li>
          </ul>
        </div>
        <nav aria-label="Footer">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-gold-text">Explore</h2>
          <ul className="mt-4 space-y-2.5">
            {NAV.map((n) => (
              <li key={n.href}><Link href={n.href} className="text-muted hover:text-rose">{n.label}</Link></li>
            ))}
          </ul>
        </nav>
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-gold-text">Get in touch</h2>
          <ul className="mt-4 space-y-2.5">
            <li><a className="text-muted hover:text-rose" href={whatsappLink(settings.whatsapp)} target="_blank" rel="noopener noreferrer">WhatsApp us</a></li>
            <li><a className="inline-flex items-center gap-2 text-muted hover:text-rose" href={`mailto:${settings.email}`}><Mail className="h-4 w-4" aria-hidden="true" />{settings.email}</a></li>
            {socials.map(([label, url]) => (
              <li key={label}><a className="text-muted hover:text-rose" href={url} target="_blank" rel="noopener noreferrer">{label}</a></li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-muted">{settings.responsePromise}</p>
        </div>
      </div>
      <div className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-2 px-5 text-sm text-muted sm:px-8">
        <span>© {new Date().getFullYear()} {settings.businessName}</span>
        <Link href="/privacy" className="hover:text-rose">Privacy (POPIA)</Link>
      </div>
    </footer>
  );
}
