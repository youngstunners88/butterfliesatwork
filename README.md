# Butterflies @ Work: Creative Studio website

Next.js 15 + Tailwind v4 + Keystatic. Handmade beadwork, custom pieces, and nail services (Johannesburg & surrounds).

```bash
pnpm install
cp .env.example .env.local   # add RESEND_API_KEY + FROM_EMAIL for real email delivery
pnpm dev                     # http://localhost:3000  ·  editor: /keystatic
pnpm build                   # validates all content; fails with a readable message on a bad edit
```

- Owner instructions: `OWNER-GUIDE.md`
- Agent/dev workflow: `CLAUDE.md` → `state.json` → `ROUTER.md` → `docs/`
- Content: `content/*.json` + `public/images/` (read only via `lib/content/`)
- Photos: `scripts/optimise-images.sh <file|folder>` strips GPS/EXIF, fixes rotation, resizes

## Deploy (Vercel)
1. Push to GitHub, import in Vercel, set env vars from `.env.example`.
2. Keystatic in production: set `storage.repo.owner` in `keystatic.config.ts`, create the Keystatic GitHub app (visit `/keystatic` on the deployed site and follow the setup), then add the `KEYSTATIC_*` env vars.
3. Verify domain in Resend, set `FROM_EMAIL`, submit a test booking on the live site.
