import { SafeImage as Image } from "@/components/SafeImage";
import mark from "@/public/images/brand/butterfly-mark.png";

/**
 * The owner's logo butterfly (extracted from their lockup, transparent PNG, 240px wide = crisp at 2x+ for header sizes).
 * Decorative next to the business name, so alt="".
 */
export function ButterflyMark({ className = "h-9 w-auto" }: { className?: string }) {
  // Fixed width => 1x/2x srcset (64w/128w): crisp on retina at the header's ~52 css px.
  return <Image src={mark} alt="" width={64} height={50} className={className} />;
}
