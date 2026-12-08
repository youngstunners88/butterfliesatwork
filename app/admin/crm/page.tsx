import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Container } from "@/components/ui";
import { isSignedIn } from "@/lib/auth";
import { getCustomers } from "@/lib/crm";
import { formatPrice } from "@/lib/utils";
import { formatDate } from "@/lib/format-date";

export const metadata: Metadata = { title: "Customers", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function CrmPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  if (!(await isSignedIn())) redirect("/admin");
  const { q = "" } = await searchParams;
  const all = await getCustomers();
  const needle = q.trim().toLowerCase();
  const list = needle
    ? all.filter((c) => [c.name, c.email, c.phone, c.city, ...c.tags].some((v) => v.toLowerCase().includes(needle)))
    : all;

  const repeat = all.filter((c) => c.orders > 1).length;
  const optedIn = all.filter((c) => c.marketing).length;
  const lifetime = all.reduce((n, c) => n + c.spent, 0);

  return (
    <Container className="py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-gold-ink">Dashboard</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Customers</h1>
          <p className="mt-1 text-muted">Built from your real orders — nobody appears here who hasn’t bought.</p>
        </div>
        <form action="/admin/crm" className="flex items-center gap-2">
          <label htmlFor="q" className="sr-only">
            Search customers
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Name, email, phone, tag"
            className="min-h-11 w-60 rounded-full border border-line bg-white px-4 text-sm focus:border-rose focus:outline-none focus:ring-2 focus:ring-rose/20"
          />
          <button className="inline-flex min-h-11 items-center rounded-full bg-ink px-4 text-sm font-semibold text-white">Search</button>
        </form>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Customers", String(all.length), "who have ordered", "bg-sky-soft text-sky-ink"],
          ["Repeat", String(repeat), "ordered more than once", "bg-lilac-soft text-lilac-ink"],
          ["Lifetime value", formatPrice(lifetime), "paid, all time", "bg-sage-soft text-sage-ink"],
          ["Marketing", String(optedIn), "opted in, not pre-ticked", "bg-gold-soft text-gold-ink"],
        ].map(([label, value, sub, tone]) => (
          <div key={label} className={`rounded-[var(--radius-card)] p-5 ring-1 ring-white/60 ${tone}`}>
            <p className="text-xs font-bold uppercase tracking-wider opacity-70">{label}</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
            <p className="mt-0.5 text-sm opacity-80">{sub}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 overflow-x-auto rounded-[var(--radius-card)] bg-white ring-1 ring-line">
        <table className="w-full min-w-[700px] text-left">
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
              <th className="p-4 font-semibold">Customer</th>
              <th className="py-3 pr-3 font-semibold">Where</th>
              <th className="py-3 pr-3 font-semibold">Orders</th>
              <th className="py-3 pr-3 font-semibold">Spent</th>
              <th className="py-3 pr-3 font-semibold">Last order</th>
              <th className="py-3 pr-3 font-semibold">Tags</th>
              <th className="py-3 pr-4 text-right font-semibold">Open</th>
            </tr>
          </thead>
          <tbody className="[&>tr>td:first-child]:pl-4 [&>tr>td:last-child]:pr-4">
            {list.map((c) => (
              <tr key={c.id} className="border-b border-line last:border-0 hover:bg-bg/60">
                <td className="py-3 pr-3">
                  <Link href={`/admin/crm/${c.id}`} className="font-semibold hover:text-rose">
                    {c.name}
                  </Link>
                  <p className="text-xs text-muted">{c.email}</p>
                </td>
                <td className="py-3 pr-3 text-sm text-muted">{c.city}</td>
                <td className="py-3 pr-3 text-sm tabular-nums">{c.orders}</td>
                <td className="py-3 pr-3 text-sm font-semibold tabular-nums">{formatPrice(c.spent)}</td>
                <td className="py-3 pr-3 text-sm text-muted">{formatDate(c.lastOrderAt)}</td>
                <td className="py-3 pr-3">
                  <div className="flex flex-wrap gap-1">
                    {c.marketing && <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-semibold text-gold-ink">marketing</span>}
                    {c.tags.map((t) => (
                      <span key={t} className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold">
                        {t}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="py-3 pr-4 text-right">
                  <Link href={`/admin/crm/${c.id}`} className="text-sm font-semibold text-rose hover:underline">
                    Open
                  </Link>
                </td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={7} className="p-8 text-center text-muted">
                  {all.length === 0 ? "No customers yet — they appear the moment someone orders." : "Nobody matches that search."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Container>
  );
}
