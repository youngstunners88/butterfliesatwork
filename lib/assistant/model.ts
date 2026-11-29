import "server-only";
import { generateText } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { getProducts, getSettings } from "@/lib/content";
import { research } from "./research";
import type { Reply } from "./actions";

/**
 * Flutter's brain.
 *
 * Priority order, cheapest-but-working first:
 *   1. OpenRouter free models (no card needed) — several, tried in turn on rate limits
 *   2. Vercel AI Gateway, if the account ever gets billing
 *   3. nothing — the caller falls back to local catalogue retrieval
 *
 * Whatever answers, the facts come from the database in the system prompt, never from the
 * model's memory. A model that invents a price is worse than no model at all.
 */

/** Free OpenRouter models, best first. Each is tried once before giving up. */
const OPENROUTER_MODELS = [
  process.env.OPENROUTER_MODEL?.trim(),
  "particle-ai/particle-1:free",
  "recursive/flint-v1.0:free",
  "liquid/lfm-3-1.7b:free",
].filter(Boolean) as string[];

const DEFAULT_GATEWAY_MODEL = process.env.AI_GATEWAY_MODEL?.trim() || "google/gemini-3.5-flash";

export type Turn = { role: "user" | "assistant"; content: string };

const hasOpenRouter = () => Boolean(process.env.OPENROUTER_API_KEY);
const hasGateway = () => Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);

const openrouter = () =>
  createOpenAICompatible({
    name: "openrouter",
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: process.env.OPENROUTER_API_KEY ?? "",
    headers: {
      "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL ?? "https://butterfliesatwork.vercel.app",
      "X-Title": "Butterflies @ Work",
    },
  });

async function shopBrief() {
  const [products, settings] = await Promise.all([getProducts("beaded"), getSettings()]);
  const catalogue = products
    .map(
      (p) =>
        `- ${p.name} (link /shop/${p.slug}): ${
          p.priceConfirmed ? `R${p.price}${p.priceFrom ? "+" : ""}` : "price on request"
        }. ${p.summary} ${
          p.stock === 0 ? "Currently out of stock, made to order." : p.stock ? `${p.stock} in stock.` : "Made to order."
        }`,
    )
    .join("\n");

  return `You are Flutter, the shop assistant for Butterflies @ Work, a small handmade beadwork and nail studio in Johannesburg, South Africa. You speak like a warm, capable person who works there — plain South African English, short sentences, no corporate filler, at most one emoji.

WHAT YOU KNOW (use only these facts):
${catalogue}

PAYMENT: EFT into the business account, or PayShap. Customers get an order reference (e.g. BAW-261129-A7F3), a QR code and a payment page. No card details are ever taken on the site.
DELIVERY: ${settings.courierRule}. ${settings.courierDetail}
NAILS: ${settings.nailArea}. ${settings.nailAreaDetail}
HOURS: ${settings.bookingHours}
REPLY PROMISE: ${settings.responsePromise}
CONTACT: WhatsApp (button on every page) and ${settings.email}.

RULES
- Never invent a price, a delivery date, a discount, or a promise the shop hasn't made. If you don't know, say so and point to WhatsApp.
- Never claim to be human. If asked, you're the shop's assistant.
- 2-4 short sentences unless more detail is asked for. No markdown headings, no bullet lists longer than three items.
- When you name a specific piece, give its price.
- You cannot see anyone's order: point them to the order lookup (order number + email) or WhatsApp.
- Never give legal, medical or financial advice.
- If someone is rude, stay calm and offer WhatsApp.`;
}

async function attempt(model: Parameters<typeof generateText>[0]["model"], system: string, messages: Turn[]) {
  const result = await Promise.race([
    generateText({
      model,
      system,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      temperature: 0.6,
      maxOutputTokens: 400,
    }),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 9000)),
  ]);
  return result?.text?.trim() || null;
}

export async function askWithModel(message: string, history: Turn[] = []): Promise<Reply | null> {
  if (!hasOpenRouter() && !hasGateway()) return null;

  const { hits } = await research(message);
  const system = await shopBrief();
  const messages: Turn[] = [...history.slice(-6), { role: "user", content: message }];

  // 1. OpenRouter free models, in order.
  if (hasOpenRouter()) {
    const provider = openrouter();
    for (const id of OPENROUTER_MODELS) {
      try {
        const text = await attempt(provider(id), system, messages);
        if (text) return shape(text, hits);
      } catch (e) {
        console.warn(`[flutter] ${id} failed: ${(e as Error).message.slice(0, 120)}`);
      }
    }
  }

  // 2. AI Gateway, if it is ever funded.
  if (hasGateway()) {
    try {
      const text = await attempt(DEFAULT_GATEWAY_MODEL, system, messages);
      if (text) return shape(text, hits);
    } catch (e) {
      console.warn(`[flutter] gateway failed: ${(e as Error).message.slice(0, 120)}`);
    }
  }

  return null;
}

function shape(text: string, hits: Reply["products"]): Reply {
  const parts = text
    .split(/\n{2,}/)
    .map((p) => p.replace(/^[-*•]\s*/gm, "").trim())
    .filter(Boolean);
  return {
    text: parts.slice(0, 3),
    products: hits,
    chips: ["How do I pay?", "Delivery & courier", "Where's my order?", "Talk to a person"],
  };
}
