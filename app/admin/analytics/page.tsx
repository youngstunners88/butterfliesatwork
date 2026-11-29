import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Container } from "@/components/ui";
import { isSignedIn } from "@/lib/auth";
import { readAnalytics } from "@/lib/analytics";
import { listOrders } from "@/lib/orders";
import { orderTotal } from "@/lib/orders/types";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Visitors", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const pretty = (p: string) => {
  if (p === "/") return "Home";
  return p
    .split("/")
    .filter(Boolean)
    .map((seg) => seg.replace(/-/g, " "))
    .join(" › ")
    .replace(/^./, (c) => c.toUpperCase());
};

export default async function AnalyticsPage() {
  if (!(await isSignedIn())) redirect("/admin");
  const { days, totals } = await readAnalytics(30);
  const orders = await listOrders();

  // Always show the last 14 calendar days, including quiet ones, so the chart reads as a trend.
  const window14 = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - (13 - i));
    const date = d.toISOString().slice(0, 10);
    const found = days.find((x) => x.date === date);
    return found ?? { date, views: 0, visitors: 0, pages: {}, refs: {}, devices: { mobile: 0, desktop: 0 } };
  });
  const anyViews = window14.some((d) => d.views > 0);
  const max = Math.max(1, ...window14.map((d) => d.views));
  const paid = orders.filter((o) => o.payment.paidAt);
  const revenue = paid.reduce((n, o) => n + orderTotal(o), 0);
  const visits = totals.views || 1;
  const conversion = (orders.length / visits) * 100;
  const avgOrder = paid.length ? revenue / paid.length : 0;

  const shopViews = totals.pages.find(([p]) => p === "/shop")?.[1] ?? 0;
  const cartViews = totals.pages.find(([p]) => p === "/cart")?.[1] ?? 0;
  const checkoutViews = totals.pages.find(([p]) => p === "/checkout")?.[1] ?? 0;

  return (
    <Container className="py-8 sm:py-10">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-gold-ink">Dashboard</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Visitors</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Counted on our own server — no cookies, no third-party script, nothing that needs a consent banner.
        Numbers start from the day this was switched on.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Visitors", String(totals.visitors), "unique people in 30 days", "bg-lilac-soft text-lilac-ink"],
          ["Page views", String(totals.views), "all pages", "bg-sky-soft text-sky-ink"],
          ["Orders", String(orders.length), `${conversion.toFixed(1)}% of visits`, "bg-gold-soft text-gold-ink"],
          ["Revenue", formatPrice(revenue), `avg ${formatPrice(Math.round(avgOrder))}`, "bg-sage-soft text-sage-ink"],
        ].map(([label, value, sub, tone]) => (
          <div key={label} className={`rounded-[var(--radius-card)] p-5 ring-1 ring-white/60 ${tone}`}>
            <p className="text-xs font-bold uppercase tracking-wider opacity-70">{label}</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
            <p className="mt-0.5 text-sm opacity-80">{sub}</p>
          </div>
        ))}
      </div>

      {/* ------------------------------------------------------------- chart */}
      <section className="mt-6 rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-lg font-semibold">Last 14 days</h2>
          <p className="text-sm text-muted">{totals.views} views</p>
        </div>
        {!anyViews ? (
          <p className="mt-6 rounded-2xl bg-bg p-6 text-center text-muted">
            No visits recorded yet. Open the shop on your phone and this graph will start filling in.
          </p>
        ) : (
          <div className="mt-5 flex h-40 items-end gap-1.5">
            {window14.map((d) => (
              <div key={d.date} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[10px] tabular-nums text-muted opacity-0 transition-opacity group-hover:opacity-100">{d.views}</span>
                <div
                  className="w-full rounded-t-md bg-gradient-to-t from-rose to-lilac transition-all"
                  style={{ height: `${Math.max(4, (d.views / max) * 100)}%` }}
                  title={`${d.date}: ${d.views} views, ${d.visitors} visitors`}
                />
                <span className="text-[10px] text-muted">{d.date.slice(8)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
          <h2 className="text-lg font-semibold">Most visited</h2>
          <ul className="mt-3 space-y-2">
            {totals.pages.length === 0 && <li className="text-sm text-muted">Nothing yet.</li>}
            {totals.pages.map(([path, n]) => (
              <li key={path} className="flex items-center gap-3 text-sm">
                <span className="w-40 shrink-0 truncate capitalize">{pretty(path)}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface">
                  <span className="block h-full rounded-full bg-rose" style={{ width: `${(n / (totals.pages[0]?.[1] || 1)) * 100}%` }} />
                </span>
                <span className="w-10 text-right tabular-nums text-muted">{n}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
          <h2 className="text-lg font-semibold">Where they come from</h2>
          <ul className="mt-3 space-y-2">
            {totals.refs.length === 0 && <li className="text-sm text-muted">Nothing yet.</li>}
            {totals.refs.map(([ref, n]) => (
              <li key={ref} className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate">{ref === "direct" ? "Straight to the site" : ref}</span>
                <span className="shrink-0 font-semibold tabular-nums">{n}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-line pt-3 text-sm text-muted">
            {totals.mobile > totals.desktop ? "Mostly phones" : "Mostly desktops"} · {totals.mobile} phone / {totals.desktop} desktop
          </p>
        </section>
      </div>

      <section className="mt-5 rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
        <h2 className="text-lg font-semibold">Where people drop off</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          {[
            ["Shop page", shopViews, "bg-blush"],
            ["Basket", cartViews, "bg-gold-soft"],
            ["Checkout", checkoutViews, "bg-sky-soft"],
            ["Orders placed", orders.length, "bg-sage-soft"],
          ].map(([label, n, tone]) => {
            const pct = visits ? (Number(n) / visits) * 100 : 0;
            return (
              <div key={label as string} className={`rounded-2xl p-4 ${tone}`}>
                <p className="text-xs font-bold uppercase tracking-wider opacity-70">{label as string}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">{n as number}</p>
                <p className="text-xs opacity-70">{pct.toFixed(0)}% of visits</p>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-sm text-muted">
          If a lot of people reach the basket but not checkout, the courier wording is usually the reason.{" "}
          <Link href="/admin/tools" className="font-semibold text-rose underline underline-offset-4">
            Try the pricing tools
          </Link>
          .
        </p>
      </section>

      <p className="mt-6 text-xs text-muted">
        Honest by design: visitors are a salted one-way hash of IP + browser + the day, discarded after that day. We can
        count people without ever knowing who they are, and we honour Do Not Track.
      </p>
    </Container>
  );
}
