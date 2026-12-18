# Security

Butterflies @ Work is a single-owner storefront. This file is the short, honest version of
how it is protected, what is still open, and what to do when something goes wrong.

- **Run the gate:** `pnpm security` (source) and `pnpm security:live` (the deployed site)
- **Full checklist + threat model:** `.claude/skills/secure-ship/references/`
- **Incident steps:** `.claude/skills/secure-ship/references/runbook.md`
- **Report a problem:** info@butterfliesatwork.co.za (or `/.well-known/security.txt`)

## What is already in place

| Area | Control |
| --- | --- |
| Owner auth | One scrypt-hashed password, HMAC-signed `__Host-` cookie, 12 h expiry, `HttpOnly` + `Secure` + `SameSite=Lax`, 600 ms failure delay, per-IP and global login limits |
| Second factor | Optional RFC 6238 TOTP (`pnpm totp`); enabled by setting `ADMIN_TOTP_SECRET`, so a stolen password is not enough |
| Session revocation | Sign-out removes the active cookie digest from a private registry. The cookie is bound to a fingerprint of the password hash + secret + `ADMIN_SESSION_EPOCH`; changing the password or bumping the epoch signs every device out |
| Customer input | zod schemas on every form, server-side re-pricing of the cart, honeypot, optional Turnstile, durable rate limits |
| Uploads | Magic-byte sniffing, extension derived from the bytes, size caps, sniffed type sent with `nosniff` |
| Owner data | Private Blob store; proofs only through an authenticated route; `private, no-store` on `/admin`, `/pay`, `/checkout`, `/cart` |
| Browser | CSP (`script-src-attr 'none'`), HSTS preload, `frame-ancestors 'none'`, COOP/CORP, Referrer-Policy, Permissions-Policy, no `x-powered-by` |
| AI assistant | Server-only keys, per-IP limits, no tools, no customer data in the prompt, text-only rendering |
| Supply chain | Committed lockfile, `pnpm audit` gate (no known high/critical), `cross-spawn` pinned to a patched release |
| Privacy | POPIA notice naming each processor, terms of sale, no advertising cookies |
| Diagnostics | `/api/health` is terse in public; detail needs `HEALTH_TOKEN` or a session |

## Open items (December 2026)

These are real and known. They are ranked; the first two are the priority.

1. **The brand domain is not the shop, and it exposes a control panel.**
   `https://butterfliesatwork.co.za` resolves to a shared Apache host:
   `cpanel.`, `whm.` and `webmail.` serve live login pages, ports 2083/2087/2096 are open,
   the apex serves an open *Index of /* over plain HTTP, and no security headers are sent.
   The shop lives at `butterfliesatwork.vercel.app`. Remove the panel subdomains, restrict
   the panels at the host, point apex + `www` at Vercel, disable autoindex and force HTTPS.
   Full evidence and the exact record changes: `docs/security/2026-12-01-domain-recon.md` and
   `docs/security/dns-change-plan.md`. The app is ready: set `NEXT_PUBLIC_CANONICAL_HOST`
   after the move and `www` + `*.vercel.app` 308 to the apex.
2. **Transactional email is failing its own DMARC policy.** The domain publishes
   `p=reject`, but the Resend domain is **failed** — `resend._domainkey`, `send.` MX,
   `send.` SPF and `rsend.` CNAME are all missing — while `FROM_EMAIL` is
   `orders@butterfliesatwork.co.za`. Order and enquiry emails are therefore likely to be
   rejected or spam-foldered, and the shop has no working authenticated sender. Add the
   Resend records (or send from a verified subdomain such as `mail.butterfliesatwork.co.za`)
   and re-run `pnpm email:status` until it says *verified*.
3. **Second factor exists but is not enrolled.** `pnpm totp` prints a secret and an
   `otpauth://` URL; set `ADMIN_TOTP_SECRET` in Vercel and the login form asks for 6 digits.
   Until it is set, a strong, unique password is the whole boundary. Cloudflare Access in
   front of `/admin` remains the strongest option.
4. **Error alerts need a destination.** `instrumentation.ts` already writes a structured
   line per server error and will POST a short message when `ERROR_WEBHOOK_URL` is set
   (Slack/Discord/Zapier), deduplicated per failure per route per 5 minutes. Add the webhook,
   or install Sentry with PII scrubbing for stack-level detail.
5. **CSP keeps `script-src 'unsafe-inline'`.** Next.js hydrates with inline bootstrap
   scripts. A nonce-based CSP would force every page to render dynamically. The trade-off is
   documented; `script-src-attr 'none'` closes the inline-handler half of the risk.

## Accepted risks (with reasons)

- **Single owner account, no user table.** The business has one operator. Adding accounts
  adds more ways in, not fewer.
- **`unsafe-inline` in `script-src`.** Performance of a static, cacheable shop beats a
  marginal CSP improvement. Revisit if a rich-text or embed feature lands.
- **Preview and production share the Blob store.** Simpler operations. If a preview ever
  writes customer data, split the token first.
- **No WAF rule set by default.** Vercel Firewall is available and should be enabled during
  an active abuse wave.

## Running the gate

```bash
pnpm security                          # repo checks, exit 1 on critical/high
pnpm security:live                     # + the deployed surface
pnpm security --json                   # for CI
SECURITY_TARGET=https://preview-url pnpm security:live

pnpm totp --write                      # enrol + save the secret to .env.local (mode 600)
pnpm totp --check 123456               # prove the secret before relying on it
pnpm test:totp                         # RFC 6238 vectors + drift windows
pnpm hooks                             # run the gate + lint + TOTP before every commit
pnpm redteam                           # attack a local build (34 checks)
pnpm redteam:prod                      # read-only probe of the deployment
pnpm redteam:browser                   # cart/auth/IDOR/prompt-injection in Chromium
pnpm redteam:heavy                     # load, slowloris, bombs, origin matrix (local only)
pnpm gauntlet --rounds 3 --include-extreme   # everything, fresh server each round
pnpm domain:recon butterfliesatwork.co.za   # DNS, TLS, email auth, panels
pnpm store:backup --target vercel-blob --out /path/to/new-archive
pnpm store:delete --target vercel-blob --email someone@example.test  # POPIA dry run
```

The scanner is `scripts/security-audit.mjs`, has no dependencies, and is safe to run in CI.
It covers secrets, dependencies, auth guards, injection, uploads, the AI surface, API
hardening, headers, operations, legal pages and infrastructure. A finding is either a
`fail` (blockers at or above the threshold), a `warn` (fix soon), a `manual` (needs a human)
or a `skip` (not applicable).

## Backups and deletion

`pnpm store:backup` defaults to the local store without Blob configuration. Pass `--target vercel-blob` to export
from a private Vercel store. Keep the archive encrypted and off the Vercel account and
test a restore quarterly into a throwaway directory. For approved deletion requests,
use the target-specific dry run and confirmation in the [backup and retention runbook](docs/security/backup-and-retention.md).

## If something goes wrong

Follow `.claude/skills/secure-ship/references/runbook.md`. The short version: revoke the
exposed credential at the provider, rotate `ADMIN_SESSION_SECRET` to end every session,
redeploy, then preserve evidence and notify under POPIA.
