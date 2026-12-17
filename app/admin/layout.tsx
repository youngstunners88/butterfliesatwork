import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ButterflyMark } from "@/components/brand/ButterflyMark";
import { isSignedIn } from "@/lib/auth";

export const metadata: Metadata = {
  title: { default: "Owner dashboard", template: "%s · Owner dashboard" },
  robots: { index: false, follow: false, nocache: true },
};

/** A quiet, tool-like shell: no shop navigation, no marketing, nothing to click by accident. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Belt-and-braces: never render the owner shell (or a login prompt) without a real session.
  if (!(await isSignedIn())) notFound();
  return (
    <div className="min-h-dvh bg-bg">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/admin" className="flex items-center gap-2.5 rounded-lg" aria-label="Dashboard home">
            <ButterflyMark className="h-8 w-auto" />
            <span className="text-sm font-semibold tracking-tight">Owner dashboard</span>
          </Link>
          <nav className="flex items-center gap-1 overflow-x-auto text-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <Link href="/admin" className="rounded-full px-3 py-2 font-medium text-muted hover:bg-surface hover:text-ink">
              Orders
            </Link>
            <Link href="/admin/inbox" className="rounded-full px-3 py-2 font-medium text-muted hover:bg-surface hover:text-ink">
              Inbox
            </Link>
            <Link href="/admin/analytics" className="rounded-full px-3 py-2 font-medium text-muted hover:bg-surface hover:text-ink">
              Visitors
            </Link>
            <Link href="/admin/crm" className="rounded-full px-3 py-2 font-medium text-muted hover:bg-surface hover:text-ink">
              Customers
            </Link>
            <Link href="/admin/testimonials" className="rounded-full px-3 py-2 font-medium text-muted hover:bg-surface hover:text-ink">
              Reviews
            </Link>
            <Link href="/admin/content" className="rounded-full px-3 py-2 font-medium text-muted hover:bg-surface hover:text-ink">
              Website
            </Link>
            <Link href="/admin/tools" className="rounded-full px-3 py-2 font-medium text-muted hover:bg-surface hover:text-ink">
              Tools
            </Link>
            <Link href="/admin/connectors" className="rounded-full px-3 py-2 font-medium text-muted hover:bg-surface hover:text-ink">
              Connectors
            </Link>
            <Link href="/admin/security" className="rounded-full px-3 py-2 font-medium text-muted hover:bg-surface hover:text-ink">
              Security
            </Link>
            <Link href="/" className="ml-2 rounded-full px-3 py-2 font-medium text-rose hover:underline">
              View shop ↗
            </Link>
          </nav>
        </div>
      </header>
      <main id="main">{children}</main>
    </div>
  );
}
