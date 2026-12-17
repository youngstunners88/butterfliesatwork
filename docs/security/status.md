# Security status

One page, current as of 2 December 2026. Evidence lives in the linked documents; this is the
register, not the argument.

Legend: ✅ in place · ⚠️ partial / needs an owner action · ❌ open · ➖ not applicable

## Application

| Control | Status | Evidence |
| --- | --- | --- |
| Owner password: scrypt, timing-safe compare, per-IP + global limits | ✅ | `lib/auth.ts`, `lib/admin/actions.ts` |
| TOTP second factor available | ⚠️ **enrol it** — code and `pnpm totp` are ready, `ADMIN_TOTP_SECRET` is not in Vercel | `lib/totp-core.ts`, 6 RFC vectors |
| Sessions: `__Host-` cookie, 12 h, HttpOnly/Secure/SameSite | ✅ | `lib/auth.ts` |
| Session revocation on password/epoch change | ✅ | cookie fingerprint |
| Every admin page and owner action checks the session | ✅ | 14/14 pages, 8 action modules |
| Server-side re-pricing; browser cannot set a price | ✅ | proven in Chromium: forged R1 charged R20 |
| Uploads sniffed by magic bytes; private store | ✅ | `lib/files.ts` |
| Proof endpoint and CSV export reject anonymous | ✅ | 401 on 30/30 and live |
| Order lookup requires reference + email | ✅ | wrong-email test returns nothing |
| Assistant: rate-limited, tool-less, no PII in prompt | ✅ | prompt-injection test, 0 real orders |
| Assistant spend ceiling under a real key | ⚠️ not measured | needs a provider key |

## Edge and browser

| Control | Status | Evidence |
| --- | --- | --- |
| CSP, HSTS, nosniff, frame denial, COOP/CORP, Permissions-Policy | ✅ | `next.config.ts`, live headers |
| `script-src-attr 'none'`; no inline handlers in the build | ✅ | built HTML scan |
| Preview + Vercel challenge noindex | ✅ | `middleware.ts` |
| Canonical-host 308 (www / *.vercel.app → apex) | ⚠️ ready, inert until `NEXT_PUBLIC_CANONICAL_HOST` is set after DNS | verified locally |
| Vercel bot challenge / WAF | ✅ observed | `x-vercel-mitigated: challenge` under load |
| Rate limits: forms, checkout, proof, lookup, assistant | ✅ | bursts returned 429/204, no 5xx |
| Slowloris / connection exhaustion | ✅ | 250 half-open sockets, health stayed 5/5 |

## Data and recovery

| Control | Status | Evidence |
| --- | --- | --- |
| Private Blob store; no public URLs | ✅ | store driver, media route |
| Backup / restore | ⚠️ **schedule it** — script works, no schedule set | `pnpm store:backup --target vercel-blob`, local drill tested |
| POPIA deletion path | ✅ | `pnpm store:delete --target vercel-blob` dry run + `--yes` |
| Privacy notice names every processor | ✅ | `/privacy` |
| Terms of sale | ✅ | `/terms` |
| Security contact + disclosure policy | ✅ | `/security`, `security.txt` |
| Error reporting | ⚠️ set `ERROR_WEBHOOK_URL` for an alert | `instrumentation.ts` |

## Domain and email

| Control | Status | Evidence |
| --- | --- | --- |
| TLS 1.0/1.1 off, 1.2/1.3 on | ✅ | domain audit |
| DMARC `p=reject` | ✅ | DNS |
| SPF hard fail | ⚠️ `~all` | DNS |
| CAA | ❌ missing | DNS |
| HTTPS redirect + headers on the brand domain | ❌ | `2026-12-01-domain-recon.md` |
| No control panel on a branded subdomain | ❌ **WHM/cPanel/webmail live** | `2026-12-01-domain-recon.md` |
| Resend DKIM verified | ❌ failed | `pnpm email:status` |
| Domain points at the shop | ❌ still Apache | `dns-change-plan.md` |

## Verification

| Gate | Status | Command |
| --- | --- | --- |
| Static + config | ✅ 45 pass, 0 fail | `pnpm security` |
| Live surface | ✅ (intermittent edge challenge) | `pnpm security:live` |
| HTTP adversarial | ✅ 35 pass | `pnpm redteam` |
| Browser adversarial incl. brute force | ✅ 13/13 | `pnpm redteam:browser` |
| Heavy load | ✅ 0 × 5xx at 8k requests | `pnpm redteam:heavy` |
| Domain audit | ❌ 4 blockers | `pnpm domain:recon <domain>` |
| Full gauntlet (3 rounds + extreme) | ✅ no failing steps | `pnpm gauntlet --rounds 3 --include-extreme` |
| Pre-commit hook | ✅ gate + lint + TOTP | `pnpm hooks` |
| CI | ✅ workflow written; runs when a GitHub remote exists | `.github/workflows/security.yml` |

## Go-live gate

Do not call it launched until every line is true:

1. `pnpm security` and `pnpm redteam` are clean.
2. `ADMIN_TOTP_SECRET` is set in Vercel and a login with the code succeeds.
3. `pnpm email:status` says **verified**, and a test order arrives in Gmail and Outlook.
4. `pnpm domain:recon butterfliesatwork.co.za` has no critical/high findings.
5. `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_CANONICAL_HOST` point at the apex.
6. `pnpm store:backup --target vercel-blob` has run once and the archive is off Vercel.
7. `ERROR_WEBHOOK_URL` is set and a deliberately thrown error produces one alert.
