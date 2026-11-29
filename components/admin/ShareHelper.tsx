"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Builds a ready-to-paste caption for a piece. Nothing is posted anywhere:
 * the owner copies it and pastes into Instagram / TikTok / Facebook themselves.
 */
const PIECES = [
  { name: "Cellphone Charm", price: 20, slug: "cellphone-charm", tag: "phonecharm" },
  { name: "Phone Charm & Earrings", price: 30, slug: "phone-charm-earrings", tag: "matching set" },
  { name: "Bible Bookmark", price: 30, slug: "bible-bookmark", tag: "bookmark" },
  { name: "Adjustable Bracelet", price: 30, slug: "adjustable-bracelet", tag: "bracelet" },
  { name: "Butterfly Stretch Bracelet", price: 15, slug: "stretch-bracelet", tag: "bracelet" },
  { name: "Beaded Drop Earrings", price: 15, slug: "beaded-earrings", tag: "earrings" },
  { name: "Smiley Cord Bracelet", price: 30, slug: "cord-charm-bracelet", tag: "bracelet" },
];

export function ShareHelper() {
  const [slug, setSlug] = useState(PIECES[0].slug);
  const [copied, setCopied] = useState(false);
  const piece = PIECES.find((p) => p.slug === slug) ?? PIECES[0];

  const caption = `${piece.name} — handmade, one at a time. R${piece.price} 🦋

Beaded by hand in Johannesburg, couriered anywhere in South Africa.
Order it here: https://butterflies-at-work.netlify.app/shop/${piece.slug}

#butterfliesatwork #handmade #beaded #jewellery #${piece.tag.replace(/\s+/g, "")} #southafrica #joburg #giftideas`;

  return (
    <div className="mt-3">
      <label className="block text-xs font-semibold uppercase tracking-wider text-muted" htmlFor="share-piece">
        Piece
      </label>
      <select
        id="share-piece"
        value={slug}
        onChange={(e) => setSlug(e.target.value)}
        className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm sm:w-80"
      >
        {PIECES.map((p) => (
          <option key={p.slug} value={p.slug}>
            {p.name} — R{p.price}
          </option>
        ))}
      </select>

      <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-white p-3 text-xs leading-relaxed ring-1 ring-line">{caption}</pre>

      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(caption);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1600);
          } catch {
            /* clipboard blocked — the text is selectable above */
          }
        }}
        className={cn(
          "mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold",
          copied ? "bg-sage text-white" : "bg-ink text-white hover:bg-rose-dark",
        )}
      >
        {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
        {copied ? "Copied" : "Copy caption"}
      </button>
    </div>
  );
}
