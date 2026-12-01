"use client";

import { useEffect } from "react";

/**
 * Registers the offline service worker. Production only — in `next dev` a worker would cache
 * pages and fight the owner's live editing, so we skip it there. Requires a secure context
 * (https, or localhost for local QA).
 */
export function PWA() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    const secure = location.protocol === "https:" || ["localhost", "127.0.0.1"].includes(location.hostname);
    if (!secure) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      /* registration failure must never break the site */
    });
  }, []);
  return null;
}
