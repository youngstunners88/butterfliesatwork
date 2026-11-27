# Scope: Creative Studio site (page + component plan)

## Sitemap (6 nav items, max 2 levels deep)
| Route | Purpose | Primary CTA | Service-area line shown |
|---|---|---|---|
| `/` | Brand promise, 3 entry tiles (Beaded / Custom / Nails), featured items, 4–6 gallery images, contact | Shop beadwork · Book nails | Both rules, in a strip under the hero |
| `/beaded-crafts` | Catalogue grid: image, name, short description, price | **Order** | Courier rule above the grid |
| `/beaded-crafts/[slug]` | Product detail: gallery, price, options (size/colour), care notes | **Order this** → `/order?item=slug` | Courier rule beside the price |
| `/custom-orders` | Customised + bedazzled: examples, "how it works" in 3 steps, starting prices | **Request a custom piece** → `/order?type=custom` | Courier rule |
| `/nails` | Finished-work images, service menu + prices, booking | **Book** → `/nails/book?service=slug` | **Jhb & surrounds only**, at the top |
| `/nails/book` | Booking request form | Submit | Repeated + required "I'm in Jhb or surrounds" checkbox |
| `/order` | Order / custom request form (prefilled from the query string) | Submit | Courier rule + delivery address fields |
| `/our-work` | Filterable gallery (Beaded · Custom · Nails · Events) + lightbox | Enquire on WhatsApp | none |
| `/about-contact` | Short story, founders in 1 line, contact form, email, WhatsApp, service areas | **Enquire** | Both rules |
| `/thank-you` | Confirmation per form type (`?type=order\|booking\|contact`): what happens next + WhatsApp | none | none |
| `/privacy` | POPIA notice (we collect names, phone numbers, addresses). Footer link only | none | none |

Nav (desktop and mobile sheet): Home · Beaded Crafts · Custom Orders · Nails · Our Work · About & Contact.
**Never add:** Business Support, Remote Ready, coaching, VA, or "coming soon" teasers for them.

> Deviation (implemented; still confirm with the owner): the brief's gallery filters (Creative Studio / Business & Community / Collaborations) are for the whole business. For the studio site we use **Beaded · Custom · Nails · Events & Collabs**.

## Persistent on every page
- `WhatsAppFab` (bottom-right, safe-area aware, 56px target). It uses a context-aware prefilled message: "Hi! I'm interested in {product/service/page}".
- `ServiceAreaNote` in the footer, with both rules in plain words.
- Header CTA: "Book nails" on desktop. On mobile, the FAB plus a sticky bottom CTA on product and nail pages.

## Component plan
**Layout:** `SiteHeader`, `MobileNav` (shadcn Sheet), `SiteFooter`, `WhatsAppFab`, `StickyCta` (mobile)
**Brand/creative:** `ButterflyMark` (inline SVG, wing hinge unfold), `BeadDivider` (SVG bead string), `Reveal` (IntersectionObserver + motion, no-op under reduced motion), `HeroUnfold` (see `02-creative-components.md`)
**Commerce-lite:** `ProductCard`, `ProductGrid`, `ProductGallery`, `Price` (ZAR via `Intl.NumberFormat('en-ZA',{style:'currency',currency:'ZAR'})`, supports "from"), `ServiceMenu`, `ServiceCard`, `ServiceAreaBadge` (variant `jhb` | `sa-courier`)
**Forms:** `OrderRequestForm`, `NailBookingForm`, `ContactForm`. All share `FormField`, a honeypot, a zod schema, a server action, and a `FormStatus` with a clear "request, not a confirmed order" message
**Gallery:** `GalleryGrid`, `FilterChips` (URL `?filter=` so it is shareable and SSR-safe), `Lightbox` (keyboard + swipe, focus trap)
**Trust:** `Testimonials` (renders nothing when the list is empty), `HowItWorks` (3 steps)

## Journeys mapped to UI
1. **Order a product:** `/beaded-crafts` → card → `/beaded-crafts/[slug]` (price + courier note) → "Order this" → `/order?item=slug` (product prefilled; qty, options, name, phone, email, delivery address, province) → server action → owner email + customer receipt (if Resend) → `/thank-you?type=order`: "We'll confirm availability and the courier quote on WhatsApp within 1 business day. No payment is taken on this site."
2. **Book nails:** `/nails` → service card → `/nails/book?service=slug` (service prefilled, preferred date ≥ tomorrow, time window, alt date, suburb, Jhb checkbox required, notes, inspo photo link optional) → `/thank-you?type=booking`: "This is a booking request. Your slot is confirmed only when we reply on WhatsApp."
3. **Custom piece:** `/custom-orders` → `/order?type=custom` (item type, description, colours, deadline, budget band) → thank-you.
Fallback on every form: "Prefer WhatsApp?" link with the form context prefilled.
