"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      remove: (id: string) => void;
      reset: (id: string) => void;
    };
  }
}

const SCRIPT_ID = "cf-turnstile-script";
const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/**
 * Renders Cloudflare Turnstile only when NEXT_PUBLIC_TURNSTILE_SITE_KEY is configured.
 * The widget injects its own hidden `cf-turnstile-response` input into the form.
 */
export function Turnstile({ action = "form", onToken }: { action?: string; onToken?: (token: string) => void }) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const holder = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);

  useEffect(() => {
    if (!siteKey || !holder.current) return;
    let cancelled = false;

    const render = () => {
      if (cancelled || !holder.current || !window.turnstile || widget.current) return;
      widget.current = window.turnstile.render(holder.current, {
        sitekey: siteKey,
        action,
        theme: "light",
        size: "flexible",
        ...(onToken ? { callback: onToken } : {}),
      });
    };

    if (window.turnstile) {
      render();
    } else if (!document.getElementById(SCRIPT_ID)) {
      const script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.src = SRC;
      script.async = true;
      script.defer = true;
      script.addEventListener("load", render, { once: true });
      document.head.appendChild(script);
    } else {
      document.getElementById(SCRIPT_ID)?.addEventListener("load", render, { once: true });
      // The script may have loaded before this effect ran; try once on the next tick.
      window.setTimeout(render, 300);
    }

    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) {
        try {
          window.turnstile.remove(widget.current);
        } catch {
          /* already gone */
        }
        widget.current = null;
      }
    };
  }, [siteKey, action, onToken]);

  // Tokens are single-use. After a validation error the customer must be able to submit
  // again, so quietly fetch a fresh token shortly after each submit.
  useEffect(() => {
    if (!siteKey) return;
    const form = holder.current?.closest("form");
    if (!form) return;
    const onSubmit = () => {
      window.setTimeout(() => {
        if (widget.current && window.turnstile) {
          try {
            window.turnstile.reset(widget.current);
          } catch {
            /* widget already gone */
          }
        }
      }, 800);
    };
    form.addEventListener("submit", onSubmit);
    return () => form.removeEventListener("submit", onSubmit);
  }, [siteKey]);

  if (!siteKey) return null;
  return <div ref={holder} className="cf-turnstile mt-2" data-action={action} />;
}
