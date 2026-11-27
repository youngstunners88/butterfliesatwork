/** Small static butterfly logo mark (used in header/footer). Replace with the owner's logo SVG when supplied. */
export function ButterflyMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <g fill="var(--color-rose)">
        <path d="M31 30C27 14 13 6 6 11c-6 5 0 17 12 20-10 2-14 12-8 17 6 5 17-1 21-14z" />
        <path d="M33 30c4-16 18-24 25-19 6 5 0 17-12 20 10 2 14 12 8 17-6 5-17-1-21-14z" opacity=".85" />
      </g>
      <rect x="30.5" y="22" width="3" height="24" rx="1.5" fill="var(--color-ink)" />
      <circle cx="17" cy="20" r="2.2" fill="var(--color-gold)" />
      <circle cx="47" cy="20" r="2.2" fill="var(--color-gold)" />
      <circle cx="18" cy="40" r="1.7" fill="var(--color-gold)" />
      <circle cx="46" cy="40" r="1.7" fill="var(--color-gold)" />
    </svg>
  );
}
