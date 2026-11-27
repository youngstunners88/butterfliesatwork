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
      const h = f && f.offsetParent !== null ? Math.ceil(f.getBoundingClientRect().height) : 0;
      root.style.setProperty("--badge-h", `${h}px`);
    };
    update();
    const mo = new MutationObserver(update);
    mo.observe(document.body, { childList: true });
    window.addEventListener("resize", update);
    return () => {
      mo.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);
  return null;
}
