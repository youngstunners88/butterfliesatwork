const COLOURS = ["var(--color-rose)", "var(--color-gold)", "var(--color-sage)", "var(--color-rose-soft)"];
const N = 21;

/** Section separator: a strung-bead line that threads in on scroll (.bead-divider in globals.css). */
export function BeadDivider({ className = "" }: { className?: string }) {
  const beads = Array.from({ length: N }, (_, i) => {
    const x = 20 + (i * 560) / (N - 1);
    const y = 12 + Math.sin((i / (N - 1)) * Math.PI * 2) * 5;
    return { x: +x.toFixed(1), y: +y.toFixed(1), r: i % 5 === 0 ? 5 : 3.4 };
  });
  return (
    <div className={`mx-auto w-full max-w-xl px-6 ${className}`} aria-hidden="true">
      <svg viewBox="0 0 600 24" className="bead-divider h-6 w-full" data-observe>
        <path d="M20 12 C 160 2, 160 22, 300 12 S 440 2, 580 12" stroke="var(--color-line)" strokeWidth="1.2" fill="none" />
        {beads.map((b, i) => (
          <circle key={i} cx={b.x} cy={b.y} r={b.r} fill={COLOURS[i % COLOURS.length]} style={{ ["--b" as string]: i }} />
        ))}
      </svg>
    </div>
  );
}
