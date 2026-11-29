"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import { findTopic, GREETING, TOPICS } from "@/lib/assistant/kb";
import { lookupOrder } from "@/lib/orders/actions";
import { cn, formatPrice, whatsappHref } from "@/lib/utils";

type Msg = { id: number; from: "bot" | "you"; text: string[] };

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

export function ButterflyAssistant({ contact }: { contact: Contact }) {
  const [open, setOpen] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([{ id: 0, from: "bot", text: [GREETING] }]);
  const [mode, setMode] = useState<"chat" | "lookup">("chat");
  const [ref, setRef] = useState("");
  const [email, setEmail] = useState("");
  const [pending, start] = useTransition();
  const scroller = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  // One gentle nudge per session, never while the user is mid-task.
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

  const push = (from: Msg["from"], text: string[]) =>
    setMessages((m) => [...m, { id: nextId.current++, from, text }]);

  const ask = (text: string) => {
    const q = text.trim();
    if (!q) return;
    push("you", [q]);
    setInput("");
    const topic = findTopic(q);
    if (topic?.id === "order-status") {
      setMode("lookup");
      return;
    }
    if (topic) {
      push("bot", topic.answer);
      return;
    }
    push("bot", [
      "I'm not sure about that one — and I'd rather not guess about your order.",
      "The quickest way to a real answer is a WhatsApp message; someone replies within a business day.",
    ]);
  };

  const checkOrder = () => {
    if (!ref.trim() || !email.trim()) return;
    start(async () => {
      const found = await lookupOrder(ref, email);
      if (!found) {
        push("bot", [
          "I couldn't match that order number with that email. Check the reference from your confirmation email (it looks like BAW-261129-A7F3).",
          "Still stuck? Message us on WhatsApp and we'll find it from your name.",
        ]);
        return;
      }
      push("bot", [
        `Found it — ${found.reference}, ${found.itemCount} item${found.itemCount === 1 ? "" : "s"}.`,
        `Status: ${STATUS_TEXT[found.status] ?? found.status}.`,
        `Total ${formatPrice(found.total)}${found.courierQuoted ? "" : " (courier still to be quoted)"}.`,
        found.hasProof
          ? "Your proof of payment is with us. We'll confirm as soon as it clears."
          : "We haven't seen a proof of payment yet — you can upload one on your order page.",
      ]);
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
            Need a hand? Ask me about paying or delivery.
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
            <img src="/images/brand/wing-left.webp" alt="" className="bf-flap-l h-8 w-auto -mr-1" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/brand/wing-right.webp" alt="" className="bf-flap-r h-8 w-auto -ml-1" />
          </span>
        </button>
      </div>

      {/* ------------------------------------------------------------ panel */}
      {open && (
        <div
          id="butterfly-assistant"
          role="dialog"
          aria-label="Shop assistant"
          className="fixed bottom-[calc(max(1rem,env(safe-area-inset-bottom))+var(--badge-h,0px)+4.25rem)] left-4 right-4 z-40 flex max-h-[min(34rem,72vh)] flex-col overflow-hidden rounded-[1.5rem] bg-white shadow-[var(--shadow-lift)] ring-1 ring-line sm:left-6 sm:right-auto sm:w-[23rem]"
        >
          <header className="flex items-center gap-3 bg-gradient-to-r from-rose-soft via-lilac-soft to-sky-soft px-4 py-3">
            <span className="flex items-center" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/brand/wing-left.webp" alt="" className="bf-flap-l h-7 w-auto -mr-1" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/brand/wing-right.webp" alt="" className="bf-flap-r h-7 w-auto -ml-1" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold leading-tight">Flutter</p>
              <p className="text-xs text-muted">Shop assistant · replies instantly</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/70">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto bg-bg px-4 py-4" aria-live="polite">
            {messages.map((m) => (
              <div key={m.id} className={cn("flex", m.from === "you" ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[85%] space-y-1.5 rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                    m.from === "you" ? "rounded-br-sm bg-rose text-white" : "rounded-bl-sm bg-white ring-1 ring-line",
                  )}
                >
                  {m.text.map((t, i) => (
                    <p key={i}>{t}</p>
                  ))}
                </div>
              </div>
            ))}

            {pending && <p className="text-sm text-muted">Flutter is checking…</p>}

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
                  placeholder="BAW-261129-A7F3"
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

            {mode === "chat" && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {TOPICS.slice(0, 6).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => (t.id === "order-status" ? (push("you", [t.chip]), setMode("lookup")) : ask(t.chip))}
                    className="rounded-full border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-muted hover:border-rose hover:text-rose"
                  >
                    {t.chip}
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
                placeholder="Ask about paying, delivery, sizing…"
                className="min-h-11 flex-1 rounded-full border border-line px-4 text-sm focus:border-rose focus:outline-none"
              />
              <button type="submit" aria-label="Send" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-rose text-white hover:bg-rose-dark">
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
