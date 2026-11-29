import Link from "next/link";
import { ButterflyMark } from "@/components/brand/ButterflyMark";
import { CartLink } from "@/components/shop/CartLink";
import { DesktopNav, MobileNav } from "./NavClient";

export function SiteHeader({ businessName }: { businessName: string }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/85 backdrop-blur supports-[backdrop-filter]:bg-bg/70">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-8">
        <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg" aria-label={`${businessName}, home`}>
          <ButterflyMark className="h-9 w-auto shrink-0 sm:h-10" />
          <span className="truncate whitespace-nowrap text-base font-semibold tracking-tight sm:text-lg">{businessName}</span>
        </Link>
        <DesktopNav />
        <div className="flex items-center gap-2">
          <CartLink />
          <Link href="/nails/book" className="hidden min-h-11 items-center rounded-full bg-rose px-5 text-sm font-semibold text-white hover:bg-rose-dark sm:inline-flex">
            Book nails
          </Link>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
