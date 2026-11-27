"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * One observer for the whole site: adds `.is-in` to .reveal / .bead-divider / .polish when they scroll into view.
 * Elements are only hidden when <html class="js"> is set, so no-JS visitors see everything.
 */
export function RevealObserver() {
  const pathname = usePathname();
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement | SVGElement>(".reveal:not(.is-in), .bead-divider:not(.is-in), .polish:not(.is-in)");
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);
  return null;
}
