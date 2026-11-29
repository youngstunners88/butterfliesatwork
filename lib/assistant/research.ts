import "server-only";
import { getProducts } from "@/lib/content";
import { findTopic, type Topic } from "./kb";

/**
 * Flutter's "research": retrieval over the shop's own catalogue.
 *
 * No model, no API key, nothing invented. It scores real products against the words the
 * customer used and returns the ones that actually match, with the real price and stock.
 * That is enough to answer "something under R20 for a gift", "do you have butterfly
 * earrings" or "what's in the lime set" truthfully.
 */
export type ProductHit = {
  slug: string;
  name: string;
  price: number;
  priceConfirmed: boolean;
  summary: string;
  image: string;
  stock: number | null;
  available: boolean;
};

const STOP = new Set(
  "a an the and or do you have has any for me my i is it to of in on with what which how much cost price please want need looking something can could would there are your".split(" "),
);

const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));

/** Pull a budget out of "under R20", "less than 30", "cheaper than 15". */
export function parseBudget(input: string): number | null {
  const m = input.match(/(?:under|below|less than|cheaper than|up to|max|budget(?: of)?)\s*r?\s?(\d{1,4})/i);
  return m ? Number(m[1]) : null;
}

export async function research(input: string): Promise<{ topic: Topic | null; hits: ProductHit[]; budget: number | null }> {
  const budget = parseBudget(input);
  const q = words(input);
  const products = await getProducts("beaded");

  const scored = products
    .map((p) => {
      const haystack = `${p.name} ${p.collection} ${p.summary} ${p.details} ${p.options.map((o) => o.values.join(" ")).join(" ")}`.toLowerCase();
      let score = 0;
      for (const w of q) {
        if (haystack.includes(w)) score += w.length > 5 ? 3 : 2;
        // a word in the name is worth much more than one buried in the description
        if (p.name.toLowerCase().includes(w)) score += 4;
      }
      if (budget !== null && p.price <= budget) score += 1;
      if (!p.available) score -= 6;
      return { p, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  const hits = (budget !== null ? scored.filter((s) => s.p.price <= budget) : scored)
    .slice(0, 3)
    .map(({ p }) => ({
      slug: p.slug,
      name: p.name,
      price: p.price,
      priceConfirmed: p.priceConfirmed,
      summary: p.summary,
      image: p.images[0]?.src ?? "",
      stock: p.stock,
      available: p.available,
    }));

  return { topic: findTopic(input), hits, budget };
}
