"use server";

import { research } from "./research";
import { askWithModel, type Turn } from "./model";
import { GREETING } from "./kb";
import { lookupOrder } from "@/lib/orders/actions";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";

export type Reply = {
  text: string[];
  products?: {
    slug: string;
    name: string;
    price: number;
    priceConfirmed: boolean;
    summary: string;
    image: string;
    stock: number | null;
    available: boolean;
  }[];
  chips?: string[];
  /** Set when Flutter needs the reference + email before it can answer. */
  askFor?: "order";
};

const money = (n: number) => `R${n}`;

/**
 * One question in, one grounded answer out.
 *
 * Everything here is derived from the shop: real prices, real stock, real order records.
 * If it doesn't know, it says so and offers a human — it never invents a delivery date,
 * a price, or a promise the owner hasn't made.
 */
export async function askFlutter(message: string, history: Turn[] = []): Promise<Reply> {
  const q = typeof message === "string" ? message.trim().slice(0, 600) : "";
  if (!q) return { text: [GREETING], chips: ["How do I pay?", "Delivery & courier", "Where's my order?"] };

  // A public model endpoint is a budget and a spam target. Throttle per IP before any
  // provider is called, and answer kindly when the budget is gone.
  const ip = await clientIp();
  const minute = await rateLimit("assistant", ip, 20, 10 * 60);
  const hour = await rateLimit("assistant-hour", ip, 60, 60 * 60);
  if (!minute.ok || !hour.ok) {
    return {
      text: ["I've been answering a lot just now — give me a few minutes, or tap WhatsApp and a person will help straight away."],
      chips: ["Talk to a person", "How do I pay?"],
    };
  }

  const lower = q.toLowerCase();

  // Keep order identifiers, lookup results and payment links out of provider messages.
  const privateData = /baw-[a-z0-9-]+|@|\/pay\/|(?:\+?27|0)(?:[ .()-]*\d){9}/i;
  const orderQuestion = /\b(track|status|reference)\b|where.*(?:order|parcel|stuff)/.test(lower);
  if (privateData.test(q) || orderQuestion) {
    return {
      text: ["Use your order number and the email from your confirmation to check the status."],
      askFor: "order",
    };
  }

  const safeHistory = (Array.isArray(history) ? history.slice(-6) : []).filter((turn) =>
    turn && typeof turn.content === "string" && !privateData.test(turn.content),
  );
  const modelled = await askWithModel(q, safeHistory);
  if (modelled) return modelled;

  // 2. retrieve against the actual catalogue
  const { topic, hits, budget } = await research(q);

  if (hits.length > 0) {
    const cheapest = hits[0];
    const lead =
      budget !== null
        ? `Under ${money(budget)} — here's what fits:`
        : hits.length === 1
          ? "This is the one you're after:"
          : "These are the closest matches:";
    return {
      text: [
        lead,
        cheapest.stock === 0 ? "Heads up: one of these is out of stock at the moment, so it'd be made to order." : "",
      ].filter(Boolean),
      products: hits,
      chips: ["How do I pay?", "Delivery & courier", "Can you make it custom?"],
    };
  }

  if (budget !== null) {
    const products = await research(""); // all products, unfiltered
    const affordable = products.hits.filter((h) => h.price <= budget);
    return {
      text: [
        affordable.length
          ? `Nothing matched that exactly, but these are all under ${money(budget)}:`
          : `Nothing in the shop is under ${money(budget)} yet — the smallest pieces start at R${Math.min(...products.hits.map((h) => h.price)) || 15}.`,
      ],
      products: affordable.slice(0, 3),
      chips: ["What's new?", "Bulk & gifting", "Talk to a person"],
    };
  }

  // 3. known topic
  if (topic) {
    return { text: topic.answer, chips: ["Where's my order?", "How do I pay?", "Delivery & courier"] };
  }

  // 3b. "something for a guy", "a gift for my sister" — no exact match, but obviously shopping.
  const shoppingIntent = /\b(gift|present|him|her|guy|man|boy|girl|woman|sister|brother|friend|mom|dad|mum|mother|father|birthday|christmas|anniversary|wedding|bridesmaid)\b/i.test(q);
  if (shoppingIntent) {
    const all = await research("");
    return {
      text: [
        "I haven't got an exact match for that, but here's what people usually pick — tell me a little more and I'll narrow it down (budget, colour, or who it's for).",
      ],
      products: all.hits.slice(0, 3),
      chips: ["Gift under R20", "Personalised", "Bulk & gifting", "Talk to a person"],
    };
  }

  // 4. honest unknown
  return {
    text: [
      "I don't want to guess about that one — I'd rather be useful than wrong.",
      "Ask me about a piece (I can search the whole shop), paying, delivery, sizing, bulk orders or where your order is. Anything else, a real person is one tap away on WhatsApp.",
    ],
    chips: ["What do you sell?", "How do I pay?", "Delivery & courier", "Talk to a person"],
  };
}

/** Order lookup, exposed to the client. */
export async function findOrder(reference: string, email: string) {
  return lookupOrder(reference, email);
}
