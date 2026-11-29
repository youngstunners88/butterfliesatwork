# The Flow imagery pack

The catalogue looks good with your real product photos. It looks *fashion* when the same
pieces are on people. We can't photograph a model for every piece, so we generate editorial
"styled on" shots in Google Flow and label them honestly in the UI
(**"AI-styled · piece is real"**).

This file is the prompt pack plus the two commands that wire the results in.

---

## 0. The rules (do not skip)

1. **Never** let an AI shot replace a real product photo. Real photos stay first; AI shots are
   extra gallery frames on the product page.
2. Every AI frame shows the badge in the UI. Never crop or overlay it away.
3. No fake claims: don't use these in ads as "our customers". They're styling images.
4. Keep faces generic — no recognisable real person, no celebrity likeness.
5. No brand logos, no text on clothing, no other jewellery competing with the piece.

---

## 1. The common block

Paste this at the start of *every* prompt, then add the per-product line. Consistent casting,
grade and lens is what makes the set feel like one campaign rather than ten random images.

```
Editorial jewellery campaign photograph, shot on a Canon R5 with an 85mm f/1.4 lens,
natural window light from the left, soft warm bounce fill, shallow depth of field with the
product tack-sharp. South African studio setting: warm cream plaster wall, soft linen, a
hint of dried pampas in the far background. Colour grade: warm highlights, gentle rose and
sand tones, fine film grain, no heavy contrast. Subject: a stylish young South African adult
in their early twenties, natural skin texture with visible pores, minimal dewy makeup,
relaxed and genuinely happy, candid expression — not a stock-photo smile. Wardrobe: plain
cream, sand or oatmeal linen, cotton or knit, neutral and unbranded, so the jewellery is the
only colour. Framing: 4:5 portrait, subject from mid-chest up (or hands/ears/neck for a
close crop), generous negative space. Photorealistic, no text, no watermarks, no logos.
```

**Negative prompt** (Flow accepts one, or append with "avoid:"):
```
plastic skin, over-smoothing, airbrushed, extra fingers, deformed hands, warped jewellery,
floating beads, text, watermark, logo, brand marks, harsh flash, heavy HDR, oversaturated,
cartoon, 3D render, illustration, double earrings that don't match, distorted face
```

### Casting variety across the set

Change **one** thing per image so the catalogue feels like a shoot, not a clone:

| Shot | Subject |
|---|---|
| 1 | Young woman, deep brown skin, short natural coils |
| 2 | Young man, medium brown skin, close-cropped hair |
| 3 | Young woman, light brown skin, long braids |
| 4 | Young woman, deep brown skin, head wrap |
| 5 | Young man, light brown skin, glasses |
| 6 | Young woman, Indian South African, dark wavy hair |
| 7 | Young woman, Coloured South African, curly bob |
| 8 | Hands-only macro, no face |

---

## 2. Per-product lines

Append one of these to the common block.

### Cellphone Charm — `cellphone-charm`
```
Close crop on a held smartphone: the person's hand and forearm fill the frame, phone angled
towards camera, and the beaded phone charm hangs clearly from the phone's strap loop, all
beads visible and in focus. Manicured natural nails, one thin gold ring. Background falls
off into warm cream blur.
```

### Phone Charm & Earrings set — `phone-charm-earrings`
```
Three-quarter portrait of a young woman laughing, looking slightly off camera, wearing the
lime-green and black beaded drop earrings; her hand is raised near her jaw holding a phone
with the matching beaded charm visible. Both pieces in focus, earrings catching the window
light.
```

### Bible Bookmark — `bible-bookmark`
```
Overhead-ish three-quarter shot: the person sits at a pale wooden table with an open Bible,
the beaded bookmark with letter beads lying across the page, their hand resting beside it.
Warm morning light, a mug of tea just out of focus. Hands and bookmark sharp.
```

### Adjustable Bracelet — `adjustable-bracelet`
```
Close crop on a wrist and hand: the braided cord bracelet with the butterfly charm sits on
the wrist, the person's other hand gently touching the sliding knot to adjust it. Visible
skin texture, fine wrist hair, natural nails. Soft cream background.
```

### Butterfly Stretch Bracelet — `stretch-bracelet`
```
Two hands loosely clasped at chest height, the blue-and-lilac beaded stretch bracelet with
its silver butterfly charm on the near wrist. Sleeve of an oatmeal knit pushed up. Warm
window light across the beads.
```

### Beaded Drop Earrings — `beaded-earrings`
```
Tight profile-to-three-quarter portrait, one ear in sharp focus wearing the beaded drop
earring, hair tucked behind the ear, the second earring just visible and slightly soft.
Neck and jawline lit from the window side.
```

### Smiley Cord Bracelet — `cord-charm-bracelet`
```
Candid close shot of a wrist resting on a denim knee, the black knotted cord bracelet with
the glossy red smiley charm turned towards the camera. Relaxed hand, natural nails, warm
afternoon light, background out of focus.
```

---

## 3. Settings in Flow

- **Aspect ratio:** 4:5 portrait (or 3:4 and we crop).
- **Resolution:** highest available — we downscale to 1400 px, never upscale.
- **Variants:** generate 4 per prompt, keep the one where the jewellery geometry is actually
  correct. Warped beads are the most common failure; reject them, don't "fix it later".
- **No video needed.** These are stills. If you do use Veo, export a frame, not a clip.

---

## 4. Getting them onto the site

Save each keeper with the product slug as the folder name:

```
assets/flow-in/cellphone-charm/shot-1.jpg
assets/flow-in/cellphone-charm/shot-2.jpg
assets/flow-in/bible-bookmark/shot-1.jpg
...
```

Optionally add `alt.txt` in the same folder — one line per image, in filename order. If you
skip it, a sensible alt is generated from the product name (screen readers need *something
true*, and "AI-generated model wearing X" is true).

Then:

```bash
pnpm ingest-images
```

It crops the letterbox bars Flow sometimes leaves, resizes to 1400 px wide, strips metadata
(no GPS), writes `public/images/products/<slug>/styled/<n>.jpg`, and updates
`content/products/<slug>.json` → `styledOn[]`.

Restart `pnpm dev` and the product pages will show the extra frames, with the AI badge and a
first-frame hover crossfade on the catalogue cards.

To remove them later, delete the `styledOn` entries in the product JSON (or the folder and
re-run).

---

## 5. Why this shape

- **One campaign, one grade.** Ten unrelated images look like stock photography; one common
  block across eight shots reads as a lookbook.
- **The product stays the hero.** Every prompt puts the piece tack-sharp and the person
  soft-edged around it.
- **Honest by construction.** The `aiGenerated: true` flag and the UI badge mean the claim is
  structural, not a promise someone remembers to keep.
