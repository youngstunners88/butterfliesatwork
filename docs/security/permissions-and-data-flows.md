# Permissions and data flows

The four audit prompts from the `secure-ship` skill, answered for this repo. Re-run them
whenever a route, action or storage key is added.

---

## 1. Permission audit

Who can reach each resource, how that is verified, and what a compromise would expose.

### Public by design (no session)

| Resource | Verification | What it exposes | Abuse bound |
| --- | --- | --- | --- |
| `/`, `/shop`, `/shop/[slug]`, `/about-contact`, `/nails`, `/our-work`, `/privacy`, `/terms` | none — public content | catalogue, prices, policy text | server-rendered with a per-response nonce, no writes |
| `POST /api/track` | `sameOrigin` + bot UA filter + 120/min per IP (in-process) | nothing (writes an aggregate count) | bounded strings, no PII stored |
| `POST /api/outbox` | `sameOrigin` + 12/10 min per IP | replays the three enquiry actions | same validation as the forms |
| `/api/media/products/<slug>/<file>` | path regex + exact key lookup | one published product photo | immutable, no listing |
| `/api/health` | none | `{ok, service}` only | tiny response |
| `/pay/[ref]` | order-specific 256-bit key in the receipt link | bank details, total, proof upload for *that* order | 30/10 min per IP, private no-store, no referrer |
| `/track` | reference **and** email must match | status, total, item count | 12/10 min per IP in `lookupOrder` |
| `askFlutter()` | 20/10 min + 60/h per IP | catalogue answers | no model tools, order lookup stays server-side; 200 model requests/h globally |
| `submitOrder` / `submitBooking` / `submitContact` | zod + honeypot + 5/10 min + 20/h + Turnstile | saves a lead, emails the owner | rate limited before any work |
| `submitReview` | zod + honeypot + rate limit + Turnstile | a pending review | not published until approved |
| `uploadProof` | private order key, 10/h per IP, 5/h per order, payable status, decoded image or PDF checks | attaches one private proof to its order | paid and cancelled orders reject changes |

### Owner only

| Resource | Verification | Blast radius if bypassed |
| --- | --- | --- |
| `/admin/**` (14 pages) | `isSignedIn()` before every read | all orders, leads, PII, revenue |
| `/api/admin/orders.csv` | `isSignedIn()` → 401 | full customer + order export |
| `/api/admin/proof/[id]` | `isSignedIn()` → 401 | bank screenshots |
| `/api/admin/settings/whatsapp` | HMAC-SHA256 over `timestamp.body` + 5-min window + ≤500 B | changes the public contact number |
| admin server actions (status, courier, notes, deletes, content, CRM, reviews, tests) | `requireAdmin()` / `isSignedIn()` in each action | defacement, data loss, outbound test email |
| `/keystatic` | `notFound()` unless the GitHub App is connected; the API verb 404s too | content repo access (owner's GitHub session) |

### Services

| Service | Credential | Reaches | Notes |
| --- | --- | --- | --- |
| Vercel Blob | `BLOB_READ_WRITE_TOKEN` / store id | orders, leads, proofs, overrides, analytics | private store; reads only through authenticated routes |
| Resend | `RESEND_API_KEY` | outbound mail | production delivery and sender verification require owner access |
| Groq / OpenRouter / AI Gateway | provider keys | outbound model calls | server-only; never in the client bundle |
| Cloudflare Turnstile | secret | siteverify | fails closed when configured |
| Google Sheets webhook | owner-set URL | outbound POST after an order | SSRF is owner-only; still validate the URL shape if this ever becomes multi-user |

### Data at rest

| Key | Content | PII | Retention |
| --- | --- | --- | --- |
| `orders/<id>/order.json` | customer, address, items, status, timeline | **yes** | accounting period |
| `orders/<id>/proof-*` | payment screenshot/PDF | **yes** | replacement/deletion is implemented; closed-order expiry awaits policy |
| `leads/LD-*.json` | name, phone, email, message | **yes** | manual deletion; schedule awaits policy |
| `content/overrides.json` | owner edits | no | until replaced |
| `media/products/*` | product photos | no | until replaced |
| `connectors/settings` | Sheets URL, courier template | no | until replaced |
| `analytics/YYYY-MM-DD` | page counts, referrer host, hashed visitor keys | pseudonymous | no automatic purge configured in source |
| `rl/<scope>/<day>` | hashed IP counters | pseudonymous | counter windows expire; daily files have no automatic purge |

Deletion request: remove the `orders/<id>/order.json`, its `proof-*` key, and any `leads/` entry;
they are independent blobs, so a script must delete each explicitly.

---

## 2. Input-trust audit

Every path from user input to a sensitive sink.

| Input | Entry | Validation | Sink | Verdict |
| --- | --- | --- | --- | --- |
| Checkout cart JSON | hidden field → `placeOrder` | `cartSchema` (slug ≤80, qty 1–20, ≤20 lines), then **price/stock re-read** from content | order record, email | safe — the browser cannot set a price |
| Customer name/address/notes | checkout form | `checkoutCustomerSchema` (zod), length caps | Blob JSON, email HTML (**escaped**) | safe |
| Order reference | `/pay/[ref]`, `/track`, proof upload | `^BAW-[A-Z0-9-]+$`, uppercase, ≤40 | Blob key, lookup | safe |
| Email | `/track`, assistant lookup | slice ≤200, lowercased, exact match against stored email | comparison only | safe |
| Uploaded proof | multipart | ≤6 MB, images decoded and re-encoded as WebP without metadata; PDF header and end marker checked | private Blob, attachment-only download with `nosniff` and sandbox | safe |
| Product image | admin multipart | ≤8 MB, sniffed, slugified path | private Blob under `media/products/<slug>/` | safe |
| Content fields | admin forms | zod schemas per document | public pages (React escapes) | safe today; a rich-text field would need sanitising |
| Review text | public form | zod + length, stored pending | public page after approval (escaped) | safe |
| Assistant message | server action | trim ≤600, rate limited, no tools | LLM prompt + retrieval | prompt-injection possible, but no privileged action |
| platform IP / `cf-connecting-ip` | headers | `cleanIp()` charset/length; public forwarded headers ignored; Cloudflare explicitly enabled only on a locked origin | rate-limit key (hashed) | safe on Vercel; direct-to-origin is the caveat |
| WhatsApp number | HMAC endpoint | normalise to E.164-ish, zod | public content | owner-only |
| Sheets URL | admin connector | string, used in server-side `fetch` | outbound request | owner-only SSRF; acceptable single-owner |
| CSV export | admin download | cells prefixed when starting `= + - @` | spreadsheet | safe |
| Email subject/reply-to | form data | `headerSafe()` strips CR/LF; reply-to regex | Resend API | safe |

No SQL, no shell, no `eval`, no user-controlled filesystem paths outside the sanitised store
key helper.

---

## 3. Supply-chain scan

Direct dependencies and why each exists. `pnpm audit` is clean at high/critical (the
`cross-spawn` advisory is pinned out via `pnpm.overrides`).

| Package | Version | Why | Notes |
| --- | --- | --- | --- |
| `next` | 15.5.29 | framework | **16.x is current**; plan a major upgrade, do not rush it |
| `react` / `react-dom` | 19.1.0 | UI | tied to Next |
| `@keystatic/core` / `@keystatic/next` | 0.6.10 / 5.0.5 | owner content editing | only active with the GitHub App |
| `@vercel/blob` | 2.9.0 | private storage | pulls `execa` → `cross-spawn` (pinned) |
| `@netlify/blobs` | 11.1.12 | legacy host | removable if Netlify is abandoned |
| `ai` + `@ai-sdk/openai-compatible` | 7.x | assistant | server-only |
| `zod` | 4.6.7 | validation | overridden to one version |
| `qrcode`, `lucide-react`, `clsx` | current | QR, icons, classes | presentation only |
| `tailwindcss` / `postcss` | 4.x | styling | build-time |

Watch list: `next` major upgrade, `@netlify/blobs` removal, and any new package that ships a
`postinstall` script.

---

## 4. Secret-leak scan

- No `.env*` file is tracked or present anywhere in 41 commits on any branch.
- No credential-shaped string in source (AWS, Stripe, GitHub, Resend, Groq, Vercel, JWT,
  private key). The one JWT-shaped value lives in an ignored `.env.local` and was not printed.
- `NEXT_PUBLIC_*` values are limited to the site URL, the noindex flag, the Turnstile **site**
  key and the Keystatic app slug — all public by definition.
- Found outside the repo: a Vercel API key in plaintext in `~/.config/opencode/opencode.json`.
  Rotate it and move it to an environment variable.

---

## 5. Actions taken after these audits

- Added an optional TOTP second factor (`lib/totp-core.ts`, `lib/totp.ts`, `pnpm totp`) —
  closes the "password is the whole boundary" gap without a third-party service.
- Added `instrumentation.ts` → structured `onRequestError` logging plus an optional
  `ERROR_WEBHOOK_URL` alert (deduplicated, no request data).
- Confirmed the permission matrix above with anonymous requests: `/api/admin/*` → 401,
  `/api/health?detail=1` → 404, `/keystatic` → 404.
