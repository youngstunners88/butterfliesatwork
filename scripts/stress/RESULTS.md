# Stress-test & hardening results — 2026-12-01

Run against a local **production** build (`pnpm build && pnpm start`, filesystem storage driver).
Re-run any time:

```bash
pnpm build
BLOB_READ_WRITE_TOKEN= BLOB_STORE_ID= VERCEL_OIDC_TOKEN= pnpm start   # fs driver, offline-friendly
node scripts/stress/load.mjs        # ST1
node scripts/stress/abuse.mjs       # ST3 route-level
node scripts/stress/browser.mjs     # ST2 offline + ST3 forms + commerce regression (needs Chromium)
```

## ST1 — Concurrency / load — PASS
40 parallel visitors × 20–30s across the public pages + `/api/health`.
- 5,792 requests, ~290 rps, **0 errors**, all HTTP 200
- p50 76ms · p95 392ms · p99 445ms · max 611ms
- Gate: error rate ≤ 1%, p95 ≤ 3000ms → comfortably met.

## ST2 — Offline / no internet / no mobile data — PASS (18/18, real Chromium, 390×844)
Service worker + manifest + `/offline` fallback added. Verified with the network fully cut:
- D1 service worker registers (production only)
- D2 basket persists in localStorage
- D3 cached `/shop` renders offline
- D4 basket intact after offline reload
- D5 uncached route shows the designed `/offline` page (not a browser error)
- C1 offline enquiry submit shows a calm "saved on this device" message (no crash)
- C2 enquiry queued in the outbox
- C3 no uncaught exceptions
- C4 outbox drains automatically on reconnect
- C5 the offline enquiry **actually delivered** (lead count increased on the server)

## ST3 — Abuse / failure injection — PASS
Route-level (`abuse.mjs`) **32/32**:
- signed-out `/admin`, `/api/admin/*` → redirect/401, no data leak
- `/api/health?detail=1` without/with bad token → 404
- `/api/media` path traversal / null-byte / key injection → rejected, never 500
- `/pay/<guessed ref>` → "can't find that order", no order data, no 500
- `/api/track` wrong type / malformed / 2MB / cross-site / bot UA / prototype-pollution → safe, no pollution
- reflected XSS in `?type/?filter/?item/?ref` → escaped
- security headers present, `x-powered-by` suppressed

Form-level + regression (`browser.mjs`):
- A1–A4 valid checkout still reaches `/pay/BAW-…` (commerce unbroken)
- B1–B4 XSS payload in contact fields escaped, no 5xx, order form intact

## Security fixes applied (from the read-only audit)
1. **HIGH** `clientIp` now trusts only platform headers (`x-vercel-forwarded-for`, `x-nf-client-connection-ip`); `cf-connecting-ip` only when `TRUST_CLOUDFLARE=1`; spoofable `x-real-ip` dropped. + global login cap (200/h).
2. **MED** `/pay/[ref]` rate-limited (30/10min) and email/phone masked.
3. **MED** Turnstile siteverify now binds `hostname` + per-form `action` (stops token farming).
4. **LOW** `sameOrigin` uses the request URL host, not client `x-forwarded-host`.
5. **LOW** free-text form fields capped (no multi-MB storage/email).
6. Assistant order-lookup wrapped in try/catch; `error.tsx` + `global-error.tsx` added.

## Gates
`pnpm build` ✅ · `pnpm lint` ✅ · `pnpm tsc --noEmit` ✅ · `pnpm audit --prod` ✅ 0 vulnerabilities.

## Notes / limits
- Offline outbox replays the **3 enquiry forms** only. Checkout (a payment flow) is never auto-replayed — offline it keeps the basket and asks the customer to reconnect.
- If Turnstile is enabled, an offline-queued enquiry cannot pass the captcha on replay (no token offline); it stays queued until submitted online. Turnstile is currently off.
- Hosting is **Vercel** (migrated off Netlify). The old `butterflies-at-work.netlify.app` is a stale leftover serving a pre-hardening build — recommend deleting it or pointing it at Vercel.
- Local `.data/` test sandbox was cleaned after the run (gitignored; production uses Vercel Blob).
