# Build prompts: one per phase

Paste **one phase at a time** into a fresh or continuing session. Each is self-contained and points at the files that hold the detail, so prompts stay short and nothing gets re-derived. Don't paste the whole file.

Shared header (prepend to every phase prompt):
> Butterflies @ Work, **Creative Studio site only**. Follow `CLAUDE.md`, check `state.json`, and use `ROUTER.md` to pick tools. Load only the docs the router names for this task. Never create Business Support or Remote Ready anything. Keep the WhatsApp FAB and the service-area rules intact. Finish with the phase gate and update `state.json`.

---

## Phase 0: Scaffold
Enable pnpm (`corepack enable pnpm`). Create Next.js 15 App Router + TypeScript + Tailwind v4 + ESLint in this folder (keep `docs/`, `CLAUDE.md`, `ROUTER.md`, `PROMPT.md`, `state.json`). Add shadcn/ui (button, sheet, dialog, input, textarea, select, checkbox, label), zod, and `lucide-react`. Create the folder skeleton: `content/`, `lib/content/`, `components/{layout,brand,commerce,forms,gallery}`, `public/images/{products,nails,gallery,brand}`, `scripts/`. Add `.env.example` (RESEND_API_KEY, OWNER_EMAIL, FROM_EMAIL, NEXT_PUBLIC_SITE_URL).
**Gate:** `pnpm build && pnpm lint && pnpm tsc --noEmit` pass.

## Phase 1: Plan + design system (plan mode)
Enter plan mode. Confirm the sitemap and component plan in `docs/01-scope-creative-studio.md` (flag anything you would change, including the gallery-filter deviation). Then use `design:design-system` with `docs/02` §Palette to lock tokens (colour, one typeface via next/font, spacing, radius, shadow) in `app/globals.css`. Verify AA contrast with numbers.
**Gate:** user approves the plan. Tokens are committed. A `/styleguide` dev-only page shows tokens + buttons (remove before launch).

## Phase 2: Content layer + shell
Implement `docs/03-content-model.md`: zod schemas + loaders in `lib/content/`, seed JSON with clearly-marked placeholder items (3 beaded, 2 custom, 5 nail services, 12 gallery entries using neutral placeholder images, never AI images posing as real work). Build `SiteHeader`, `MobileNav`, `SiteFooter` (service-area rules), `WhatsAppFab` (number + prefilled text from `settings.json`, context-aware), and `StickyCta`.
**Gate:** build passes. Breaking a price to `"abc"` fails the build with a readable error. FAB is on every route.

## Phase 3: Pages, one at a time
In order: `/` → `/beaded-crafts` + `[slug]` → `/custom-orders` → `/nails` → `/our-work` (static grid first) → `/about-contact` → `/thank-you` → `/privacy`. For each page: the right CTA is obvious, the service-area line is placed as in the sitemap table, mobile-first, and `generateMetadata` is set. After each page, run `pnpm build` and describe the 390px layout.
**Gate:** all routes build. The grep for out-of-scope terms is empty.

## Phase 4: Signature + motion
Build `HeroUnfold` (butterfly wings unfold on a hinge, bead-dot wing pattern, papercraft shadows) per `docs/02` §Signature, using the `papercraft` skill's hinge/shadow rules in SVG/CSS. Add `BeadDivider` and `Reveal`. Every effect has a reduced-motion path.
**Gate:** signature JS ≤ 15 KB gz, loaded after LCP; no CLS; reduced-motion shows final states.

## Phase 5: Forms (functional) + gallery filter
Server Actions + zod + Resend for `OrderRequestForm` (prefill from `?item=`/`?type=custom`), `NailBookingForm` (date ≥ tomorrow, time window, required Jhb checkbox), and `ContactForm`. Each sends an owner email and, when the customer gives an email, a receipt. Add a honeypot + per-IP rate limit, a JS-off fallback, and a WhatsApp "prefer to chat?" link. If `RESEND_API_KEY` is missing, log the payload and show the success state in dev only. Then make `/our-work` filterable (`?filter=`) with a lightbox (keyboard + swipe), and exclude `consentOnFile:false` entries.
**Gate:** each journey works end-to-end in dev (show the logged/sent email). Filter URLs are shareable.

## Phase 6: Owner editing + QA
Add Keystatic, mapped to the exact `content/` files and image folders. Write `OWNER-GUIDE.md` (change a price, add a product, swap a gallery photo, change the WhatsApp number), with plain words and no jargon. Add `scripts/optimise-images.sh` (strip EXIF/GPS, auto-orient, ≤2400px, sRGB). Run `design:accessibility-review`, a Chrome mobile pass at 390×844 + 360×740 with screenshots of every page, and a PageSpeed audit on a preview. Add JSON-LD (LocalBusiness, Product, Service), sitemap, robots, and OG image.
**Gate:** Definition of Done in `CLAUDE.md`. All three journeys pass keyboard-only. Mobile LCP ≤ 2.5s.

## Phase 7: Handover pack for the owner
Produce the brief's §10 answers: recommended approach (forms → Shopify/Yoco/PayFast later; booking form → Cal.com embed later; Keystatic → Sanity later, all without a rebuild), a timeline, and `docs/04-owner-content-checklist.md` to send. Publish as a private shareable page.

## Phase 8 (optional, post-launch)
Launch reel with `hyperframes` + `media-use` using real photos · Blender hero/OG render if approved · testimonials when they arrive.
