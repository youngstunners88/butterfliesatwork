# Content model: the owner edits these, never React

All content lives in `content/` (JSON) and `public/images/` (photos). Components read content **only** through `lib/content/index.ts`, which validates with zod at build time, so a bad edit fails the build with a readable message instead of breaking the live site. Moving to Sanity/Payload later means rewriting `lib/content/index.ts` only.

**Owner editing UI (DECIDED 2026-11-27, built):** [Keystatic](https://keystatic.com), a free git-based CMS. It adds an admin at `/keystatic` that reads and writes these same JSON files and image folders. There is no database and no monthly cost, and the files stay plain JSON for a future Sanity/Payload move. Alternative: Decap CMS or TinaCMS. Fallback: edit the JSON on GitHub's web editor (documented in `OWNER-GUIDE.md`).

```
content/
  settings.json        # business name, tagline, whatsapp (digits, may be empty) + whatsappLink (wa.me/message link, preferred; one of the two required), email, address (empty until owner approves publishing it), openingHours {weekdays,saturday,sunday: {closed,open,close}}, timeWindows [{label,start,end}] (a slot is offered only on days it fits inside openingHours), socials, service-area copy, courier copy, response-time promise
  home.json            # hero headline/sub, hero image, featured product slugs, featured service slugs, gallery picks
  products/*.json      # one file per beaded/custom item
  nail-services.json   # ordered list of services
  gallery/*.json       # one file per image (image + caption + category + consent flag)
  testimonials.json    # [] at launch; section hides when empty
  about.json           # story paragraphs, founders line
```

### `products/<slug>.json`
```json
{ "name": "Adjustable Bracelet", "category": "beaded",  // slug = file name; category: beaded | custom
  "price": 180, "priceFrom": false, "currency": "ZAR",
  "summary": "Hand-strung glass beads in warm sunset tones.", "details": "Stretch fit, ~17cm. Made to order in 3–5 days.",
  "images": [{ "src": "/images/products/adjustable-bracelet/images/0/src.jpg", "alt": "Pink braided cord bracelet with a gold-edged pink enamel butterfly charm" }],
  "options": [{ "name": "Size", "values": ["S", "M", "L"] }],
  "available": true, "featured": true, "sort": 10 }
```
### `nail-services.json`
```json
[{ "slug": "gel-overlay", "name": "Gel Overlay", "price": 250, "priceFrom": true, "durationMins": 60,
   "summary": "Strength and shine on your natural nails.", "image": "/images/nails/services/0/image.jpg", "imageAlt": "...", "featured": true }]
```
### `gallery/<id>.json`
```json
{ "image": "/images/gallery/beaded-market-01/image.jpg", "alt": "...", "caption": "Spring market stall, Rosebank",
  "category": "beaded", "date": "2026-10-04", "consentOnFile": true }
```
`consentOnFile: false` → the image is **excluded from the build** (brief §4 permissions rule, enforced in code).

**Image paths follow Keystatic's layout. Don't invent your own** (Keystatic renames files on first save otherwise):
- products: `public/images/products/<slug>/images/<n>/src.jpg`
- gallery: `public/images/gallery/<id>/image.jpg`
- nail services: `public/images/nails/services/<n>/image.jpg`
- home hero: `public/images/brand/heroImage.jpg`
Real photos go in through `/keystatic` (or drop them in this layout and run `scripts/optimise-images.sh`). Product cards show landscape photos whole automatically (sizes are read from the files at build time).

**Rules:** prices are numbers (no "R" in data). Every image needs `alt` (zod-required, min 8 characters). Slugs are kebab-case and unique.
