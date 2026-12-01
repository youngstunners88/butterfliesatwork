# Stress tests — Butterflies @ Work

Three tests, run against a local production build (`pnpm build && pnpm start`) so we
never hammer the live preview. Results are written to `scripts/stress/results/`.

## ST1 — Concurrency / load  (`load.mjs`)
40 parallel visitors × 30s across the public pages + `/api/health`.
Pass: error rate ≤ 1%, p95 ≤ 3000ms, no 5xx, rate limiter returns 429 (not 500) when hit.
Read-only GETs; safe to re-run.

## ST2 — Offline / no-data  (driven in real Chromium via `chrome.emulate networkConditions:"Offline"`)
Mobile viewport 390×844. Warm the cache online, then cut the network completely and verify:
- app shell + cached catalogue/product pages still render (service worker)
- cart survives reload and is usable offline
- a form submitted offline is queued (outbox) and clearly labelled, then drains on reconnect
- uncached route shows the offline fallback, not a browser error
- no console errors, no infinite spinners
Pass: all of the above; reconnect flushes the queue exactly once (no duplicate orders).

## ST3 — Abuse / failure injection  (`abuse.mjs`)
Malformed + hostile inputs against the public endpoints and forms:
- path traversal / key injection on `/api/media/[...key]`
- IDOR: guess another customer's `/pay/[ref]` and `/track` ref
- header injection + XSS payloads in every form field (must be escaped/rejected, never reflected raw)
- oversized bodies, wrong content types, missing fields (zod must reject with inline errors, not 500)
- rate-limit hammering (must 429, durable, not bypassable via `x-forwarded-for` spoof)
- admin endpoints signed-out (must redirect/401, never leak data)
- Resend failure path: with a bad key, a valid order must still save to the inbox and tell the
  customer to use WhatsApp (no silent loss, no 500)
Pass: no 5xx from hostile input, no data leak, no duplicate/lost orders, limiter holds.

## Gates (from ROUTER.md)
`pnpm build && pnpm lint && pnpm tsc --noEmit` green; `pnpm audit --prod` no high findings.
