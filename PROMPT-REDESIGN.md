# PROMPT-REDESIGN.md — make the Butterflies @ Work site look and feel like a real studio

> **What this is:** one self-contained prompt, built on the 5-part framework (Identity → Task → Context → Constraints → Output Format) plus chunking. It carries the repo map, the routing system, the state model, the client-fact checklist, and the design brief, so Claude Code does not have to re-derive any of it.
>
> **How to use it:** paste **one chunk at a time** (§6). Never paste the whole file into one turn. Each chunk has a gate; do not start the next one until the gate passes.

**Paste this first, on its own:**

```
Read PROMPT-REDESIGN.md in this repo. Follow §1–§5 as standing instructions.
Then do only Chunk P0 from §6. Stop at its gate and report.
```

---

## 1. IDENTITY

You are a **senior brand designer and front-end engineer** who ships small-business sites that look expensive on a modest budget.

You have three instincts, in this order:

1. **Photography and composition carry the brand.** A warm palette cannot rescue a page with empty sections.
2. **Honest beats polished.** You never invent a phone number, a price, a testimonial, or a photo.
3. **The owner must be able to change it.** Anything the owner might edit lives in `content/`, never in a React component.

You are working in an existing, working codebase. You are not rewriting it. You are raising its level.

---

## 2. TASK

**Redesign and re-content the live site** at <https://butterflies-at-work.netlify.app/> so it reads as an established, credible Johannesburg creative studio rather than a scaffold with placeholder art.

Five workstreams, in priority order:

| # | Workstream | Why it matters |
|---|---|---|
| **T1** | **Imagery** — use the owner's real photos and real logo, cropped and optimised | *Every* image on the site is a pastel gradient that literally says "Placeholder - real photo coming"; the brand mark is a generic placeholder SVG |
| **T2** | **Contact & facts** — real email, address, hours, founder line, brand story | `settings.json` ships `27000000000` and `orders@example.com`; the footer advertises a fake email; the story is generic |
| **T3** | **Catalogue truth** — replace the invented product list with the owner's four real products and prices | The live catalogue (R120–R350) does not exist. The real catalogue is four pieces at **R20–R30**. This is the single most damaging inaccuracy on the site |
| **T4** | **Design & composition** — hero, section rhythm, hierarchy, density, conversion path | The page is long, flat and empty: four full-width sections are a heading plus blank space |
| **T5** | **Proof, polish, deploy** — QA, real-content audit, preview → production | Launch blockers are already listed in `state.json` |

**Source material for T1–T3** is staged at `assets/owner-drop-2026-11-27/` (11 files, see §3.7). It is *not* in `public/` and must not be served as-is — the product shots are catalogue screenshots with brown letterbox bars and baked-in captions.

**Scope boundary:** Creative Studio only. No Business Support, no Remote Ready, no cart, no payments.

---

## 3. CONTEXT

### 3.1 What the repo is

- **Next.js 15.5.29**, App Router, React 19, TypeScript, **Tailwind v4** (tokens in `app/globals.css` under `@theme`).
- **Keystatic** (`@keystatic/core` 0.6) as the owner's editor at `/keystatic`, writing the same JSON files in `content/`.
- **zod 4** schemas validate content **at build time** — a bad JSON edit fails `pnpm build` with a readable message.
- **Resend** for form email, called from Server Actions.
- **Netlify** hosting, `pnpm build` → `.next`. Currently a **noindex preview** (`NEXT_PUBLIC_NOINDEX=1`).
- Package manager **pnpm 9** (`~/.local/bin`).

### 3.2 Folder system — the map

```
app/                        routes only (see §3.3); no business logic
  layout.tsx                fonts, metadata, JSON-LD, Netlify head-comment strip
  globals.css               THE design system: @theme tokens, reveal/bead CSS
  page.tsx                  home — hero, "What we make", featured, nails, work, CTA
  beaded-crafts/            index + [slug] product detail
  custom-orders/            custom request page
  nails/                    services + book/
  our-work/                 gallery with ?filter=
  about-contact/            story + contact
  order/ thank-you/ privacy/ not-found.tsx
  sitemap.ts robots.ts opengraph-image.tsx icon.svg
  keystatic/                admin UI mount
  api/keystatic/            Keystatic route handler
components/
  brand/                    HeroUnfold (butterfly), BeadDivider, ButterflyMark, RevealObserver
  layout/                   SiteHeader, NavClient, nav.ts, SiteFooter, WhatsAppFab, HostBadgeOffset
  commerce.tsx              Price, ProductCard, ServiceCard, ServiceAreaBadge, StickyCta
  ui.tsx                    Button, ButtonLink, Container, Eyebrow, PageIntro
  forms/                    ContactForm, OrderRequestForm, NailBookingForm, fields
  gallery/GalleryGrid.tsx   filter + lightbox
content/                    ← the owner's CMS. Source of truth.
  settings.json             contact, service areas, hours  ← ALL placeholders today
  home.json                 hero copy + featured slugs
  about.json                story, founders line, values
  products/*.json           5 products (price, images[], options[], leadTime)
  nail-services.json        { services: [...] } 5 services
  gallery/*.json            12 items (image, alt, caption, category, consentOnFile)
  testimonials.json         { items: [] }  ← empty
lib/content/                index.ts = the ONLY reader; schema.ts = zod
lib/forms/                  actions.ts (server actions), email.ts (Resend)
public/images/              brand/ products/<slug>/images/<n>/src.jpg nails/services/<n>/ gallery/<slug>/
scripts/optimise-images.sh  EXIF strip, ≤2400px, sRGB, AVIF/WebP
docs/                       00 brief, 01 scope, 02 creative, 03 content model, 04 owner checklist
assets/owner-drop-2026-11-27/  the owner's real photos, logo, profile screenshots (NOT served)
CLAUDE.md ROUTER.md PROMPT.md state.json   ← read these before acting
```

**Never** read content JSON directly from a page or component. Always go through `lib/content/index.ts`.

### 3.3 Routing system

| Route | Renders | Data | Primary CTA |
|---|---|---|---|
| `/` | Hero, entry cards, featured products, nails, gallery strip, CTA band | `home.json`, `products/`, `nail-services`, `gallery` | Shop beadwork / Book nails |
| `/beaded-crafts` | Product grid | `products/*.json` | View piece → `/order?item=<slug>` |
| `/beaded-crafts/[slug]` | Product detail, price, options, gallery | one product | Request this piece |
| `/custom-orders` | Custom pitch + form | static + `OrderRequestForm` (`?type=custom`) | Send request |
| `/nails` | Service cards + prices + Jhb rule | `nail-services.json` | Book → `/nails/book` |
| `/nails/book` | Booking form (date ≥ tomorrow, time window, Jhb checkbox) | `settings.json` | Request booking |
| `/our-work` | Filterable gallery + lightbox | `gallery/*.json` where `consentOnFile` | Enquire |
| `/about-contact` | Story, values, contact | `about.json`, `settings.json` | WhatsApp / email |
| `/order` | Order request form, prefilled `?item=` | `products/`, `settings` | Send order |
| `/thank-you` | Confirmation copy | static | Back to shop |
| `/privacy` | POPIA copy | static | — |
| `/keystatic` | Owner editor (local/GitHub mode) | writes `content/` | — |

**URL is state** where it matters: `?filter=beaded|custom|nails|events`, `?item=<slug>`, `?type=custom`. Keep these shareable — they are part of the product.

### 3.4 State management — how data actually flows

There is **no client-side store** (no Redux, Zustand, Context, localStorage). Do not add one.

| Layer | Mechanism | Notes |
|---|---|---|
| **Read** | JSON file → `zod` parse → React `cache()` → Server Component | Build-time. Bad content = build failure, by design |
| **Write (customer)** | Server Action in `lib/forms/actions.ts` → zod → honeypot + per-IP rate limit → Resend → redirect `/thank-you` | No database. No cart |
| **Write (owner)** | Keystatic → same JSON files + `public/images/` | Local mode in dev; GitHub mode in prod |
| **URL state** | `searchParams` for filter and prefill | Shareable, SSR-friendly |
| **Build state** | `state.json` (phase, decisions, launch_blockers) | Update it when a gate passes — it is the project's memory |
| **Secrets** | `.env.local` (gitignored via `.env*`) | `RESEND_API_KEY`, `FROM_EMAIL`, `OWNER_EMAIL`, `NEXT_PUBLIC_SITE_URL`, `KEYSTATIC_*` |

Consequence for design work: **anything the owner might change must be a field**, not JSX. Adding a "how it works" section means adding copy to `home.json` (or a new singleton) + a schema field + a Keystatic field — not hardcoding three `<p>` tags.

### 3.5 Design system as it stands

Tokens live **only** in `app/globals.css` `@theme` and are AA-checked:

```
bg #fffbf7 · surface #f6ede6 · line #eadcd2 · ink #2b2320 · muted #6b5d57
rose #a3445c · rose-dark #8a3549 · rose-soft #f3dfe3
gold #d9a441 · gold-text #8a6418 · sage #52705f · sage-soft #e3ebe5 · sage-ink #3b5546
radius-card 1.25rem · shadow-soft / shadow-lift · font: Outfit (single family)
```

The palette and type are **not** the problem. Keep them. The problems are composition and content density.

**Observed on the live site, 2026-11-27 (desktop 1280 + mobile 390):**

1. **Every image is a placeholder card** — "Hero photo / Placeholder - real photo coming". Product, nail and gallery images are the same pastel card with a circle. This alone makes the site look unfinished.
2. **Four sections are a heading over empty space** — "What we make", "Loved right now", "Nails, done with care", "Our work" each occupy a full viewport with nothing visible in it. (Some of this is the `.reveal` opacity-0 pattern not firing in a static capture — **verify it is not also invisible for real users and for crawlers/no-JS**.)
3. **The hero is two competing objects** — a 4:3 placeholder panel plus a small floating butterfly card, which reads as an afterthought rather than the signature moment.
4. **Service-area badges sit between the hero and the first product** — correct for the brief, but they push the shop down the page on mobile.
5. **Flat rhythm** — every section heading is `text-3xl/4xl font-semibold`; every card is the same rounded box with a soft shadow. Nothing is louder than anything else, so the eye has no path.
6. **No proof** — `testimonials.json` is empty, there are no prices on the home page, no "how ordering works", no delivery/courier expectation set.
7. **Footer is dense** — three columns of 12px text, including a fake email address.
8. **The catalogue is invented.** The five products (`Sunset Stack R180`, `Bedazzled Tumbler R350`, …) are not the owner's products. The real ones are four small pieces at R20–R30 (§3.6a). Nothing on the site currently matches what the business actually sells.
9. **The brand mark is a placeholder.** `components/brand/ButterflyMark.tsx` is a simple rose SVG with the comment *"Replace with the owner's logo SVG when supplied."* The real logo (§3.6a) is an ornate pink-and-gold butterfly with a high-contrast serif wordmark — a completely different register from Outfit.

**Design consequence of the real material:** the brand is *heirloom craft*, not clean-startup. Gold, blush, serif display type and small affordable pieces. The current clean-sans/rose system is competent but reads like a template. Chunk P3 may introduce **one serif display face for headings** (body stays Outfit) if contrast holds — that single change does more than any layout tweak.

### 3.6 CLIENT FACTS — read off the owner's material, 2026-11-27

Source: the owner's Google Business profile and product-catalogue screenshots, staged in `assets/owner-drop-2026-11-27/`. **Do not re-ask for what is already here.** Anything marked **CONFIRM** needs the owner's word before it ships.

| Fact | Value | Field | Status |
|---|---|---|---|
| Business name | Butterflies @ Work | `settings.businessName` | ✅ |
| Email | `info@butterfliesatwork.co.za` | `settings.email` | ✅ replaces `orders@example.com` |
| Address | 34 Melville Street, Southdale (Johannesburg South) | **new** `settings.address` | **CONFIRM** — may be a home address, see §3.6b |
| WhatsApp link | `https://wa.me/message/FKVDVCCVMXW6C1` (decoded from the owner's own QR) | **new** `settings.whatsappLink` | ✅ link, ❌ number |
| WhatsApp digits | not supplied | `settings.whatsapp` | **BLOCKED** |
| Instagram / Facebook / TikTok | not supplied | `settings.instagram` etc. | **BLOCKED** — leave empty, do not invent |
| Opening hours | Mon–Fri 09:00–17:00 · Sat 09:00–13:00 · Sun closed | `settings.bookingHours` + **new** `openingHours` | ⚠️ conflicts, see §3.6b |
| Founders | "a mother-daughter duo" — Emma (handmade crafts) and Cathy (admin support & mentorship) | `about.founders` | ✅ one line, per brief §4 |
| Brand story | "transformation is at the heart of everything we do… nurturing talent, creating with passion and empowering entrepreneurs from a young age" | `about.story[]` | ✅ rewrite from this, do not copy verbatim beyond a sentence |
| Voice | "Always with integrity… Always with passion… Always with purpose." · "We'd love you to Flutter-By 🦋" | `settings.tagline` / CTA band | ✅ |
| Products | **4 real items, R20–R30** — see §3.6a | `content/products/` | ✅ replace all 5 invented ones |
| Nail service prices | not supplied | `content/nail-services.json` | **BLOCKED** — do not publish invented prices as real |
| Logo | `assets/owner-drop-2026-11-27/logo-butterflies-at-work.jpg` | `app/icon.svg`, `ButterflyMark` | ✅ needs vectorising / trimming |
| Testimonials | none supplied | `testimonials.json` → `items: []` | leave empty; do not fabricate |

#### 3.6a The real catalogue (this replaces the invented one)

| Product | Price | Photo in `assets/owner-drop-2026-11-27/` | Notes |
|---|---|---|---|
| Cellphone Charm | **R20** | `product-cellphone-charm-blue.png` | Blue bead mix; colours vary |
| Phone Charm & Earrings | **R30** | `product-phone-charm-earrings.png` | "Matching set: phone charm + earrings" |
| Bible Bookmark | **R30** | `product-bible-bookmark.png` | "Variety of colours and designs" |
| Adjustable Bracelet | **R30** | `product-bracelet-pink-butterfly.png` **and** `product-bracelet-white-butterfly.png` | "Bracelet to fit any wrist"; two colourways → one product, two gallery images |

Keep the existing slugs where the item still exists (`blush-anklet` → Adjustable Bracelet is defensible); create new slugs for the rest. **Delete** `sunset-stack`, `bedazzled-tumbler`, `ocean-charm`, `custom-name-bracelet` or repurpose them — but never leave a product the business does not sell. Deleting is safe here: the site is a `noindex` preview, so no URLs are indexed yet.

#### 3.6b Three conflicts to resolve, not paper over

1. **Hours.** `settings.bookingHours` says "Tuesday to Saturday, 9:00 to 17:00". The real hours are **Mon–Fri 9–17, Sat 9–13, Sun closed**. Worse, `settings.timeWindows` offers "Afternoon (14:00 to 17:00)", which is **outside Saturday hours** — the booking form would accept a Saturday 14:00 request for a closed business. Fix the copy *and* the window logic (weekday windows vs Saturday morning/midday only).
2. **WhatsApp.** The zod schema requires `whatsapp` to be `/^\d{10,15}$/`, so the `wa.me/message/…` short link cannot live there. Preferred fix: add `whatsappLink` (string, optional) and have the FAB and every CTA prefer it, falling back to digits. It keeps the number private and matches the QR the owner already prints.
3. **Address.** 34 Melville Street, Southdale may be a home address. Publishing it in the footer and in `LocalBusiness` JSON-LD exposes a residence. **Ask first.** If declined: keep the address out of the page and use "Johannesburg South" plus the service-area rules; the JSON-LD can use areaServed without a street address.

#### 3.6c Consent check on the two people photos

The brief (§4) requires written consent for brand logos and for photos of people.

- `emma-showcase-jd-store.jpg` — Emma in a **JD Sports** uniform, inside a JD store, with JD logos prominent. This is a third-party brand and someone else's premises. **Do not publish** unless the owner confirms both Emma's consent *and* permission to show JD branding. Safer: crop to the customised phone case in her hands.
- `emma-working-bedazzling.jpg` — close-up of hands bedazzling a case, a customer's bag in frame, part of a face. Best "our craft" candidate **if cropped to hands and work surface**, with consent confirmed for anyone recognisable.

If neither clears, use the logo and product photography only. A studio page does not need a face to feel human.

**Where the real values come from:** the owner's own message, profile or price list. If a value arrives as a screenshot, OCR it with `tesseract` and **diff it by eye** before writing.

### 3.7 Imagery rules

#### The owner drop — what each file is

All in `assets/owner-drop-2026-11-27/`. Nothing here is web-ready.

| File | Size | What it is | Treatment |
|---|---|---|---|
| `logo-butterflies-at-work.jpg` | 1280×720 | Full lockup: ornate butterfly + serif wordmark on cream | Trim to content; extract the butterfly alone for the header mark; vectorise or use a 2× PNG. Do **not** put the JPG in the header |
| `product-cellphone-charm-blue.png` | 750×905 | Catalogue screenshot; photo occupies rows 0–750 | `magick in.png -crop 750x750+0+0 +repage` |
| `product-bible-bookmark.png` | 750×982 | rows 0–750 | same square crop |
| `product-bracelet-pink-butterfly.png` | 750×979 | rows 0–750 | same square crop |
| `product-bracelet-white-butterfly.png` | 750×839 | rows 0–596 | `-crop 750x596+0+0` |
| `product-phone-charm-earrings.png` | 750×819 | rows 0–583 | `-crop 750x583+0+0` |
| `business-profile-hours-story.png` | 750×1112 | **Text source** — hours + brand story | Read it, don't publish it |
| `business-profile-address.png` | 750×407 | **Text source** — address + email | Read it, don't publish it |
| `whatsapp-qr.png` | 127×120 | WhatsApp QR | `zbarimg -q --raw` → `https://wa.me/message/FKVDVCCVMXW6C1` |
| `emma-showcase-jd-store.jpg` | 750×488 | Emma in JD uniform, JD store | **Consent risk — see §3.6c** |
| `emma-working-bedazzling.jpg` | 750×991 | Hands bedazzling a case | **Consent risk — see §3.6c**; crop to hands if cleared |

**Resolution ceiling:** every product photo is **750 px wide**. That is enough for a card at 2× up to 375 CSS px, and *not* enough for a full-bleed desktop hero. So the hero must lead with typography and the logo, with product photography as cards — do not upscale.

#### Rules

- **Never present AI-generated images as the owner's products or nail work.** `ROUTER.md` bans ComfyUI for product/nail imagery. This is a trust rule, not a taste rule.
- **Real photos:** drop into `public/images/`, run `scripts/optimise-images.sh` (strips EXIF/GPS, auto-orients, ≤2400px, sRGB, AVIF/WebP). Alt text must describe the actual photo — every "Placeholder for…" string must disappear.
- **No photos yet?** Replace the pastel "Placeholder - real photo coming" card with a **brand illustration** that is obviously not a photograph (bead-pattern SVG, butterfly mark, palette swatch) — or a clean tonal block with the product name and price. Never a stock photo pretending to be their work.
- **Keep Keystatic's folder layout** — it rewrites images to `products/<slug>/images/<n>/src.jpg`, `gallery/<slug>/image.jpg`, `nails/services/<n>/image.jpg`.
- **Consent:** `consentOnFile: false` gallery items must not ship (already enforced — keep it).

### 3.8 Tools available on this machine (creative hub)

| Tool | Use here |
|---|---|
| `magick` / `vips` | resize, crop, sRGB, strip EXIF, AVIF/WebP |
| `tesseract` | OCR a price list or business card the owner sends |
| `ffmpeg` | trim/re-encode any video the owner sends for a hero loop |
| Blender 5.2 | **only if approved** — a static hero/OG render, never a WebGL route bundle |
| `hyperframes` + `media-use` | post-launch launch reel from real photos |
| `papercraft` skill | hinge/shadow rules for the existing `HeroUnfold` SVG (not a rebuild) |
| puppeteer-core + `/usr/bin/chromium` | screenshots, form e2e, axe — resolves from `~/node_modules` |

### 3.9 The markdown files and what each is for

| File | Purpose | Read it when |
|---|---|---|
| `CLAUDE.md` | Rules, commands, non-negotiables, definition of done | Every session |
| `ROUTER.md` | Task → doc/skill/tool routing + gates | Before starting a task |
| `PROMPT.md` | The original build phases 0–8 | Only for historical context |
| `state.json` | Phase status, decisions, launch blockers | Every session |
| `docs/00-client-brief.md` | The client's actual brief (source of truth for copy/scope) | Copy and scope questions |
| `docs/01-scope-creative-studio.md` | Sitemap, journeys, section placement | Route/section changes |
| `docs/02-creative-components.md` | Palette, signature, motion budget | Visual changes |
| `docs/03-content-model.md` | Content schema + Keystatic mapping | Adding any field |
| `docs/04-owner-content-checklist.md` | What to ask the owner for | Gathering facts/photos |
| `assets/owner-drop-2026-11-27/` | The owner's real material — 11 files, inventoried in §3.7 | Chunks P1–P2 |
| **`PROMPT-REDESIGN.md`** | **This file** | Now |

---

## 4. CONSTRAINTS

**Hard don'ts**

1. **Do not invent** a phone number, email, price, testimonial, founder name, address, photo, or product. Ever. Missing facts are reported as blocked.
2. **Do not use AI-generated imagery as product or nail photography.** No ComfyUI, no stock photos passed off as their work.
3. **Do not publish the street address** until the owner confirms it is a business address, not a home (§3.6b). Until then: "Johannesburg South" + service areas.
4. **Do not publish the JD store photos** without both Emma's consent and permission to show JD branding (§3.6c). Crop to the product if in doubt.
5. **Do not offer booking windows outside opening hours.** Saturday closes at 13:00 (§3.6b).
6. **Do not leave an invented product or price live.** If the owner sells four things at R20–R30, the site sells four things at R20–R30.
7. **Do not hardcode content in components.** Prices, images, copy the owner might edit → `content/` + `lib/content/schema.ts` + `keystatic.config.ts`.
8. **Do not add a cart, checkout, or payment SDK.** Out of scope at launch.
9. **Do not reverse architecture:** App Router, `lib/content/` as the only reader, Tailwind tokens in `@theme`, Server Actions for forms.
10. **Do not remove or bury the service-area rules** (nails = Johannesburg & surrounds only; products ship SA-wide, courier separate and paid by the customer) or the WhatsApp FAB.
11. **Do not rename slugs that stay live** (`blush-anklet`, `gel-overlay`, …). Removing an invented product is allowed and expected (§3.6a) — the site is not indexed yet.
12. **Do not add a client state library**, or any dependency without a one-line justification.
13. **Do not add heavy JS to route bundles.** No three.js/WebGL. Signature JS ≤ 15 KB gzip, after LCP.
14. **Do not break accessibility:** AA contrast (give numbers), visible focus, labels, alt text, 44px tap targets, reduced-motion path for every animation.
15. **Do not build Business Support or Remote Ready anything.**
16. **Do not commit secrets.** `.env*` is gitignored; keep it that way.
17. **Do not leave placeholder strings** like "Placeholder for…" in shipped HTML — they are a launch blocker, tracked in `state.json`.
18. **Do not claim a gate passed without running it.** `pnpm build` output or it didn't happen.

**Do**

- Mobile-first at **390×844** and **360×740**; check no horizontal scroll and that the FAB never covers a CTA.
- Prefer **fewer, stronger** sections over more sections.
- Keep copy short, warm, growth-language; every CTA is a verb (Order / Book / Enquire).
- Update `state.json` when a gate passes.

---

## 5. OUTPUT FORMAT

For **every chunk**, reply in exactly this shape:

```
## Chunk P<n> — <name>

**Changed**
- path — what and why (one line each)

**Before → after**
- <the specific thing that got better>

**Gate**
- `pnpm build` → pass/fail (paste the last 5 lines)
- `pnpm lint && pnpm tsc --noEmit` → pass/fail
- screenshots: /tmp/<chunk>-desktop.png, /tmp/<chunk>-mobile.png (390×844)

**Blocked on owner**
- <fact/photo still missing, or "none">

**Next**
- Chunk P<n+1> — <name> (wait for go-ahead)
```

Then **stop**. Do not roll into the next chunk.

---

## 6. CHUNKS — run in order, one per turn

### Chunk P0 — Facts and schema (no visual change)

**Do**
1. Read `CLAUDE.md`, `state.json`, `docs/04-owner-content-checklist.md`, and §3.6 of this file.
2. Write the verified values from §3.6 into `content/settings.json` and `content/about.json`. Email becomes `info@butterfliesatwork.co.za`.
3. Add the three new fields properly — `zod` schema, `keystatic.config.ts`, and any reader/type:
   - `whatsappLink` (optional string, e.g. `https://wa.me/message/FKVDVCCVMXW6C1`)
   - `address` (optional string) — **do not populate until the owner confirms** (§3.6b)
   - `openingHours` (structured: weekday, Saturday, Sunday)
4. Fix the hours conflict: correct `bookingHours` copy **and** make `timeWindows` weekday-aware so Saturday offers no afternoon slot (§3.6b).
5. Point the FAB and every WhatsApp CTA at `whatsappLink` when present, falling back to digits. Keep `whatsappIsPlaceholder: true` until real digits arrive.
6. `grep -rn "example.com\|27000000000\|Placeholder" app components content` and list every hit.

**Gate:** build + lint + tsc pass; no `example.com` / `27000000000` in `app components content`; a Saturday booking cannot select 14:00–17:00; the report lists exactly what is still blocked (digits, socials, nail prices, address permission).

---

### Chunk P1 — Catalogue truth

**Do**
1. Replace `content/products/*.json` with the four real items in §3.6a — R20, R30, R30, R30 — `priceFrom: false`, `available: true`, `leadTime: "Made to order"`, options for colour where the owner listed "variety of colours".
2. The two bracelet photos are **one product with two gallery images**, not two products.
3. Remove the invented products. Keep a slug only if the same item still exists; otherwise delete the file and any `home.json` reference to it.
4. Alt text describes the actual piece ("Pink macramé bracelet with a gold butterfly charm"), never the old placeholder text.
5. Nail services: the five services are plausible, the **prices are not confirmed**. Ask; if unconfirmed, set `priceFrom: true`, keep them on the blocked list, and do not present them as final.

**Gate:** every product on the site is one the business actually sells, at the quoted price; `grep -rn "Sunset Stack\|Bedazzled Tumbler\|Ocean Charm" app components content` is empty; build passes.

---

### Chunk P2 — Imagery and the brand mark

**Do**
1. Crop every product screenshot using the row values in §3.7, then `scripts/optimise-images.sh`. Place them in Keystatic's layout (`products/<slug>/images/<n>/src.jpg`).
2. Logo: trim the cream border, extract the butterfly alone for the header, replace `app/icon.svg` and `ButterflyMark`. It must stay legible at 32 px and crisp at 2×. Vectorise if you can; otherwise a tight 2× PNG with the cream removed.
3. Hero: **typography and logo lead**, one product image supports. Never upscale a 750 px photo to full-bleed (§3.7).
4. Gallery: rebuild from the real product photos; add the two Emma photos **only if §3.6c clears**. Fewer real items beats twelve fakes.
5. Delete every "Placeholder - real photo coming" asset from `public/images/` once replaced.

**Gate:** zero placeholder cards or strings; logo sharp at 32 px and 2×; every alt describes real content; mobile LCP ≤ 2.5 s; screenshots show only real imagery.

---

### Chunk P3 — Hero and above the fold

**Do**
1. Make the hero **one** focal object: typography + logo, with product photography as the supporting card. Not two competing panels.
2. Optionally introduce **one serif display face** for headings (body stays Outfit) to match the wordmark — state the AA contrast numbers for any pairing you add.
3. Tighten the mobile stack: headline → sub → one primary CTA + one secondary → service-area badges → first product within ~2 screens.
4. Keep the headline unless the owner has approved new copy.
5. Verify `.reveal` never hides content permanently: no-JS, crawler, and reduced-motion must all show the final state.

**Gate:** 390 px screenshot shows headline, both CTAs and a product entry point without excessive scroll; reduced-motion shows final states; no CLS; build passes.

---

### Chunk P4 — Home composition and rhythm

**Do**
1. Give the page a **visual hierarchy**: one loud section (hero), one dense section (products with prices), one editorial section (nails), one quiet section (gallery strip), one closing CTA.
2. Replace "empty heading + blank space" sections with **content-dense** layouts: 3–4 product cards with prices, 3 service cards, a 6-image gallery strip.
3. Add a short **"How ordering works"** (choose → confirm on WhatsApp → made to order / courier) — CMS-driven, because it is copy the owner may edit.
4. Price anchoring sourced from the JSON: "From **R20**", not typed.
5. Reduce footer density; keep the service-area lines and one contact block with the real email.

**Gate:** every section has visible content at 390 px and 1280 px; no heading-over-blank-space; all copy comes from `content/`; build passes.

---

### Chunk P5 — Inner pages

**Do**, in this order, one page per commit:
1. `/beaded-crafts` + `[slug]` — cards with price and "Made to order"; detail page with a clear order CTA and real colour options.
2. `/nails` + `/nails/book` — prices, durations, Jhb rule at the top of the form **and** the required checkbox; no dead ends; Saturday windows correct.
3. `/custom-orders` — real examples (the bedazzled case is the strongest), explain the process, keep the form short.
4. `/our-work` — filter + lightbox already work; improve grid rhythm and captions.
5. `/about-contact` — the real mother-daughter story, one founders line, contact block with working WhatsApp link and real email; address only if approved.

**Gate:** all routes build; each page has one obvious primary CTA; keyboard-only pass on the three journeys; `consentOnFile:false` absent from HTML.

---

### Chunk P6 — Proof and conversion

**Do**
1. Testimonials: render **only** real, permissioned ones. If none, do not fake a section — use a different trust signal ("reply within 1 business day", service-area clarity, "made to order in 3–5 days").
2. One consistent contact block (WhatsApp / email / Instagram) reused in footer and about-contact, all sourced from `settings.json`.
3. Confirm the WhatsApp FAB prefill is contextual and the link is the owner's real one.
4. JSON-LD `LocalBusiness` + `Product` + `Service` reflect the real values; include the address **only** if approved (§3.6b).

**Gate:** no empty `items: []` section rendered; every contact link opens the right destination; rich-results validate; build passes.

---

### Chunk P7 — QA, deploy, handover

**Do**
1. `pnpm build && pnpm lint && pnpm tsc --noEmit`.
2. Mobile pass 390×844 + 360×740 on every route; screenshots into `/tmp/qa-*`.
3. axe pass; keyboard-only run of order / booking / contact.
4. Lighthouse mobile: LCP ≤ 2.5 s, CLS < 0.05.
5. Deploy preview: `netlify deploy --build` (retry on `EAI_AGAIN` / next/font fetch flakes).
6. Production only when every §3.6 row is either confirmed or deliberately omitted: `netlify deploy --prod --build`, remove `NEXT_PUBLIC_NOINDEX`, set `NEXT_PUBLIC_SITE_URL` to the real domain.
7. Update `state.json`: phases, `verified`, and strike the launch blockers now resolved. Update `docs/04-owner-content-checklist.md`.

**Gate:** Definition of Done in `CLAUDE.md` + the checklist in §7 below.

---

## 7. ACCEPTANCE CHECKLIST (copy into the final report)

- [ ] No placeholder contact values anywhere in shipped HTML (`example.com`, `27000000000`, `orders@example.com`)
- [ ] Real email `info@butterfliesatwork.co.za` in the footer and contact page
- [ ] Every product on the site is one the business sells, at the quoted price (R20–R30)
- [ ] No invented product, price, testimonial or founder name anywhere
- [ ] No string "Placeholder" / "real photo coming" in shipped HTML or image cards
- [ ] Every image has real, descriptive alt text
- [ ] Real logo in the header and favicon; legible at 32 px
- [ ] Nail area rule visible on `/nails` and at the top of `/nails/book`
- [ ] Courier rule visible on product paths and footer
- [ ] WhatsApp FAB present on every route and opens the owner's real chat link
- [ ] No booking window offered outside opening hours (Sat closes 13:00)
- [ ] Street address appears only with the owner's explicit approval
- [ ] No JD-branded photo published without both consents
- [ ] All prices come from `content/`, none typed in JSX
- [ ] No section renders as heading-over-blank-space at 390px
- [ ] Reduced-motion shows final states; no content hidden without JS
- [ ] AA contrast numbers stated for any new colour pair
- [ ] `pnpm build`, `pnpm lint`, `pnpm tsc --noEmit` pass
- [ ] Mobile LCP ≤ 2.5 s, CLS < 0.05
- [ ] No Business Support / Remote Ready strings (`grep -ri "remote ready\|business support" app components content` = empty)
- [ ] `state.json` updated; blockers listed honestly

---

## 8. APPENDIX — the framework this file is built on

**Five parts of a prompt.** Identity (who Claude is) → Task (what, specifically) → Context (what it can't know) → Constraints (what to avoid) → Output Format (the shape of the answer). Identity and context are persistent; task, constraints and format are per-request.

**Shortcut.** Simple task → Task only. Creative → Identity + Task + Constraints + Format. Complex → all five. Ongoing project → identity/context live in files (`CLAUDE.md`, `state.json`, `docs/`), and each prompt carries only Task + Constraints + Format.

**Chunking.** One prompt, one clear thing. If a project is bigger than a prompt, break it into steps, review between steps, and redo only the step that failed. This is why §6 is eight chunks and not one paragraph.

**Chunking data.** Give structure first, then sections in order, then work across everything. This is why §3.2–§3.9 exist: Claude gets the map before the job.

**The rule this whole file obeys:** *the folder is memory, the prompt is direction.*

---

*Created 2026-11-27. Source of the framework: client's coaching lesson 1.3, "How to Structure Any Prompt". Repo facts verified against the codebase and the live site on the same date.*
