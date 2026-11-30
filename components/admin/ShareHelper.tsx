"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn, siteUrl } from "@/lib/utils";

/**
 * Builds a ready-to-paste caption for a piece. Nothing is posted anywhere:
 * the owner copies it and pastes into Instagram / TikTok / Facebook themselves.
 */
export type SharePiece = { slug: string; name: string; price: number; collection?: string };

export function ShareHelper({ pieces }: { pieces: SharePiece[] }) {
  const [slug, setSlug] = useState(pieces[0]?.slug ?? "");
  const [copied, setCopied] = useState(false);
  const piece = pieces.find((p) => p.slug === slug) ?? pieces[0];

  if (!piece) return <p className="mt-3 text-sm text-muted">Add an available piece with a confirmed price first.</p>;

  const tag = (piece.collection || "handmade").replace(/\s+/g, "");
  const caption = `${piece.name} — handmade, one at a time. R${piece.price} 🦋

Beaded by hand in Johannesburg, couriered anywhere in South Africa.
Order it here: ${siteUrl}/shop/${piece.slug}

#butterfliesatwork #handmade #beaded #jewellery #${tag} #southafrica #joburg #giftideas`;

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
        {pieces.map((p) => (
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
