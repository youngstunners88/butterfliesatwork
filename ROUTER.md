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
| Forms + email | `docs/01` §Journeys | Server Actions + zod + Resend (`RESEND_API_KEY`, `OWNER_EMAIL`, `FROM_EMAIL`), honeypot + simple rate limit | Each form: valid submit → email arrives; invalid → inline errors; JS-off still submits; thank-you copy matches journey |
| Nail booking specifics | `docs/01` §Journeys #2 | native `<input type="date">` min=tomorrow + time-window select | Jhb rule visible at the top of the form AND checkbox required |
| Gallery filter + lightbox | `docs/01` §Gallery, `docs/03` §gallery | `?filter=` URL param, shadcn Dialog | `consentOnFile:false` images absent from build output; keyboard + swipe work |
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
| Code review before ship | none | `/code-review`, then `/simplify` | No high findings open |

## Never route to
ComfyUI for product/nail imagery · `threejs/gold-particles.js` / Konva / Quiet Money assets · any `ep2-*` / GM-GAME skill · stick-scene (off-brand) · a cart or payment SDK (future phase).

## Tooling notes (learned in the build)
- `pnpm` 9 lives in `~/.local/bin` (corepack is not available with this Node). `pandoc` and `exiftool` are not installed
- Keystatic renames images to its own layout on save. Keep seed paths in that layout (`docs/03`)
- Forms need `RESEND_API_KEY`: without it, dev logs the email, and production refuses (the customer is pointed to WhatsApp)
- QA scripts that worked: puppeteer-core + `/usr/bin/chromium` (screenshots, form e2e, axe-core), `npx lighthouse --form-factor=mobile`
- Lighthouse on localhost: the default *simulated* LCP over-counts JS (everything starts <200 ms locally). Gate on `--throttling-method=devtools` (real slow-4G + 4x CPU) or on the deployed preview
- Logo: owner lockup is a raster JPG; `public/images/brand/butterfly-mark.png` is the extracted butterfly (transparent). potrace can't keep its pink/gold, so no SVG yet
- Never `pkill -f "next start"` from a shell whose command line contains that string (it kills itself). Use `fuser -k <port>/tcp`
