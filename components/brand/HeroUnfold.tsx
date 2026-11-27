/**
 * Signature moment: a papercraft butterfly unfolds its wings on a hinge, then breathes.
 * Pure SVG + CSS (see .wing / .fold-stage in globals.css) — zero JS, reduced-motion shows the open state.
 * Wing pattern is drawn with bead dots to tie the mark to the beadwork.
 */
const WING = "M0 58C8 14 58-4 94 12c20 10 6 44-30 50 32 6 40 38 18 52-22 14-62-6-82-44z";

function ellipseDots(cx: number, cy: number, rx: number, ry: number, rot: number, n: number) {
  const r = (rot * Math.PI) / 180;
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    const x = rx * Math.cos(t);
    const y = ry * Math.sin(t);
    return { x: +(cx + x * Math.cos(r) - y * Math.sin(r)).toFixed(1), y: +(cy + x * Math.sin(r) + y * Math.cos(r)).toFixed(1) };
  });
}
const DOTS = [...ellipseDots(54, 32, 26, 15, -14, 16), ...ellipseDots(46, 90, 18, 13, 20, 12)];
const BEAD_COLOURS = ["var(--color-gold)", "var(--color-rose)", "var(--color-sage)"];

function Wing({ side }: { side: "left" | "right" }) {
  return (
    <svg
      viewBox="-2 -2 106 132"
      className={`wing wing-${side} h-auto w-[44%]`}
      aria-hidden="true"
      focusable="false"
    >
      <g transform={side === "left" ? "translate(102 0) scale(-1 1)" : undefined}>
      {/* card stock + thin cut edge */}
      <path d={WING} fill="var(--color-rose-soft)" stroke="var(--color-rose)" strokeWidth="1.4" strokeLinejoin="round" />
      <path d={WING} fill="url(#paperGrain)" opacity=".35" />
      {/* inner printed panel */}
      <path d="M8 56c8-30 44-44 70-34 10 6 0 26-24 34 22 6 26 26 12 34-16 10-44-4-58-34z" fill="var(--color-bg)" opacity=".7" />
      {DOTS.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={i % 4 === 0 ? 3 : 2.2} fill={BEAD_COLOURS[i % 3]} />
      ))}
      <circle cx="54" cy="32" r="5" fill="var(--color-gold)" />
      <circle cx="46" cy="90" r="4" fill="var(--color-rose)" />
      </g>
    </svg>
  );
}

export function HeroUnfold() {
  return (
    <div className="relative mx-auto w-full max-w-[360px]" role="img" aria-label="A paper butterfly with beaded wings opening">
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <pattern id="paperGrain" width="6" height="6" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r=".6" fill="#fff" />
            <circle cx="4" cy="4" r=".5" fill="#eadcd2" />
          </pattern>
        </defs>
      </svg>
      <div className="fold-stage flex items-center justify-center">
        <Wing side="left" />
        <div className="z-10 -mx-[1%] aspect-[1/11] w-[3.2%] rounded-full bg-ink" />
        <Wing side="right" />
      </div>
      {/* antennae */}
      <svg viewBox="0 0 60 30" className="absolute left-1/2 top-[10%] w-12 -translate-x-1/2" aria-hidden="true">
        <path d="M30 30C26 16 18 8 10 4M30 30c4-14 12-22 20-26" stroke="var(--color-ink)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <circle cx="10" cy="4" r="2.4" fill="var(--color-gold)" />
        <circle cx="50" cy="4" r="2.4" fill="var(--color-gold)" />
      </svg>
      <div className="wing-shadow mx-auto mt-4 h-3 w-2/3 rounded-full bg-ink/10 blur-md" />
    </div>
  );
}
