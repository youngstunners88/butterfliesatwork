import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Settings2, Sparkles, Type } from "lucide-react";
import { Container } from "@/components/ui";
import { isSignedIn } from "@/lib/auth";
import { getGallery, getProducts, getSettings } from "@/lib/content";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Edit website", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ContentHub({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  if (!(await isSignedIn())) redirect("/admin");
  const { deleted } = await searchParams;
  const products = await getProducts();
  const settings = await getSettings();
  const gallery = await getGallery();

  return (
    <Container className="py-8 sm:py-10">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-gold-ink">Website</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Edit your site</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Prices, photos, wording and contact details. Changes go live as soon as you save — no email, no waiting.
      </p>

      {deleted && (
        <p className="mt-4 rounded-xl bg-sage-soft px-4 py-3 text-sm font-medium text-sage-ink">That piece is off the site.</p>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Link href="/admin/content/settings" className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line hover:ring-rose">
          <Settings2 className="h-5 w-5 text-rose" aria-hidden="true" />
          <p className="mt-2 font-semibold">Contact & hours</p>
          <p className="mt-1 text-sm text-muted">WhatsApp, email, opening hours, courier wording.</p>
        </Link>
        <Link href="/admin/content/home" className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line hover:ring-rose">
          <Type className="h-5 w-5 text-rose" aria-hidden="true" />
          <p className="mt-2 font-semibold">Home page words</p>
          <p className="mt-1 text-sm text-muted">Headline, intros, the three ordering steps.</p>
        </Link>
        <Link href="/admin/content/gallery" className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line hover:ring-rose">
          <Sparkles className="h-5 w-5 text-rose" aria-hidden="true" />
          <p className="mt-2 font-semibold">Gallery consent</p>
          <p className="mt-1 text-sm text-muted">{gallery.length} photos live on Our Work.</p>
        </Link>
      </div>

      <div className="mt-10 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Your pieces</h2>
          <p className="mt-1 text-sm text-muted">
            {products.length} live · prices from {formatPrice(Math.min(...products.map((p) => p.price)))} ·{" "}
            {products.filter((p) => !p.available).length} sold out
          </p>
        </div>
        <Link
          href="/admin/content/product/new"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-rose px-5 text-sm font-semibold text-white hover:bg-rose-dark"
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> Add a piece
        </Link>
      </div>

      <div className="mt-4 overflow-x-auto rounded-[var(--radius-card)] bg-white ring-1 ring-line">
        <table className="w-full min-w-[620px] text-left">
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
              <th className="p-4 font-semibold">Piece</th>
              <th className="py-3 pr-3 font-semibold">Collection</th>
              <th className="py-3 pr-3 font-semibold">Price</th>
              <th className="py-3 pr-3 font-semibold">Photos</th>
              <th className="py-3 pr-4 text-right font-semibold">Edit</th>
            </tr>
          </thead>
          <tbody className="[&>tr>td:first-child]:pl-4 [&>tr>td:last-child]:pr-4">
            {products.map((p) => (
              <tr key={p.slug} className="border-b border-line last:border-0 hover:bg-bg/60">
                <td className="py-3 pr-3">
                  <Link href={`/admin/content/product/${p.slug}`} className="font-semibold hover:text-rose">
                    {p.name}
                  </Link>
                  <p className="text-xs text-muted">
                    {p.sku || p.slug}
                    {!p.available && <span className="ml-2 rounded-full bg-surface px-2 py-0.5">sold out</span>}
                    {p.badge && <span className="ml-2 rounded-full bg-gold-soft px-2 py-0.5 text-gold-ink">{p.badge}</span>}
                  </p>
                </td>
                <td className="py-3 pr-3 text-sm capitalize text-muted">{p.collection}</td>
                <td className="py-3 pr-3 text-sm font-semibold tabular-nums">
                  {p.priceConfirmed ? formatPrice(p.price) : <span className="text-muted">On request</span>}
                </td>
                <td className="py-3 pr-3 text-sm text-muted">
                  {p.images.length} + {p.styledOn.length} styled
                </td>
                <td className="py-3 pr-4 text-right">
                  <Link href={`/admin/content/product/${p.slug}`} className="text-sm font-semibold text-rose hover:underline">
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
            {products.length === 0 && (
              <tr>
                <td colSpan={5} className="p-8 text-center text-muted">
                  No pieces yet. Add one above.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-6 text-sm text-muted">
        Store name and tagline: <Link href="/admin/content/settings" className="font-semibold text-rose underline underline-offset-4">{settings.businessName}</Link>
      </p>
    </Container>
  );
}
