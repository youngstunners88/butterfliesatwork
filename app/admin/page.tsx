import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Download, Search } from "lucide-react";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { Container } from "@/components/ui";
import { adminReady, getOtpChallenge, isSignedIn } from "@/lib/auth";
import { maskEmail, recipient } from "@/lib/admin/otp";
import { listOrders } from "@/lib/orders";
import { listLeads } from "@/lib/leads";
import { ORDER_STATUSES, orderTotal, statusLabel, statusTone, type Order } from "@/lib/orders/types";
import { cn, formatPrice } from "@/lib/utils";
import { formatDateTime, formatMonth } from "@/lib/format-date";

export const metadata: Metadata = { title: "Orders", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function monthKey(iso: string) {
  return iso.slice(0, 7);
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone: string }) {
  return (
    <div className={cn("rounded-[var(--radius-card)] p-5 ring-1 ring-white/60", tone)}>
      <p className="text-xs font-bold uppercase tracking-wider opacity-70">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
      {sub && <p className="mt-0.5 text-sm opacity-80">{sub}</p>}
    </div>
  );
}

function Row({ order }: { order: Order }) {
  const total = orderTotal(order);
  return (
    <tr className="border-b border-line last:border-0 hover:bg-bg/60">
      <td className="py-3 pr-3 align-top">
        <Link href={`/admin/orders/${order.id}`} className="font-mono text-sm font-semibold hover:text-rose">
          {order.reference}
        </Link>
        <p className="text-xs text-muted">{formatDateTime(order.createdAt, "short")}</p>
      </td>
      <td className="py-3 pr-3 align-top">
        <p className="text-sm font-semibold">{order.customer.name}</p>
        <p className="text-xs text-muted">{order.customer.city}</p>
      </td>
      <td className="hidden py-3 pr-3 align-top text-sm text-muted sm:table-cell">
        {order.items.reduce((n, i) => n + i.quantity, 0)} item{order.items.reduce((n, i) => n + i.quantity, 0) === 1 ? "" : "s"}
        <p className="text-xs">{order.items.map((i) => i.name).join(", ").slice(0, 42)}</p>
      </td>
      <td className="py-3 pr-3 align-top text-sm">
        <p className="font-semibold tabular-nums">{formatPrice(total)}</p>
        {order.courier === null && <p className="text-xs text-gold-ink">+ courier</p>}
        {order.payment.proof && <p className="text-xs text-sky-ink">proof sent</p>}
      </td>
      <td className="py-3 pr-3 align-top">
        <span className={cn("inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", statusTone[order.status])}>
          {statusLabel[order.status]}
        </span>
      </td>
      <td className="py-3 align-top text-right">
        <Link href={`/admin/orders/${order.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-rose hover:underline">
          Open <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </td>
    </tr>
  );
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  if (!(await isSignedIn())) {
    const pending = await getOtpChallenge();
    return (
      <div className="wash-warm grain relative min-h-[80vh]">
        <Container className="relative py-16">
          <AdminLogin
            configured={await adminReady()}
            step={pending ? "code" : "password"}
            emailHint={pending ? maskEmail(recipient()) : undefined}
          />
        </Container>
      </div>
    );
  }

  const { status = "all", q = "" } = await searchParams;
  const orders = await listOrders();
  const needle = q.trim().toLowerCase();

  const visible = orders.filter((o) => {
    if (status !== "all" && o.status !== status) return false;
    if (!needle) return true;
    return [o.reference, o.customer.name, o.customer.email, o.customer.phone, o.customer.city].some((v) => v.toLowerCase().includes(needle));
  });

  const now = new Date();
  const thisMonth = monthKey(now.toISOString());
  const paidThisMonth = orders
    .filter((o) => o.status !== "cancelled" && o.payment.paidAt && monthKey(o.payment.paidAt) === thisMonth)
    .reduce((n, o) => n + orderTotal(o), 0);
  const awaiting = orders.filter((o) => o.status === "new" || o.status === "awaiting_payment");
  const toMake = orders.filter((o) => o.status === "paid" || o.status === "making");
  const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, orders.filter((o) => o.status === s).length]));
  const openLeads = (await listLeads()).filter((l) => !l.handledAt).length;

  return (
    <div className="bg-bg">
      <Container className="py-8 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-gold-ink">Owner dashboard</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">Orders</h1>
          </div>
          <form action="/admin" className="flex items-center gap-2">
            <label htmlFor="q" className="sr-only">
              Search orders
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="q"
                name="q"
                defaultValue={q}
                placeholder="Reference, name, email, phone"
                className="min-h-11 w-64 rounded-full border border-line bg-white pl-9 pr-4 text-sm focus:border-rose focus:outline-none focus:ring-2 focus:ring-rose/25"
              />
            </div>
            {status !== "all" && <input type="hidden" name="status" value={status} />}
            <button className="inline-flex min-h-11 items-center rounded-full bg-ink px-4 text-sm font-semibold text-white">Search</button>
          </form>
        </div>

        {openLeads > 0 && (
          <Link
            href="/admin/inbox"
            className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-gold-soft px-4 py-3 text-sm font-semibold text-gold-ink hover:bg-gold-soft/80"
          >
            <span>
              {openLeads} new request{openLeads === 1 ? "" : "s"} in your inbox — order requests, bookings and enquiries.
            </span>
            <span className="inline-flex items-center gap-1">Open inbox <ArrowRight className="h-4 w-4" aria-hidden="true" /></span>
          </Link>
        )}

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Needs you" value={String(awaiting.length)} sub="waiting to be confirmed or paid" tone="bg-gold-soft text-gold-ink" />
          <Stat label="To make" value={String(toMake.length)} sub="paid, not yet shipped" tone="bg-lilac-soft text-lilac-ink" />
          <Stat label="Paid this month" value={formatPrice(paidThisMonth)} sub={formatMonth(now)} tone="bg-sage-soft text-sage-ink" />
          <Stat label="All orders" value={String(orders.length)} sub="since launch" tone="bg-sky-soft text-sky-ink" />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Link
            href="/admin"
            className={cn(
              "inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold",
              status === "all" ? "bg-ink text-white" : "border border-line bg-white text-muted hover:text-ink",
            )}
          >
            All {orders.length}
          </Link>
          {ORDER_STATUSES.map((s) => (
            <Link
              key={s}
              href={`/admin?status=${s}`}
              className={cn(
                "inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold",
                status === s ? "bg-ink text-white" : "border border-line bg-white text-muted hover:text-ink",
              )}
            >
              {statusLabel[s]} <span className="tabular-nums opacity-60">{counts[s]}</span>
            </Link>
          ))}
          <a
            href="/api/admin/orders.csv"
            className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-sm font-semibold hover:border-rose hover:text-rose"
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
          </a>
        </div>

        <div className="mt-4 overflow-x-auto rounded-[var(--radius-card)] bg-white ring-1 ring-line">
          {visible.length === 0 ? (
            <p className="p-10 text-center text-muted">
              {orders.length === 0 ? "No orders yet. Share the catalogue and they'll land here." : "Nothing matches that filter."}
            </p>
          ) : (
            <table className="w-full min-w-[640px] text-left">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                  <th className="p-4 font-semibold">Order</th>
                  <th className="py-3 pr-3 font-semibold">Customer</th>
                  <th className="hidden py-3 pr-3 font-semibold sm:table-cell">Items</th>
                  <th className="py-3 pr-3 font-semibold">Total</th>
                  <th className="py-3 pr-3 font-semibold">Status</th>
                  <th className="py-3 pr-4 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="[&>tr>td:first-child]:pl-4 [&>tr>td:last-child]:pr-4">
                {visible.map((o) => (
                  <Row key={o.id} order={o} />
                ))}
              </tbody>
            </table>
          )}
        </div>

        <p className="mt-4 text-sm text-muted">
          Signed in as owner ·{" "}
          <form action="/api/admin/logout" method="post" className="inline">
            <button className="font-semibold text-rose underline underline-offset-4">Sign out</button>
          </form>
        </p>
      </Container>
    </div>
  );
}
