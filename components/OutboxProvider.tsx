"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Turnstile } from "@/components/forms/Turnstile";
import { bumpTries, readOutbox, removeItem, type OutboxItem } from "@/lib/outbox";

/**
 * App-wide offline awareness + outbox flusher.
 *  - shows a calm banner when the browser is offline or has queued enquiries
 *  - replays queued enquiries to /api/outbox on reconnect (and periodically while online)
 * Mounted once in the root layout. Pure client; never blocks rendering.
 */
const CHALLENGE = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
const ACTION = { order: "order-request", booking: "nail-booking", contact: "contact" } as const;

export function OutboxProvider() {
  const [online, setOnline] = useState(true);
  const [items, setItems] = useState<OutboxItem[]>([]);
  const [blocked, setBlocked] = useState(false);
  const queued = items.length;
  const [sending, setSending] = useState(false);
  const flushing = useRef(false);

  const refresh = useCallback(() => setItems(readOutbox()), []);

  const flush = useCallback(async (token?: string, checkedId?: string) => {
    if (flushing.current || typeof navigator === "undefined" || !navigator.onLine) return;
    const items = readOutbox();
    if (!items.length || (CHALLENGE && (!token || items[0].id !== checkedId))) return;
    flushing.current = true;
    setSending(true);
    for (const item of CHALLENGE ? items.slice(0, 1) : items) {
      try {
        const res = await fetch("/api/outbox", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind: item.kind, fields: item.fields, token }),
        });
        const data = await res.json().catch(() => ({}));
        // A 403 is a configuration/deployment problem, not a bad payload: keep the enquiry
        // and retry rather than deleting something the customer believed was saved.
        if (data?.ok || (data?.drop && res.status !== 403)) {
          removeItem(item.id);
          setBlocked(false);
        } else {
          bumpTries(item.id);
          setBlocked(true);
        }
      } catch {
        bumpTries(item.id);
        setBlocked(true);
      }
    }
    flushing.current = false;
    setSending(false);
    refresh();
  }, [refresh]);

  useEffect(() => {
    setOnline(navigator.onLine);
    refresh();
    const goOnline = () => {
      setOnline(true);
      refresh();
      flush();
    };
    const goOffline = () => setOnline(false);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        refresh();
        flush();
      }
    };
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(() => {
      refresh();
      flush();
    }, 30000);
    flush(); // drain anything queued from a previous session
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, [flush, refresh]);

  const first = items[0];
  const firstId = first?.id;
  const checked = useCallback((token: string) => {
    if (firstId) void flush(token, firstId);
  }, [firstId, flush]);

  if (online && queued === 0) return null;

  const text = !online
    ? queued > 0
      ? `You’re offline. ${queued} ${queued === 1 ? "enquiry is" : "enquiries are"} saved in this tab until you reconnect.`
      : "You’re offline. Saved pages and your basket still work. You can save enquiries in this tab for up to an hour."
    : sending
      ? `Sending ${queued} saved ${queued === 1 ? "enquiry" : "enquiries"}…`
      : blocked
        ? "We couldn’t send your saved enquiry yet."
        : CHALLENGE
          ? "Complete the spam check to send your saved enquiry."
          : `${queued} ${queued === 1 ? "enquiry" : "enquiries"} saved in this tab.`;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-x-0 top-0 z-[60] px-4 py-2 text-center text-sm font-medium shadow-sm ${
        online ? "bg-sage-soft text-sage-ink" : "bg-gold-soft text-gold-ink"
      }`}
    >
      {text}
      {online && CHALLENGE && first && !blocked && (
        <Turnstile key={first.id} action={ACTION[first.kind]} onToken={checked} />
      )}
      {online && CHALLENGE && blocked && (
        <button type="button" className="ml-2 underline" onClick={() => setBlocked(false)}>Try again</button>
      )}
    </div>
  );
}
