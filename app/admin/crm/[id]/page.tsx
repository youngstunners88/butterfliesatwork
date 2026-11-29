import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Mail, MapPin, Phone } from "lucide-react";
import { Container } from "@/components/ui";
import { isSignedIn } from "@/lib/auth";
import { getCustomer } from "@/lib/crm";
import { saveCustomer } from "@/lib/admin/crm-actions";
import { orderTotal, statusLabel, statusTone } from "@/lib/orders/types";
import { cn, formatPrice, whatsappLink } from "@/lib/utils";

export const metadata: Metadata = { title: "Customer", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function CustomerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  if (!(await isSignedIn())) redirect("/admin");
  const { id } = await params;
  const { saved } = await searchParams;
  const found = await getCustomer(id);
  if (!found) notFound();
  const { customer: c, orders } = found;

  return (
    <Container className="py-8 sm:py-10">
      <Link href="/admin/crm" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All customers
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{c.name}</h1>
          <p className="mt-1 text-sm text-muted">
            {c.orders} order{c.orders === 1 ? "" : "s"} · {formatPrice(c.spent)} paid · since{" "}
            {new Date(c.firstOrderAt).toLocaleDateString("en-ZA", { month: "long", year: "numeric" })}
          </p>
        </div>
        <a
          href={whatsappLink(c.phone, `Hi ${c.name.split(" ")[0]}, it's Butterflies @ Work.`)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center rounded-full bg-[#1F7A4D] px-5 text-sm font-semibold text-white"
        >
          WhatsApp {c.name.split(" ")[0]}
        </a>
      </div>

      {saved && <p className="mt-4 rounded-xl bg-sage-soft px-4 py-3 text-sm font-medium text-sage-ink">Saved.</p>}

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-5">
          <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
            <h2 className="text-lg font-semibold">Contact</h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted" aria-hidden="true" />
                <a href={`tel:${c.phone}`} className="hover:text-rose">{c.phone}</a>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted" aria-hidden="true" />
                <a href={`mailto:${c.email}`} className="break-all hover:text-rose">{c.email}</a>
              </li>
              <li className="flex items-start gap-2 text-muted">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {c.city}, {c.province}
              </li>
            </ul>
            <p className="mt-3 text-xs text-muted">Marketing: {c.marketing ? "opted in" : "not opted in"}</p>
          </section>

          <form action={saveCustomer} className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
            <input type="hidden" name="id" value={c.id} />
            <h2 className="text-lg font-semibold">Your notes</h2>
            <label className="mt-3 block text-sm">
              <span className="font-semibold">Tags</span>
              <input
                name="tags"
                defaultValue={c.tags.join(", ")}
                placeholder="vip, gift, bulk, church"
                className="mt-1 block w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-rose focus:outline-none"
              />
              <span className="mt-1 block text-xs text-muted">Comma separated. Handy for finding people later.</span>
            </label>
            <label className="mt-3 block text-sm">
              <span className="font-semibold">Notes</span>
              <textarea
                name="notes"
                rows={4}
                defaultValue={c.notes}
                placeholder="Allergic to cheap earring hooks, prefers pink, collects bookmarks…"
                className="mt-1 block w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-rose focus:outline-none"
              />
            </label>
            <button className="mt-3 inline-flex min-h-10 items-center rounded-full bg-rose px-5 text-sm font-semibold text-white hover:bg-rose-dark">
              Save
            </button>
          </form>
        </div>

        <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
          <h2 className="text-lg font-semibold">Order history</h2>
          <ul className="mt-3 divide-y divide-line">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <Link href={`/admin/orders/${o.id}`} className="font-mono text-sm font-semibold hover:text-rose">
                    {o.reference}
                  </Link>
                  <p className="text-xs text-muted">
                    {new Date(o.createdAt).toLocaleDateString("en-ZA")} · {o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", statusTone[o.status])}>{statusLabel[o.status]}</span>
                  <span className="text-sm font-semibold tabular-nums">{formatPrice(orderTotal(o))}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Container>
  );
}
