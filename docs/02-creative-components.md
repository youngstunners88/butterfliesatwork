# Creative components: what we have and how it is used here

Inventory source: `~/creative-hub/AGENTS.md` + `~/.claude/skills/`. The hub was built for **Quiet Money** (dark/gold, 1080×1920 video renders). Nothing there is copied in as-is. Every piece is either **adapted** (re-paletted, made web-runtime, made reduced-motion safe) or kept **offline** (renders that become static files).

**Rule: a creative element ships only if it passes the budget below.** Memorable comes from one signature moment plus consistent small details, not from many effects.

## Budget (enforced in Phase 6)
- LCP ≤ 2.5s and CLS < 0.05 on mobile (Lighthouse/PageSpeed, Moto G-class profile)
- Signature-moment JS ≤ 15 KB gzipped, loaded after LCP. **No three.js in any route bundle**
- Every animation has a `prefers-reduced-motion: reduce` path that shows the final state
- No autoplaying sound, ever

## The signature: "Take flight" (one moment, used once)
**HeroUnfold:** on first load, a butterfly made of folded card unfolds its wings on a hinge (papercraft language) above the brand line, then settles into a slow breathing idle. It is built as inline SVG wings with CSS 3D `rotateY` on a hinge plus soft layered shadows. There is no canvas and no WebGL. On reduced motion it renders the open state.
Route: **`papercraft` skill** (hinge motion, cut-edge and shadow rules) adapted to SVG/CSS, wing pattern drawn with **bead dots** to tie it to the beadwork.

## Supporting details (cheap, everywhere)
| Detail | Built from | Notes |
|---|---|---|
| `BeadDivider`: section separators as a strung-bead line that "threads" in on scroll | hub `anime/motion-presets.js` idea → rewritten as CSS/IO | Hub presets use the **anime v3 API** (`anime({targets})`) but the hub has **animejs 4.5** installed. Don't import them. Re-implement in CSS, or use anime v4 `animate()` only if CSS can't do it |
| `Reveal` stagger on grids | `QMMotion.staggerIn` pattern (opacity + 16px rise, 60ms stagger) | IntersectionObserver + CSS classes. Zero dependencies |
| Card hover "lift + sparkle" on bedazzled items | small CSS gradient sweep | Only on `(hover:hover)` devices |
| Nail gallery "polish swipe" reveal | CSS `clip-path` transition | Reduced motion: no swipe |

## Offline tools (produce files, add no runtime weight)
| Tool | Use here | Gate |
|---|---|---|
| **ImageMagick / libvips** (`~/creative-hub/apps/magick`, `vips`) | `scripts/optimise-images.sh`: strip EXIF (**GPS removal matters: nail photos may be taken at the home studio**), auto-orient, cap at 2400px long edge, sRGB, write to `public/images/...`. next/image handles the responsive AVIF/WebP | Run on every owner photo drop |
| **Tesseract** | OCR the owner's photographed price lists or handwritten menus into `content/*.json` drafts | Human check before commit |
| **Blender 5.2** (`blender-core`, `blender-lighting-lookdev`, `blender-rendering` skills; hub `blender/logo-reveal.py` as a structure reference only, since it is gold/QM) | OPTIONAL: render a beaded-butterfly hero still (AVIF) or OG image if the owner has no strong hero photo | Needs owner sign-off. Real photography always wins |
| **ffmpeg** | Compress any hero/promo loop (H.264 + AV1, ≤ 1.5 MB, muted, poster frame) | Only if a video is approved |
| **HyperFrames** (`hyperframes`, `media-use` skills) | Post-launch: 15s vertical launch reel for Instagram/WhatsApp Status from the site's own photos | Phase 8, optional |
| **stick-scene** skill | Not used. Its ink-doodle style clashes with "established, high-quality photography" | Reconsider only if the owner asks for illustration |

## Do not use
- **ComfyUI / SD 1.5 for product or nail images.** Showing AI images as the owner's work misleads customers. At most it can make abstract background texture, and even that is not recommended
- `threejs/gold-particles.js`, `konva/*`, `ffmpeg/glitch-ending.sh`, `assets/faces/*`, `research/*`: Quiet Money/Maxwell content, off-brand and off-topic
- Any `ep2-*` / GM-GAME skill

## Palette and type (starting point. Lock it in Phase 1 via `design:design-system`)
Warm, light, one palette: background `#FFFBF7` (warm white), ink `#2B2320`, primary `#B4536A` (berry rose: CTAs), accent `#D9A441` (bead gold: details only), support `#7E9C8A` (sage: service-area badges), surface `#F6EDE6`. Check every text/CTA pair for **WCAG AA** contrast before locking.
Type: the brief says **one typeface**. Use one variable family (candidates: "Outfit", "DM Sans", or the soft-serif "Fraunces" if the brand leans crafted) and get hierarchy from weight and size only. Load it via `next/font` (self-hosted, no layout shift).
