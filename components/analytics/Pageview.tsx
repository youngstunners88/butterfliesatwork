"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Sends one tiny beacon per page view. No cookies, no third party, no personal data.
 * Respects Do Not Track: if the browser asks not to be tracked, we don't.
 */
export function Pageview() {
  const pathname = usePathname();
  const last = useRef<string>("");

  useEffect(() => {
    if (!pathname || pathname === last.current) return;
    last.current = pathname;
    if (navigator.doNotTrack === "1" || (navigator as unknown as { globalPrivacyControl?: boolean }).globalPrivacyControl) return;

    const body = JSON.stringify({ path: pathname, referrer: document.referrer });
    try {
      if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
      else void fetch("/api/track", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true });
    } catch {
      /* analytics must never break the shop */
    }
  }, [pathname]);

  return null;
}
