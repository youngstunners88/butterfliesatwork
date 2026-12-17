import { SafeImage as Image } from "@/components/SafeImage";
import butterfly from "@/public/images/brand/butterfly-full.png";

/**
 * Signature moment: the owner's own logo butterfly opens its wings on a hinge, then breathes.
 * The logo image is split down the body into two halves; each half is a `.wing` (see globals.css) that
 * rotates from folded to open. Pure CSS, zero JS. Reduced motion shows the wings open and still.
 */
function Half({ side }: { side: "left" | "right" }) {
  return (
    <div className={`wing wing-${side} relative w-1/2`} aria-hidden="true">
      <div className={`breathe-${side === "left" ? "l" : "r"} overflow-hidden`}>
        {/* The full butterfly at 200% width, shifted so only this half shows */}
        <div className={`relative aspect-[379/299] w-[200%] ${side === "right" ? "-translate-x-1/2" : ""}`}>
          <Image src={butterfly} alt="" fill sizes="(min-width: 640px) 208px, 168px" className="object-contain" />
        </div>
      </div>
    </div>
  );
}

export function HeroUnfold({ className = "w-44 sm:w-52" }: { className?: string }) {
  return (
    <div className={`relative ${className}`} role="img" aria-label="The Butterflies @ Work butterfly opening its wings">
      <div className="fold-stage flex">
        <Half side="left" />
        <Half side="right" />
      </div>
      <div className="wing-shadow mx-auto mt-2 h-2.5 w-2/3 rounded-full bg-ink/10 blur-md" />
    </div>
  );
}
