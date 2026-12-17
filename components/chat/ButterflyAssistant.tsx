"use client";

import { SafeImage as Image } from "@/components/SafeImage";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, MessageCircle, Send, X } from "lucide-react";
import { GREETING } from "@/lib/assistant/kb";
import { askFlutter, findOrder, type Reply } from "@/lib/assistant/actions";
import { cn, formatPrice, whatsappHref } from "@/lib/utils";

type Msg = { id: number; from: "bot" | "you"; text: string[]; products?: Reply["products"]; chips?: string[] };

type Contact = { whatsapp: string; whatsappLink: string };

const STATUS_TEXT: Record<string, string> = {
  new: "just placed — we haven't confirmed it yet",
  awaiting_payment: "waiting for your payment (or your proof of payment)",
  paid: "paid and confirmed — thank you!",
  making: "being made by hand right now",
  shipped: "on its way with the courier",
  delivered: "delivered — we hope you love it",
  cancelled: "cancelled",
};

const OPENERS = ["What do you sell?", "Gift under R20", "How do I pay?", "Where's my order?", "Delivery & courier"];

export function ButterflyAssistant({ contact }: { contact: Contact }) {
  const [open, setOpen] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([
    {
      id: 0,
      from: "bot",
      text: [GREETING, "I can search the shop, tell you what's in stock, or find your order."],
      chips: OPENERS,
    },
  ]);
  const [mode, setMode] = useState<"chat" | "lookup">("chat");
  const [ref, setRef] = useState("");
  const [email, setEmail] = useState("");
  const [pending, start] = useTransition();
  const scroller = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  useEffect(() => {
    if (sessionStorage.getItem("baw.nudged")) return;
    const t = window.setTimeout(() => setNudge(true), 9000);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (open) {
      setNudge(false);
      sessionStorage.setItem("baw.nudged", "1");
    }
  }, [open]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, pending, mode]);

  const push = (from: Msg["from"], text: string[], products?: Reply["products"], chips?: string[]) =>
    setMessages((m) => [...m, { id: nextId.current++, from, text, products, chips }]);

  const ask = (text: string) => {
    const q = text.trim();
    if (!q || pending) return;
    // give the model the last few turns so follow-ups ("and in white?") make sense
    const history = messages.slice(-6).map((m) => ({
      role: (m.from === "you" ? "user" : "assistant") as "user" | "assistant",
      content: m.text.join(" "),
    }));
    push("you", [q]);
    setInput("");
    start(async () => {
      try {
        const reply = await askFlutter(q, history);
        push("bot", reply.text, reply.products, reply.chips);
        if (reply.askFor === "order") setMode("lookup");
      } catch {
        push("bot", ["My brain just skipped a beat. Try again, or message us on WhatsApp and a person will help."]);
      }
    });
  };

  const checkOrder = () => {
    if (!ref.trim() || !email.trim()) return;
    start(async () => {
      let found;
      try {
        found = await findOrder(ref, email);
      } catch {
        push("bot", [
          "I couldn't reach the order book just now — you may be offline. Try again in a moment, or message us on WhatsApp and a person will find it for you.",
        ]);
        return;
      }
      if (!found) {
        push("bot", [
          "I couldn't match that order number with that email. Check the reference from your confirmation email (it looks like BAW-261129-A7F3K9).",
          "Still stuck? Message us on WhatsApp and we'll find it from your name.",
        ]);
        return;
      }
      push(
        "bot",
        [
          `Found it — ${found.reference}, ${found.itemCount} item${found.itemCount === 1 ? "" : "s"}.`,
          `Status: ${STATUS_TEXT[found.status] ?? found.status}.`,
          `Total ${formatPrice(found.total)}${found.courierQuoted ? "" : " (courier still to be quoted)"}.`,
          found.hasProof
            ? "Your proof of payment is with us. We'll confirm as soon as it clears."
            : "We haven't seen a proof of payment yet — you can upload one on your order page.",
        ],
        undefined,
        ["How long will it take?", "Talk to a person"],
      );
      setMode("chat");
    });
  };

  const waHref = whatsappHref(contact, "Hi Butterflies @ Work! I need a hand with an order.");

  return (
    <>
      {/* --------------------------------------------------------- launcher */}
      <div className="fixed bottom-[calc(max(1rem,env(safe-area-inset-bottom))+var(--badge-h,0px))] left-4 z-40 flex flex-col items-start gap-2 sm:left-6">
        {nudge && !open && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="max-w-[15rem] rounded-2xl rounded-bl-sm bg-white px-3.5 py-2.5 text-left text-sm font-medium shadow-[var(--shadow-lift)] ring-1 ring-line"
          >
            Need a hand? I can search the shop for you.
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="butterfly-assistant"
          aria-label={open ? "Close the shop assistant" : "Open the shop assistant"}
          className="relative grid h-14 w-14 place-items-center rounded-full bg-white shadow-[var(--shadow-lift)] ring-1 ring-line transition-transform hover:scale-105"
        >
          <span className="absolute inset-0 animate-ping rounded-full bg-rose/20 [animation-duration:3s]" aria-hidden="true" />
          <span className="relative flex items-center" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/brand/wing-left.webp" alt="" width={128} height={208} className="bf-flap-l h-8 w-auto -mr-1" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/brand/wing-right.webp" alt="" width={128} height={208} className="bf-flap-r h-8 w-auto -ml-1" />
          </span>
        </button>
      </div>

      {/* ------------------------------------------------------------ panel */}
      {open && (
        <div
          id="butterfly-assistant"
          role="dialog"
          aria-label="Shop assistant"
          className="fixed bottom-[calc(max(1rem,env(safe-area-inset-bottom))+var(--badge-h,0px)+4.25rem)] left-4 right-4 z-40 flex max-h-[min(38rem,76vh)] flex-col overflow-hidden rounded-[1.5rem] bg-white shadow-[var(--shadow-lift)] ring-1 ring-line sm:left-6 sm:right-auto sm:w-[23.5rem]"
        >
          <header className="flex items-center gap-3 bg-gradient-to-r from-rose-soft via-lilac-soft to-sky-soft px-4 py-3">
            <span className="flex items-center" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/brand/wing-left.webp" alt="" width={128} height={208} className="bf-flap-l h-7 w-auto -mr-1" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/brand/wing-right.webp" alt="" width={128} height={208} className="bf-flap-r h-7 w-auto -ml-1" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold leading-tight">Flutter</p>
              <p className="text-xs text-muted">Knows every piece, price and order</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/70">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto bg-bg px-4 py-4" aria-live="polite">
            {messages.map((m) => (
              <div key={m.id} className={cn("flex", m.from === "you" ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[88%] space-y-2", m.from === "you" && "max-w-[80%]")}>
                  <div
                    className={cn(
                      "space-y-1.5 rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                      m.from === "you" ? "rounded-br-sm bg-rose text-white" : "rounded-bl-sm bg-white ring-1 ring-line",
                    )}
                  >
                    {m.text.map((t, i) => (
                      <p key={i}>{t}</p>
                    ))}
                  </div>

                  {m.products && m.products.length > 0 && (
                    <ul className="space-y-2">
                      {m.products.map((p) => (
                        <li key={p.slug}>
                          <Link
                            href={`/shop/${p.slug}`}
                            onClick={() => setOpen(false)}
                            className="flex items-center gap-3 rounded-2xl bg-white p-2 ring-1 ring-line transition-colors hover:ring-rose"
                          >
                            <span className="relative h-14 w-12 shrink-0 overflow-hidden rounded-xl bg-surface">
                              {p.image ? <Image src={p.image} alt="" fill sizes="48px" className="object-cover" /> : null}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold">{p.name}</span>
                              <span className="block text-xs text-muted">
                                {p.priceConfirmed ? formatPrice(p.price) : "Price on request"}
                                {p.stock === 0 ? " · made to order" : ""}
                              </span>
                            </span>
                            <ArrowRight className="h-4 w-4 shrink-0 text-rose" aria-hidden="true" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}

                  {m.chips && m.chips.length > 0 && m.id !== 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.chips.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => ask(c)}
                          disabled={pending}
                          className="rounded-full border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-muted hover:border-rose hover:text-rose disabled:opacity-60"
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {pending && (
              <div className="flex gap-1.5 pl-1" aria-label="Flutter is thinking">
                {[0, 1, 2].map((i) => (
                  <span key={i} className={`typing-dot typing-dot-${i} h-2 w-2 animate-bounce rounded-full bg-rose/40`} />
                ))}
              </div>
            )}

            {mode === "lookup" && (
              <div className="rounded-2xl bg-white p-3 ring-1 ring-line">
                <p className="text-sm font-semibold">Check an order</p>
                <label className="mt-2 block text-xs font-medium text-muted" htmlFor="bf-ref">
                  Order number
                </label>
                <input
                  id="bf-ref"
                  value={ref}
                  onChange={(e) => setRef(e.target.value)}
                  placeholder="BAW-3F2C1A7E-9D4B-4C61-8A2E-7B5D0F1C9E63"
                  className="mt-1 block w-full rounded-xl border border-line px-3 py-2 font-mono text-sm focus:border-rose focus:outline-none"
                />
                <label className="mt-2 block text-xs font-medium text-muted" htmlFor="bf-email">
                  Email used on the order
                </label>
                <input
                  id="bf-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-rose focus:outline-none"
                />
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={checkOrder}
                    disabled={pending}
                    className="inline-flex min-h-10 flex-1 items-center justify-center rounded-full bg-ink px-3 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    Check
                  </button>
                  <button type="button" onClick={() => setMode("chat")} className="inline-flex min-h-10 items-center rounded-full border border-line px-3 text-sm font-semibold">
                    Back
                  </button>
                </div>
              </div>
            )}

            {mode === "chat" && messages.length === 1 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {OPENERS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => ask(t)}
                    disabled={pending}
                    className="rounded-full border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-muted hover:border-rose hover:text-rose disabled:opacity-60"
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-line bg-white p-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask(input);
              }}
              className="flex items-center gap-2"
            >
              <label htmlFor="bf-input" className="sr-only">
                Ask a question
              </label>
              <input
                id="bf-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={600}
                autoComplete="off"
                enterKeyHint="send"
                placeholder="Search pieces, ask about delivery…"
                className="min-h-11 flex-1 rounded-full border border-line px-4 text-sm focus:border-rose focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Send"
                disabled={pending}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-rose text-white hover:bg-rose-dark disabled:opacity-60"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
            <div className="mt-2 flex items-center justify-between text-xs">
              <a href={waHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#1F7A4D]">
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> WhatsApp a person
              </a>
              <Link href="/shop" className="font-semibold text-muted hover:text-rose" onClick={() => setOpen(false)}>
                Browse pieces
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
