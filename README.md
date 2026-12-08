# Butterflies @ Work: Creative Studio website

Next.js 15 + Tailwind v4 + Keystatic. Handmade beadwork, custom pieces, and nail services (Johannesburg & surrounds).

```bash
pnpm install
cp .env.example .env.local   # add RESEND_API_KEY + FROM_EMAIL (on a domain verified in Resend)
pnpm email:status           # shows the Resend domain status + DNS records (`--records`)
pnpm whatsapp:set           # hidden prompt; saves the public WhatsApp number and revalidates
pnpm dev                     # http://localhost:3000  ·  editor: /keystatic
pnpm build                   # validates all content; fails with a readable message on a bad edit
```

- Owner instructions: `OWNER-GUIDE.md`
- Agent/dev workflow: `CLAUDE.md` → `state.json` → `ROUTER.md` → `docs/`
- Cloudflare / public-launch guide: `docs/07-cloudflare-launch.md`
- Owner tools: `/admin/inbox` (requests), `/admin/connectors` (Test Flutter, email, payments), `/track` (customer order lookup)

## Flutter (the shop assistant)
`lib/assistant/` answers from the real catalogue and order records. It tries providers in
this order, and silently falls through if one is missing or blocked:

1. **Groq** — `GROQ_API_KEY` (default `qwen/qwen3.8-27b`). Add `GROQ_API_KEY_2` +
   `GROQ_MODEL_2=openai/gpt-oss-120b` for a second account/model; `GROQ_API_KEYS` accepts a
   comma-separated list. Each key/model pair has its own breaker, so one blocked model never
   disables the other key.
2. **OpenRouter** free models — `OPENROUTER_API_KEY`
3. **Vercel AI Gateway** — `AI_GATEWAY_API_KEY`
4. Local keyword retrieval — always available, no key, no network

Every answer is grounded in `content/` and is rate-limited per IP. Groq models must be
enabled for the project at <https://console.groq.com/settings/project/limits>; a blocked model
is skipped for 10 minutes without disabling the models that do work. The owner can prove the
live model from **Dashboard → Connectors → Test Flutter** (shows the model and reply time).

## Security
- **Before every deploy:** `pnpm security` (repo) and `pnpm security:live` (deployed surface).
  The gate is `scripts/security-audit.mjs`; the checklist and incident runbook live in
  `.claude/skills/secure-ship/`; the posture and open items are in `SECURITY.md`.
- Security headers + CSP live in `next.config.ts`; private routes are `no-store` + `noindex`.
- Preview deployments send `X-Robots-Tag: noindex` from `middleware.ts`.
- `/keystatic` 404s unless a Keystatic GitHub app is actually connected.
- Admin sessions are `__Host-` HMAC cookies; login is rate-limited per IP. Run `pnpm totp --write` to
  add a 6-digit authenticator code (`ADMIN_TOTP_SECRET`), then `pnpm totp --check <code>` to prove it.
- `instrumentation.ts` logs every request error as JSON and posts a deduplicated alert when
  `ERROR_WEBHOOK_URL` is set.
- Public forms, checkout, proof upload, reviews, order lookup and the assistant are
  rate-limited durably (see `lib/rate-limit.ts`), with honeypot + optional Turnstile.
- Uploads are identified by magic bytes (`lib/files.ts`), never by the browser's MIME type.
- `/api/health` is minimal in public; diagnostics need `HEALTH_TOKEN` or an owner session.
- Forms save a lead to `/admin/inbox` before emailing, so a missing/broken Resend key never loses a request.
- Owner photos and payment proofs are compressed in the browser (WebP) before upload.
- `pnpm audit` is clean (postcss, zod and cross-spawn pinned via pnpm overrides); CI runs the
  gate plus `pnpm audit --audit-level=high` on every push and every Monday.
- Content: `content/*.json` + `public/images/` (read only via `lib/content/`)
- Photos: `scripts/optimise-images.sh <file|folder>` strips GPS/EXIF, fixes rotation, resizes

## Deploy (Vercel)
1. Push to GitHub, import in Vercel, set env vars from `.env.example`.
2. Keystatic in production: set `storage.repo.owner` in `keystatic.config.ts`, create the Keystatic GitHub app (visit `/keystatic` on the deployed site and follow the setup), then add the `KEYSTATIC_*` env vars.
3. Verify domain in Resend, set `FROM_EMAIL`, submit a test booking on the live site.
