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
      "When you place an order you get an order number like BAW-261129-A7F3K9. Use that exact number as your payment reference, and pay the amount shown on your payment page.",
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
    id: "shipping-time",
    chip: "How long will it take?",
    match: ["how long", "how many days", "when will it arrive", "lead time", "turnaround", "delivery time", "courier time"],
    answer: [
      "Most pieces are made to order, and handmaking is the slow part — usually a few days depending on what you've chosen and how busy the bead table is.",
      "Once it's made, the courier is typically 1–3 working days within Gauteng and 2–5 to the rest of South Africa.",
      "Your order page shows the real stage it's at, and you'll get a waybill number the moment it's handed over.",
    ],
  },
  {
    id: "care",
    chip: "How do I look after it?",
    match: ["care", "clean", "wash", "tarnish", "broken already", "keep it nice", "last"],
    answer: [
      "Keep beaded pieces away from perfume, chlorine, hairspray and long showers — that's what dulls the finish.",
      "Wipe with a soft dry cloth and store them flat, not tangled in a jewellery box.",
      "Cord and elastic stretch over years, not months. If something does give way, message us with a photo: repairs are usually quick and cheap.",
    ],
  },
  {
    id: "gift",
    chip: "Is it gift-ready?",
    match: ["gift", "present", "wrap", "wrapped", "birthday", "christmas", "note", "card"],
    answer: [
      "Every order goes out in a small bag with a card, so it's ready to hand over as a gift.",
      "If you'd like the note written out — 'Happy birthday, Naledi' — put it in the order notes and we'll write it by hand.",
      "For a gift sent straight to someone else, put their address in as the delivery address and tell us in the notes not to include the price.",
    ],
  },
  {
    id: "stock",
    chip: "Is it in stock?",
    match: ["in stock", "sold out", "available", "back in", "out of stock", "restock"],
    answer: [
      "Each piece says whether it's ready or made to order. If something sold out, ask me and I'll tell you the honest position.",
      "Most of what you see is made to order, which simply means it's made for you after you order — not that you'll wait weeks.",
    ],
  },
  {
    id: "payment-methods",
    chip: "Which payment do you take?",
    match: ["eft", "bank transfer", "card", "credit card", "paypal", "cash", "snapscan", "yos", "payfast", "instant eft"],
    answer: [
      "Right now: EFT into the business account, or PayShap if we've sent you that ID.",
      "No card details are ever typed on this site — that's deliberate, so there's nothing here for anyone to steal.",
      "You'll get a reference and a QR code at checkout. Scan it and the payment page opens on your phone, ready to copy into your banking app.",
    ],
  },
  {
    id: "custom-name",
    chip: "Can you put a name on it?",
    match: ["name on", "letter beads", "spell", "personalised", "personalized", "initials", "monogram"],
    answer: [
      "Yes — letter beads are one of the most requested things. Names, initials, a short word, a scripture.",
      "Keep it to about 8 characters for a bracelet or bookmark; longer gets heavy and awkward to wear.",
      "Tell us the exact spelling in the order notes. We don't guess spelling.",
    ],
  },
  {
    id: "schools",
    chip: "Do you do school or church orders?",
    match: ["school", "church", "youth", "fundraiser", "group order", "class"],
    answer: [
      "We do, and they're some of our favourite orders — matching sets for a youth group, bookmarks for a class, gifts for a church event.",
      "Send the quantity and the date you need them by. Handmaking takes time, so two weeks' notice is realistic and one week is tight.",
      "Bulk pricing is worked out per order; message us and we'll quote properly.",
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
