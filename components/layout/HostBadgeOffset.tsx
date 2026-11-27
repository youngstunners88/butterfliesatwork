"use client";
import { useEffect } from "react";

/**
 * Netlify's free plan injects a fixed "Powered by Netlify" badge (iframe#nl-badge-frame) bottom-right on
 * *.netlify.app, on top of our WhatsApp button and mobile sticky CTA. We don't hide it (host's branding);
 * we publish its height as --badge-h so our fixed elements sit above it. No badge (custom domain/paid) = 0px.
 */
export function HostBadgeOffset() {
  useEffect(() => {
    const root = document.documentElement;
    const update = () => {
      const f = document.getElementById("nl-badge-frame");
      // offsetParent is always null for position:fixed, so check rendered size + visibility instead.
      const r = f?.getBoundingClientRect();
      const visible = !!f && !!r && r.height > 0 && getComputedStyle(f).visibility !== "hidden";
      const h = visible ? Math.ceil(r.height) : 0;
      root.style.setProperty("--badge-h", `${h}px`);
    };
    update();
    const mo = new MutationObserver(update);
    mo.observe(document.body, { childList: true, subtree: false });
    const ro = new ResizeObserver(update);
    const watch = () => {
      const f = document.getElementById("nl-badge-frame");
      if (f) ro.observe(f);
    };
    watch();
    const mo2 = new MutationObserver(watch);
    mo2.observe(document.body, { childList: true });
    window.addEventListener("resize", update);
    return () => {
      mo.disconnect();
      mo2.disconnect();
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);
  return null;
}
