# ROUTER: which tool/skill/doc handles which task

Read this before starting any task in this repo. Find the row, load only what it names, and pass its gate before moving on.
Phase status lives in `state.json`. Update it when a gate passes.

## Load order for every session (keep context lean)
1. `CLAUDE.md` (rules), then `state.json` (where we are)
2. Only the `docs/` file the task row names. Don't load all of `docs/` for a one-component change
3. Only the skill the row names

## Task → route
| If the task is… | Load | Use | Gate before "done" |
|---|---|---|---|
| Page/route structure, nav, what goes where | `docs/01-scope-creative-studio.md` | plan mode | No Business Support / Remote Ready anywhere (`grep -ri "remote ready\|business support" app components content` = empty) |
| Palette, type, spacing tokens, base components | `docs/02-creative-components.md` §Palette | skill `design:design-system`, shadcn/ui | AA contrast on every text/CTA pair; tokens live in `app/globals.css` (`@theme`) only |
| Hero signature (butterfly unfold) | `docs/02-creative-components.md` §Signature | skill `papercraft` (hinge/shadow rules only, SVG/CSS output) | ≤15 KB JS, reduced-motion = static open wings, LCP unaffected |
| Scroll reveals, dividers, hover details | `docs/02` §Supporting | CSS scroll-driven animation (`animation-timeline: view()`) for `.reveal`/`.polish`; IntersectionObserver only for the bead divider | Never hide on-screen content waiting for JS (it delays LCP); transform/clip only, no opacity fades (contrast); reduced-motion path |
| Content JSON, schemas, adding products/services | `docs/03-content-model.md` | zod in `lib/content/` | `pnpm build` fails loudly on a bad JSON edit (test with a broken file) |
| Owner editing UI | `docs/03` §Owner editing | Keystatic (`@keystatic/core`, `@keystatic/next`) | Owner can change a price and a photo at `/keystatic` with no code; documented in `OWNER-GUIDE.md` |
| Forms + email | `docs/01` §Journeys, `lib/leads/` | Server Actions + zod + lead inbox + Resend (`RESEND_API_KEY`, `OWNER_EMAIL`, `FROM_EMAIL`), honeypot + durable rate limit + optional Turnstile | Each form: valid submit → lead visible in `/admin/inbox` (even without email); invalid → inline errors; JS-off still submits; thank-you copy matches journey |
| Nail booking specifics | `docs/01` §Journeys #2 | native `<input type="date">` min=tomorrow + time-window select | Jhb rule visible at the top of the form AND checkbox required |
| Gallery filter + lightbox | `docs/01` §Gallery, `docs/03` §gallery | `?filter=` URL param, shadcn Dialog | `consentOnFile:false` images absent from build output; keyboard + swipe work |
| Shop catalogue, cart, checkout | `docs/05`, `content/products/*.json` | `app/(site)/shop`, `components/shop/*`, `lib/orders/*` | `pnpm build`; add-to-basket → pay page in one run |
| Payments, bank details, QR | `docs/05-payments-and-secrets.md` | `pnpm secrets`, `lib/payments.ts`, `lib/qr.ts` | Never commit a bank detail; `pnpm secrets --show` reports 600 + gitignored |
| Orders, admin dashboard | `docs/05` §4 | `app/admin/*`, `lib/admin/actions.ts`, `lib/leads/` | Signed-out /admin/orders/* and /admin/inbox redirect; CSV + proof endpoints return 401; every form submission appears in the inbox |
| AI "styled on" imagery | `docs/06-flow-imagery-pack.md` | Google Flow → `pnpm ingest-images` | Every frame has `aiGenerated: true` and the UI badge; real photos stay first |
| Butterfly cursor / assistant | `app/globals.css` §cursor, `docs/02`, `README.md` §Flutter | `components/brand/ButterflyCursor.tsx`, `components/chat/ButterflyAssistant.tsx`, `lib/assistant/*` | Touch + reduced-motion keep the native cursor; assistant KB answers never invent a delivery date; provider failover works with no key |
| Owner photo drop | `docs/02` §Offline tools | `scripts/optimise-images.sh` (magick/vips) | EXIF/GPS stripped (`exiftool`/`magick identify -verbose` shows no GPS) |
| Owner sent a photo of a price list | none | `tesseract` → draft JSON | Human diff check before commit |
| Copy (headlines, CTAs, confirmations, errors) | `docs/00` §7 | skill `design:ux-copy` | Short, warm, growth language; every CTA a verb (Order / Book / Enquire) |
| Accessibility pass | none | skill `design:accessibility-review` | Keyboard-only run of all 3 journeys; focus visible; labels; alt text |
| Mobile check | none | `pnpm dev` + Claude in Chrome (`resize_window` 390×844 and 360×740), screenshot each page | No horizontal scroll; FAB not covering CTAs; tap targets ≥ 44px |
| Performance | `docs/02` §Budget | `pnpm build` output + Searchata `pagespeed_insights_run_audit` on the preview URL | Mobile LCP ≤ 2.5s, CLS < 0.05 |
| SEO / local | none | Searchata `seo_generate_schema` (LocalBusiness + Product + Service JSON-LD), `app/sitemap.ts`, `robots.ts`, OG images | Rich-results valid |
| Optional 3D hero/OG render | `docs/02` §Offline | skills `blender-core` → `blender-lighting-lookdev` → `blender-rendering` | Owner sign-off; output is a static AVIF only |
| Launch reel (post-launch) | none | skills `hyperframes`, `media-use` | Uses the owner's real photos only |
| Deploy | none | Vercel (MCP needs auth: `mcp__claude_ai_Vercel__authenticate`) or Netlify | Env vars set; a live form test email arrives |
| Cloudflare / public launch / WAF / caching / Turnstile | `docs/07-cloudflare-launch.md` | Cloudflare dashboard + `next.config.ts` headers | SSL Full (strict), cache bypass on `/admin` `/api` `/pay`, security headers verified with `curl -I` |
| Security review / incident | `docs/07-cloudflare-launch.md` §5–7 | `pnpm audit --prod`, `lib/rate-limit.ts`, `lib/files.ts` | No high findings; `pnpm build && pnpm lint && pnpm tsc --noEmit` pass |
| Code review before ship | none | `/code-review`, then `/simplify` | No high findings open |

## Never route to
ComfyUI for product/nail imagery · `threejs/gold-particles.js` / Konva / Quiet Money assets · any `ep2-*` / GM-GAME skill · stick-scene (off-brand) · a card-data payment SDK (customer card details never touch this site).

## Route groups
`app/(site)/` = everything the public sees (gets the header, footer, WhatsApp button, butterfly assistant and cursor). `app/admin/` and `app/api/` sit outside it on purpose. Adding a public page means adding it inside `(site)`.

## Tooling notes (learned in the build)
- `pnpm` 9 lives in `~/.local/bin` (corepack is not available with this Node). `pandoc` and `exiftool` are not installed
- Keystatic renames images to its own layout on save. Keep seed paths in that layout (`docs/03`)
- Forms need `RESEND_API_KEY`: without it, dev logs the email, and production refuses (the customer is pointed to WhatsApp)
- QA scripts that worked: puppeteer-core + `/usr/bin/chromium` (screenshots, form e2e, axe-core), `npx lighthouse --form-factor=mobile`
- Lighthouse on localhost: the default *simulated* LCP over-counts JS (everything starts <200 ms locally). Gate on `--throttling-method=devtools` (real slow-4G + 4x CPU) or on the deployed preview
- Logo: owner lockup is a raster JPG; `public/images/brand/butterfly-mark.png` is the extracted butterfly (transparent). potrace can't keep its pink/gold, so no SVG yet
- Never `pkill -f "next start"` from a shell whose command line contains that string (it kills itself). Use `fuser -k <port>/tcp`
