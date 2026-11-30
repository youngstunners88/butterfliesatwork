# Cloudflare launch guide — Butterflies @ Work

The site runs on **Vercel** (Next.js 15, ISR + server actions). Cloudflare is the public
front door: DNS, TLS, CDN, WAF, bot protection and optional Turnstile. Nothing in the app
requires Cloudflare, so the site keeps working if Cloudflare is paused — but this is how to
get every benefit without breaking checkout, the pay page or the owner dashboard.

> The code already handles the parts it must: real client IPs from `CF-Connecting-IP`,
> durable rate limits, `no-store` + `noindex` on private routes, security headers, and an
> optional Turnstile widget. The rest is account configuration.

---

## 1. DNS and TLS

1. Add the domain to Cloudflare and change the registrar's nameservers.
2. In Vercel → Project → Settings → Domains, add `butterfliesatwork.co.za` and `www`.
3. In Cloudflare DNS:
   - `CNAME @ → cname.vercel-dns.com` **(Proxied / orange cloud)**
   - `CNAME www → cname.vercel-dns.com` **(Proxied)**
4. SSL/TLS → Overview: **Full (strict)**. Never "Flexible" — that causes a redirect loop and
   sends traffic to Vercel over plain HTTP.
5. SSL/TLS → Edge Certificates:
   - Always Use HTTPS: **On**
   - Minimum TLS Version: **TLS 1.2**
   - TLS 1.3: **On**
   - Automatic HTTPS Rewrites: **On**
   - HSTS: **On** (max-age 12 months, include subdomains, preload). The app also sends an
     HSTS header; browsers use the strictest value, so this is safe.
6. Speed → Optimization: Brotli **On**, Early Hints **On**, HTTP/3 **On**, 0-RTT **On**
   (0-RTT is fine here: no state-changing GETs).

**Lock the origin to Cloudflare.** Vercel still serves the `*.vercel.app` hostname; either
disable it in Vercel → Settings → Domains, or add a Vercel Firewall rule that only allows
Cloudflare IP ranges for the custom domain. Otherwise `CF-Connecting-IP` can be spoofed by
calling Vercel directly.

---

## 2. Cache rules (the important part)

Cloudflare must **never** cache the owner dashboard, the pay page, checkout, or any API
response. The app sends `Cache-Control: private, no-store` + `CDN-Cache-Control: no-store`
for those paths, but add belt-and-braces rules in Cloudflare → Caching → Cache Rules:

| Priority | Rule | Action |
|---|---|---|
| 1 | `(http.request.uri.path matches "^/(admin|keystatic|pay|checkout|cart)(/|$)")` | **Bypass cache** |
| 2 | `(starts_with(http.request.uri.path, "/api/"))` | **Bypass cache** |
| 3 | `(starts_with(http.request.uri.path, "/_next/static/"))` | Cache eligible, Edge TTL 1 year, Browser TTL 1 year |
| 4 | `(starts_with(http.request.uri.path, "/images/"))` | Cache eligible, Edge TTL 1 day, Browser TTL 1 day |
| 5 | HTML pages | **Do not cache at Cloudflare** — let Vercel's edge/ISR serve them. Vercel sends `max-age=0` so a "respect origin TTL" rule naturally skips them. If you force an Edge TTL, owner edits can be stale for that long. |

Do **not** enable "Cache Everything" for HTML: Next.js ISR sets the correct `s-maxage` and
revalidates owner edits. Respect origin TTL keeps that working.

Purge: after a content change the app calls `revalidatePath`, so no manual purge is needed.
If the owner changes a photo with the same filename, purge that URL (images use a 1-day TTL).

---

## 3. WAF, bots and rate limiting

Cloudflare → Security:

1. **WAF → Managed rules**: enable the Cloudflare Managed Ruleset and OWASP Core Ruleset in
   **Block** mode after a day of log-only review.
2. **Bots**: enable **Bot Fight Mode** (free) or Super Bot Fight Mode (Pro). Allow verified
   bots so Google/Meta can fetch OG images:
   - Skip → Verified Bots (category: `verified_bot`).
3. **Rate limiting rules** (Security → WAF → Rate limiting):
   - `http.request.uri.path eq "/api/track"` → 120 requests / 1 min / IP → Block 1 min.
   - `http.request.uri.path matches "^/admin"` and method POST → 10 / 5 min / IP → Block 10 min.
   - `http.request.uri.path eq "/api/health"` → 30 / 1 min / IP → Managed Challenge.
   The app also rate-limits in code (login 5/15 min, forms 5/10 min, assistant 20/10 min,
   order lookup 12/10 min), so these are a second layer, not the only one.
4. **Security Level**: Medium. **Challenge Passage**: 30 min.
5. Optional: **Zero Trust → Access** application for `/admin*` with a one-time PIN to the
   owner's email. This puts a second lock in front of the dashboard without changing code.
   If you do, exclude `/admin` from Bot Fight Mode challenges to avoid fighting the login.

---

## 4. Turnstile (optional, code already wired)

1. Cloudflare dashboard → Turnstile → Add site → hostname `butterfliesatwork.co.za` (and
   `butterfliesatwork.vercel.app` for preview).
2. Widget mode: **Managed**. Copy the site key and secret key.
3. Set on Vercel (Production + Preview):
   ```bash
   npx vercel env add NEXT_PUBLIC_TURNSTILE_SITE_KEY --environment production --environment preview
   npx vercel env add TURNSTILE_SECRET_KEY --environment production --environment preview
   ```
4. Redeploy. The widget appears on order, booking, contact, review, checkout and proof
   upload forms; the server verifies every token and fails closed.

**Trade-off:** Turnstile needs JavaScript. The forms are designed to work with JS off, so
only enable Turnstile if spam actually becomes a problem. Without it the site still has a
honeypot + durable per-IP limits. If you want no-JS forms *and* Turnstile, leave it off and
rely on Cloudflare's WAF/bot rules.

The CSP already allows `https://challenges.cloudflare.com` for script, frame and connect.

---

## 5. Headers and HSTS

`next.config.ts` sets on every response:

- `Content-Security-Policy` (self + Turnstile only; no third-party trackers)
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` (camera/mic/geolocation/payment off)
- `Cross-Origin-Opener-Policy: same-origin-allow-popups`
- `Cross-Origin-Resource-Policy: same-origin`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`

Private routes (`/admin`, `/api/admin`, `/keystatic`, `/pay`, `/checkout`, `/cart`) also get
`X-Robots-Tag: noindex, nofollow, noarchive` and `Cache-Control: private, no-store`.

Cloudflare should **not** add or override these. Do not enable "Transform Rules → Modify
Response Header" for CSP; the app owns it.

---

## 6. Analytics and monitoring

- Keep the first-party `/api/track` analytics (cookie-free, honours DNT).
- If you enable **Cloudflare Web Analytics**, its beacon is blocked by the CSP until you add
  `https://static.cloudflareinsights.com` to `script-src` and `https://cloudflareinsights.com`
  to `connect-src` in `next.config.ts`. It is cookie-free, but the first-party tracker is
  already enough and needs no change.
- Zaraz / third-party pixels need the same CSP change. Don't add one just for launch.
- Uptime check: `GET https://<domain>/api/health` → `{"ok":true,"service":"butterflies-at-work"}`.
- Detailed diagnostics (storage driver, product count, timing): set `HEALTH_TOKEN` and call
  `/api/health?detail=1` with `Authorization: Bearer <token>`. Without the token it returns
  404 to the public.
- Enable Cloudflare → Logs → Logpush only if you need audit retention; the app stores no IPs
  in analytics (only a salted daily hash).

---

## 6b. Email (Resend)

`FROM_EMAIL` is the visible sender on customer emails. It **must** use a domain verified in
Resend (SPF + DKIM), or Resend rejects the message. Suggested value once verified:

```
Butterflies @ Work <orders@butterfliesatwork.co.za>
```

Add these DNS records wherever `butterfliesatwork.co.za` DNS is hosted (currently
`registerdomain.net.za`; if you later move the nameservers to Cloudflare, add them there
instead). If Cloudflare proxies them, set these four records to **DNS only / grey cloud**.

Run `pnpm email:status --records` to print the exact values to copy:

| Type | Name | Value |
|---|---|---|
| TXT | `resend._domainkey` | the long `p=…` DKIM value from Resend |
| MX | `send` (priority 10) | `feedback-smtp.us-east-1.amazonses.com` |
| TXT | `send` | `v=spf1 include:amazonses.com ~all` |
| CNAME | `rsend` | `send.forge.rmta.net` |

Then run `pnpm email:status --verify` until the domain says `verified`, set `FROM_EMAIL` on
Vercel (Production + Preview), redeploy, and press **Connectors → Order emails → Send a test**.

Without a verified domain, forms still work: every request is saved to `/admin/inbox` first.

## 7. Go-live checklist

- [ ] `NEXT_PUBLIC_SITE_URL` = final `https://` domain (Vercel env)
- [ ] Remove `NEXT_PUBLIC_NOINDEX` (Vercel env) and redeploy
- [ ] Resend: `RESEND_API_KEY` + **verified domain** + `FROM_EMAIL` (see §6b), then submit a live test form
- [ ] Owner dashboard password set (`pnpm secrets --push`)
- [ ] Bank details set (pay page shows real EFT details + QR)
- [ ] Cloudflare SSL Full (strict), Always HTTPS, HSTS, WAF managed rules on
- [ ] Cache bypass rules for `/admin`, `/api`, `/pay`, `/checkout`, `/cart`, `/keystatic`
- [ ] Rate limiting rules above
- [ ] Turnstile keys set **or** consciously left off
- [ ] `curl -sI https://<domain>/admin | grep -i 'cache-control\\|x-robots'` → `private, no-store`
- [ ] `curl -sI https://<domain>/ | grep -i 'content-security-policy\\|strict-transport'`
- [ ] Search Console + Bing Webmaster verified, sitemap submitted
- [ ] Place one real test order end-to-end, upload proof, mark paid, export CSV
- [ ] Back up `content/` + `.data/` (dev) and the Vercel Blob store

---

## 8. If you later move to Cloudflare Pages/Workers

The app is a full Next.js server (server actions, ISR, Blob storage), so it needs the
OpenNext Cloudflare adapter, not static Pages. Use `@opennextjs/cloudflare` and move uploads
from Vercel Blob to R2 (`lib/orders/store.ts` already isolates the driver).
Static `_headers`/`_redirects` files are **not** used by the current Vercel deployment; the
headers in `next.config.ts` are the source of truth.
