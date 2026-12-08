"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { bumpTries, outboxCount, readOutbox, removeItem } from "@/lib/outbox";

/**
 * App-wide offline awareness + outbox flusher.
 *  - shows a calm banner when the browser is offline or has queued enquiries
 *  - replays queued enquiries to /api/outbox on reconnect (and periodically while online)
 * Mounted once in the root layout. Pure client; never blocks rendering.
 */
export function OutboxProvider() {
  const [online, setOnline] = useState(true);
  const [queued, setQueued] = useState(0);
  const [sending, setSending] = useState(false);
  const flushing = useRef(false);

  const refresh = useCallback(() => setQueued(outboxCount()), []);

  const flush = useCallback(async () => {
    if (flushing.current || typeof navigator === "undefined" || !navigator.onLine) return;
    const items = readOutbox();
    if (!items.length) return;
    flushing.current = true;
    setSending(true);
    for (const item of items) {
      try {
        const res = await fetch("/api/outbox", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind: item.kind, fields: item.fields }),
        });
        const data = await res.json().catch(() => ({}));
        // A 403 is a configuration/deployment problem, not a bad payload: keep the enquiry
        // and retry rather than deleting something the customer believed was saved.
        if (data?.ok || (data?.drop && res.status !== 403)) removeItem(item.id);
        else bumpTries(item.id);
      } catch {
        bumpTries(item.id); // still offline / transport failed — keep for next time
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

  if (online && queued === 0) return null;

  const text = !online
    ? queued > 0
      ? `You’re offline. ${queued} ${queued === 1 ? "enquiry is" : "enquiries are"} saved on this device and will send automatically when you reconnect.`
      : "You’re offline. Saved pages and your basket still work; anything you send is kept until you reconnect."
    : sending
      ? `Sending ${queued} saved ${queued === 1 ? "enquiry" : "enquiries"}…`
      : `${queued} ${queued === 1 ? "enquiry" : "enquiries"} saved on this device — sending now.`;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-x-0 top-0 z-[60] px-4 py-2 text-center text-sm font-medium shadow-sm ${
        online ? "bg-sage-soft text-sage-ink" : "bg-gold-soft text-gold-ink"
      }`}
    >
      {text}
    </div>
  );
}
