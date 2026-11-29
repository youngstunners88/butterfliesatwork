import type { Metadata } from "next";
import Link from "next/link";
import { ButterflyMark } from "@/components/brand/ButterflyMark";

export const metadata: Metadata = {
  title: { default: "Owner dashboard", template: "%s · Owner dashboard" },
  robots: { index: false, follow: false, nocache: true },
};

/** A quiet, tool-like shell: no shop navigation, no marketing, nothing to click by accident. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/admin" className="flex items-center gap-2.5 rounded-lg" aria-label="Dashboard home">
            <ButterflyMark className="h-8 w-auto" />
            <span className="text-sm font-semibold tracking-tight">Owner dashboard</span>
          </Link>
          <Link href="/" className="text-sm font-medium text-muted hover:text-rose">
            View the shop ↗
          </Link>
        </div>
      </header>
      <main id="main">{children}</main>
    </div>
  );
}
