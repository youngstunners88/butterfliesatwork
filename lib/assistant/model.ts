import "server-only";
import { generateText } from "ai";
import { getProducts, getSettings } from "@/lib/content";
import { research } from "./research";
import type { Reply } from "./actions";

/**
 * Flutter's brain.
 *
 * A real model behind the assistant, but chained to the shop: every price, delivery rule
 * and piece in the system prompt comes from the database, never from the model's memory.
 * If the gateway is unavailable (no key, no credits, timeout) we fall back to the local
 * retrieval answer, so the assistant degrades instead of breaking.
 */
const DEFAULT_MODEL = "google/gemini-3.5-flash";

const modelId = () => process.env.AI_GATEWAY_MODEL?.trim() || DEFAULT_MODEL;

/** Present when the deployment can talk to AI Gateway (API key or Vercel OIDC). */
const configured = () => Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);

export type Turn = { role: "user" | "assistant"; content: string };

async function shopBrief() {
  const [products, settings] = await Promise.all([getProducts("beaded"), getSettings()]);
  const catalogue = products
    .map(
      (p) =>
        `- ${p.name} (link /shop/${p.slug}): ${
          p.priceConfirmed ? `R${p.price}${p.priceFrom ? "+" : ""}` : "price on request"
        }. ${p.summary} ${p.stock === 0 ? "Currently out of stock, made to order." : p.stock ? `${p.stock} in stock.` : "Made to order."}`,
    )
    .join("\n");

  return `You are Flutter, the shop assistant for Butterflies @ Work, a small handmade beadwork and nail studio in Johannesburg, South Africa. You speak like a warm, capable person who works there — plain South African English, short sentences, no corporate filler, no emoji spam.

WHAT YOU KNOW (only use these facts):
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
- Keep answers to 2–4 short sentences unless the customer asks for detail.
- When you mention a specific piece, include its price and link.
- If someone asks about their own order, tell them to use the order lookup (order number + email) or WhatsApp — you cannot see their order.
- Never give legal, medical or financial advice.
- If a message is abusive, stay calm and offer WhatsApp.`;
}

export async function askWithModel(message: string, history: Turn[] = []): Promise<Reply | null> {
  if (!configured()) return null;

  const { hits } = await research(message);
  const brief = await shopBrief();

  const messages = [
    ...history.slice(-6).map((t) => ({ role: t.role, content: t.content })),
    { role: "user" as const, content: message },
  ];

  try {
    const result = await Promise.race([
      generateText({
        model: modelId(),
        system: brief,
        messages,
        temperature: 0.6,
        maxOutputTokens: 320,
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 12_000)),
    ]);

    if (!result) {
      console.warn("[flutter] model timed out, falling back to retrieval");
      return null;
    }

    const text = result.text.trim();
    if (!text) return null;

    // Split into paragraphs so the bubble reads well; keep the card list from retrieval.
    const parts = text
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    return {
      text: parts,
      products: hits,
      chips: ["How do I pay?", "Delivery & courier", "Where's my order?", "Talk to a person"],
    };
  } catch (e) {
    console.error("[flutter] model call failed:", (e as Error).message);
    return null;
  }
}
