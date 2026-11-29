/**
 * What the butterfly assistant knows.
 *
 * Deliberately a small, honest knowledge base rather than a model that might invent
 * a delivery date: every answer here is something the shop can actually stand behind,
 * and anything it doesn't know hands over to WhatsApp.
 */

export type Topic = {
  id: string;
  /** Shown as a quick-reply chip. */
  chip: string;
  /** Lowercase keywords. Longer phrases score more. */
  match: string[];
  answer: string[];
};

export const TOPICS: Topic[] = [
  {
    id: "pay",
    chip: "How do I pay?",
    match: ["pay", "payment", "eft", "bank", "transfer", "qr", "scan", "reference", "card", "visa", "payfast"],
    answer: [
      "You pay by EFT (a normal bank transfer) into our business account — no card details are ever typed on this site.",
      "When you place an order you get an order number like BAW-261129-A7F3. Use that exact number as your payment reference, and pay the amount shown on your payment page.",
      "There's a QR code on that page too: point your phone camera at it and the page opens on your phone, ready to copy the details into your banking app.",
      "Once you've paid, upload a screenshot of the proof on the same page. We check the bank, mark it paid, and start making.",
    ],
  },
  {
    id: "delivery",
    chip: "Delivery & courier",
    match: ["deliver", "delivery", "courier", "ship", "shipping", "postage", "post", "arrive", "when will", "how long"],
    answer: [
      "Every piece is couriered anywhere in South Africa.",
      "Courier is quoted separately and paid by you — we confirm the exact amount before anything is sent, so there are no surprises.",
      "Making time depends on the piece (most are made to order). Your order page shows the current stage.",
    ],
  },
  {
    id: "order-status",
    chip: "Where's my order?",
    match: ["order status", "where is my order", "track", "tracking", "my order", "status"],
    answer: [
      "I can look that up — tap 'Check an order' below and give me your order number and the email you used.",
      "You can also open your payment page directly: it's the link in your confirmation email.",
    ],
  },
  {
    id: "custom",
    chip: "Can you make something custom?",
    match: ["custom", "personalise", "personalize", "bespoke", "my own", "name", "design my", "bedazzle", "rhinestone", "phone case"],
    answer: [
      "Yes — that's the heart of the studio. Bedazzled phone cases, name pieces, colours matched to an outfit, gifts for a specific person.",
      "Tell us what you're imagining and roughly when you need it. We'll come back with what's possible and what it costs before you commit to anything.",
    ],
  },
  {
    id: "nails",
    chip: "Book nails",
    match: ["nails", "nail", "gel", "acrylic", "manicure", "appointment", "book"],
    answer: [
      "Nail services run in Johannesburg and the surrounding areas only.",
      "You can request a date and a time window on the booking page — we confirm the slot personally before it's yours.",
    ],
  },
  {
    id: "size",
    chip: "Will it fit?",
    match: ["size", "fit", "wrist", "small", "large", "measure", "too tight", "loose"],
    answer: [
      "The adjustable bracelets use a sliding knot, so one size fits most wrists — tighten or loosen it as you like.",
      "Stretch bracelets are strung on elastic and slip on. If you have a very small or very large wrist, mention it in your order notes and we'll size it for you at no extra cost.",
    ],
  },
  {
    id: "returns",
    chip: "Returns & problems",
    match: ["return", "refund", "broken", "damaged", "wrong", "faulty", "problem", "complaint", "exchange"],
    answer: [
      "If something arrives damaged or isn't what you ordered, tell us within 7 days and we'll make it right — a repair, a replacement, or a refund.",
      "Because most pieces are made to order, we can't take back a piece that's simply changed your mind, but message us anyway; we'd rather sort something out than leave you unhappy.",
      "Send a photo of the problem on WhatsApp and we'll reply the same working day.",
    ],
  },
  {
    id: "wholesale",
    chip: "Bulk / gifting",
    match: ["bulk", "wholesale", "gift", "gifts", "party", "wedding", "bridesmaid", "corporate", "school", "event", "order many"],
    answer: [
      "We love a bulk order — gifting, weddings, church groups, small businesses.",
      "Message us with the quantity, colours and the date you need them by, and we'll quote you properly. Handmade takes time, so the earlier the better.",
    ],
  },
  {
    id: "contact",
    chip: "Talk to a person",
    match: ["human", "person", "someone", "call", "phone", "email", "contact", "whatsapp", "help me"],
    answer: [
      "Of course — WhatsApp is the fastest way to reach us, and a real person answers within a business day.",
      "Tap the green button below and your message comes straight to us.",
    ],
  },
];

export type Match = { topic: Topic; score: number };

/** Simple, predictable keyword scoring. No model, no hallucinated promises. */
export function findTopic(input: string): Topic | null {
  const q = input.toLowerCase();
  let best: Match | null = null;
  for (const topic of TOPICS) {
    let score = 0;
    for (const k of topic.match) {
      if (q.includes(k)) score += k.split(" ").length * 2 + k.length / 12;
    }
    if (score > 0 && (!best || score > best.score)) best = { topic, score };
  }
  return best?.topic ?? null;
}

export const GREETING =
  "Hi, I'm Flutter — the little butterfly who looks after this shop. Ask me about paying, delivery, sizing, or where your order is.";
