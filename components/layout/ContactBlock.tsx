import { Mail, MessageCircle } from "lucide-react";
import type { Settings } from "@/lib/content/schema";
import { cn, whatsappHref } from "@/lib/utils";

/**
 * The one contact block: WhatsApp, email and any socials the owner has filled in, all from settings.json.
 * Used in the footer ("plain") and on About & Contact ("cards"). Empty socials are simply not shown.
 */
export function ContactBlock({ settings, variant = "plain", message }: { settings: Settings; variant?: "plain" | "cards"; message?: string }) {
  const socials = (
    [
      ["Instagram", settings.instagram],
      ["Facebook", settings.facebook],
      ["TikTok", settings.tiktok],
    ] as const
  ).filter(([, url]) => url);
  const item = variant === "cards"
    ? "flex min-h-14 items-center gap-3 rounded-2xl bg-white p-4 font-semibold shadow-[var(--shadow-soft)] hover:text-rose"
    : "inline-flex min-h-11 items-center gap-2.5 text-ink hover:text-rose";
  return (
    <ul className={cn(variant === "cards" ? "space-y-3" : "space-y-1")}>
      <li>
        <a className={item} href={whatsappHref(settings, message)} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="h-5 w-5 shrink-0 text-[#1F7A4D]" aria-hidden="true" /> WhatsApp us
        </a>
      </li>
      <li>
        <a className={cn(item, "break-all")} href={`mailto:${settings.email}`}>
          <Mail className="h-5 w-5 shrink-0 text-rose" aria-hidden="true" /> {settings.email}
        </a>
      </li>
      {socials.map(([label, url]) => (
        <li key={label}>
          <a className={item} href={url} target="_blank" rel="noopener noreferrer">{label}</a>
        </li>
      ))}
    </ul>
  );
}
