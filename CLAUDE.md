# Butterflies @ Work – Creative Studio Website

> **Session start:** read `state.json` → `ROUTER.md` → only the `docs/` file the router names. Phase prompts are in `PROMPT.md`. The full brief is `docs/00-client-brief.md`; the Business Support / Remote Ready parts are OUT OF SCOPE.

## What this is
Next.js 15 (App Router) + Tailwind + TypeScript site for the Creative Studio only: handmade beaded crafts, customised/bedazzled products, and nail services (Johannesburg & surrounds). Brand-first, products/services lead, warm professional tone. Mobile-first. Easy for non-technical owner to update content.

## Core commands
- Install: `pnpm install` (pnpm 9 is in `~/.local/bin`; elsewhere `npm i -g pnpm@9`)
- Owner editor: `pnpm dev` → http://localhost:3000/keystatic
- Dev: `pnpm dev`
- Build (must pass before claiming done): `pnpm build`
- Lint + typecheck: `pnpm lint && pnpm tsc --noEmit`

## Non-negotiables
- Never invent Business Support or Remote Ready pages/sections.
- Service area rules must appear clearly and early: Nails = Johannesburg & surrounds only; Physical products = shipped SA-wide (courier cost separate, paid by customer).
- WhatsApp floating button or persistent contact option on every page.
- All product/service prices and images must be CMS-driven or easy JSON/MD so the owner can change them without code.
- Forms: simple order request + nail booking enquiry (no full e-commerce cart at launch). Confirmation + follow-up language must be clear.
- Design: generous white space, one cohesive warm palette, high-quality photography priority, clear Order / Book / Enquire CTAs.
- Accessibility and mobile performance are required, not optional.
- Never present AI-generated images as the owner's products or nail work. Gallery images with `consentOnFile: false` never ship.

## Architecture decisions (do not reverse without asking)
- Next.js App Router + Tailwind + shadcn/ui (or equivalent clean components).
- Content: MDX or simple JSON/YAML for products + gallery at launch; prepare for Sanity/Payload later without rebuild. All reads go through `lib/content/`.
- Forms: native + Resend or Formspree (or similar) for email delivery to owner. No heavy backend required for v1.
- Booking: simple form with preferred date/time + notes; later can swap to Cal.com embed.
- Images: optimised, with clear alt text and captions. Placeholder structure ready for real photos.
- Creative: one signature moment (hero butterfly unfold) + light CSS details. No three.js/WebGL in route bundles. See `docs/02-creative-components.md`.

## Definition of done for any task
- `pnpm build` succeeds
- Mobile layout checked (or described accurately)
- Service-area and contact paths are obvious
- Owner can update prices/images/gallery without touching React components.
