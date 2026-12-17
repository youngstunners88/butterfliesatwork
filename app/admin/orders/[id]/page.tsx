import { paymentPath } from "@/lib/orders/access";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Mail, MapPin, Phone } from "lucide-react";
import { CopyButton } from "@/components/admin/CopyButton";
import { Container } from "@/components/ui";
import { isSignedIn } from "@/lib/auth";
import { getOrder } from "@/lib/orders";
import { ORDER_STATUSES, orderTotal, statusLabel, statusTone } from "@/lib/orders/types";
import { changeStatus, quoteCourier, removeOrder, saveNote } from "@/lib/admin/actions";
import { saveTracking } from "@/lib/admin/crm-actions";
import { getProducts } from "@/lib/content";
import { cn, formatPrice, siteUrl, whatsappLink } from "@/lib/utils";
import { formatDateTime } from "@/lib/format-date";

export const metadata: Metadata = { title: "Order", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

async function loadTrackingTemplate() {
  const { readConnectorSettings } = await import("@/lib/connectors");
  return (await readConnectorSettings()).trackingTemplate;
}

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isSignedIn())) notFound();
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) notFound();

  const total = orderTotal(order);

  // Can this go out today? A piece with stock at 0 has to be made first.
  const products = await getProducts();
  const stockNotes = order.items.map((i) => {
    const p = products.find((x) => x.slug === i.slug);
    return { name: i.name, stock: p?.stock ?? null };
  });
  const needsMaking = stockNotes.some((s) => s.stock === 0);
  const template = await loadTrackingTemplate();
  const trackingUrl = order.shipping?.tracking && template ? template.replace("{tracking}", encodeURIComponent(order.shipping.tracking)) : "";
  const paymentUrl = `${siteUrl}${paymentPath(order) ?? "/track"}`;
  const firstName = order.customer.name.split(" ")[0];

  return (
    <div className="bg-bg">
      <Container className="py-8 sm:py-10">
        <Link href="/admin" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All orders
        </Link>

        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-mono text-2xl font-semibold tracking-tight sm:text-3xl">{order.reference}</h1>
            <p className="mt-1 text-sm text-muted">
              Placed {formatDateTime(order.createdAt, "long")}
            </p>
          </div>
          <span className={cn("rounded-full px-4 py-2 text-sm font-semibold", statusTone[order.status])}>{statusLabel[order.status]}</span>
        </div>

        <div className="mt-6 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-5">
            {/* items */}
            <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
              <h2 className="text-lg font-semibold">What they ordered</h2>
              <table className="mt-3 w-full text-sm">
                <tbody>
                  {order.items.map((i) => (
                    <tr key={`${i.slug}-${i.option}`} className="border-b border-line last:border-0">
                      <td className="py-2.5">
                        <Link href={`/shop/${i.slug}`} className="font-semibold hover:text-rose">
                          {i.name}
                        </Link>
                        {i.option && <span className="block text-muted">{i.option}</span>}
                        {i.sku && <span className="block text-xs text-muted">{i.sku}</span>}
                      </td>
                      <td className="py-2.5 text-center tabular-nums text-muted">{i.quantity} ×</td>
                      <td className="py-2.5 text-right font-semibold tabular-nums">{formatPrice(i.price * i.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-3 flex justify-between border-t border-line pt-3 text-sm">
                <span className="text-muted">Subtotal</span>
                <span className="font-semibold tabular-nums">{formatPrice(order.subtotal)}</span>
              </div>

              <form action={quoteCourier} className="mt-3 flex flex-wrap items-end gap-2 border-t border-line pt-3">
                <input type="hidden" name="id" value={order.id} />
                <label className="flex-1 text-sm">
                  <span className="text-muted">Courier quote (R)</span>
                  <input
                    name="courier"
                    type="number"
                    min="0"
                    step="1"
                    defaultValue={order.courier ?? ""}
                    placeholder="not quoted yet"
                    className="mt-1 block w-full rounded-xl border border-line px-3 py-2 tabular-nums focus:border-rose focus:outline-none"
                  />
                </label>
                <button className="inline-flex min-h-10 items-center rounded-full bg-ink px-4 text-sm font-semibold text-white">Save quote</button>
              </form>

              <div className="mt-3 flex justify-between border-t border-line pt-3 text-base font-bold">
                <span>Total</span>
                <span className="tabular-nums">{order.courier === null ? `${formatPrice(order.subtotal)} + courier` : formatPrice(total)}</span>
              </div>
            </section>

            {/* proof */}
            <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
              <h2 className="text-lg font-semibold">Payment</h2>
              {order.payment.proof ? (
                <div className="mt-3 rounded-2xl bg-sage-soft p-4">
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-sage-ink">
                    <FileText className="h-4 w-4" aria-hidden="true" /> Proof uploaded{" "}
                    {formatDateTime(order.payment.proof.uploadedAt, "short")}
                  </p>
                  <a
                    href={`/api/admin/proof/${order.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex min-h-10 items-center rounded-full bg-white px-4 text-sm font-semibold text-sage-ink ring-1 ring-sage/30"
                  >
                    Open {order.payment.proof.filename}
                  </a>
                  <p className="mt-2 text-xs text-sage-ink/80">
                    Check your bank statement for {order.reference}, then mark the order paid.
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted">No proof of payment yet.</p>
              )}

              {order.payment.paidAt && (
                <p className="mt-3 text-sm text-muted">
                  Marked paid {formatDateTime(order.payment.paidAt, "medium")}
                </p>
              )}

              <form action={changeStatus} className="mt-4 flex flex-wrap items-end gap-2">
                <input type="hidden" name="id" value={order.id} />
                <label className="flex-1 text-sm">
                  <span className="text-muted">Move to</span>
                  <select name="status" defaultValue={order.status} className="mt-1 block w-full rounded-xl border border-line bg-white px-3 py-2 focus:border-rose focus:outline-none">
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {statusLabel[s]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="min-w-40 flex-1 text-sm">
                  <span className="text-muted">Note for the customer (optional)</span>
                  <input name="note" maxLength={500} aria-describedby="status-note-visibility" className="mt-1 block w-full rounded-xl border border-line px-3 py-2 focus:border-rose focus:outline-none" />
                  <span id="status-note-visibility" className="mt-1 block text-xs text-muted">Appears in the timeline on the customer’s receipt.</span>
                </label>
                <button className="inline-flex min-h-10 items-center rounded-full bg-rose px-4 text-sm font-semibold text-white hover:bg-rose-dark">
                  Update
                </button>
              </form>
            </section>

            {/* fulfilment */}
            <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
              <h2 className="text-lg font-semibold">Get it out the door</h2>
              <p className={cn("mt-2 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold", needsMaking ? "bg-gold-soft text-gold-ink" : "bg-sage-soft text-sage-ink")}>
                {needsMaking ? "Needs making first" : "Ready to ship"}
              </p>
              <ul className="mt-2 text-xs text-muted">
                {stockNotes.map((s) => (
                  <li key={s.name}>
                    {s.name} — {s.stock === null ? "made to order" : s.stock === 0 ? "out of stock" : `${s.stock} in stock`}
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  ["paid", "Payment received", order.status === "paid"],
                  ["making", "Making", order.status === "making"],
                  ["shipped", "Handed to courier", order.status === "shipped"],
                  ["delivered", "Delivered", order.status === "delivered"],
                ].map(([status, label, on]) => (
                  <form action={changeStatus} key={status as string}>
                    <input type="hidden" name="id" value={order.id} />
                    <input type="hidden" name="status" value={status as string} />
                    <button
                      className={cn(
                        "inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold transition-colors",
                        on ? "bg-sage text-white" : "border border-line text-muted hover:border-rose hover:text-rose",
                      )}
                    >
                      {on ? "✓ " : ""}
                      {label as string}
                    </button>
                  </form>
                ))}
              </div>

              <form action={saveTracking} className="mt-4 grid gap-2 border-t border-line pt-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <input type="hidden" name="id" value={order.id} />
                <label className="text-sm">
                  <span className="text-muted">Courier</span>
                  <input name="courier" defaultValue={order.shipping?.courier ?? ""} placeholder="The Courier Guy" className="mt-1 block w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-rose focus:outline-none" />
                </label>
                <label className="text-sm">
                  <span className="text-muted">Waybill number</span>
                  <input name="tracking" defaultValue={order.shipping?.tracking ?? ""} className="mt-1 block w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-rose focus:outline-none" />
                </label>
                <button className="inline-flex min-h-10 items-center rounded-full bg-ink px-4 text-sm font-semibold text-white">Save</button>
              </form>

              {trackingUrl && (
                <a href={trackingUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex text-sm font-semibold text-rose hover:underline">
                  Track this parcel ↗
                </a>
              )}
            </section>

            {/* timeline */}
            <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
              <h2 className="text-lg font-semibold">History</h2>
              <ol className="mt-3 space-y-3 text-sm">
                {[...order.timeline].reverse().map((t, i) => (
                  <li key={`${t.at}-${i}`} className="flex gap-3">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rose" aria-hidden="true" />
                    <span>
                      <span className="font-semibold">{statusLabel[t.status]}</span>
                      {t.note && <span className="text-muted"> · {t.note}</span>}
                      <span className="block text-xs text-muted">{formatDateTime(t.at, "medium")}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          {/* customer */}
          <aside className="space-y-5">
            <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
              <h2 className="text-lg font-semibold">Customer</h2>
              <p className="mt-2 text-base font-semibold">{order.customer.name}</p>
              <ul className="mt-3 space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <a href={`tel:${order.customer.phone}`} className="hover:text-rose">
                    {order.customer.phone}
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <a href={`mailto:${order.customer.email}`} className="break-all hover:text-rose">
                    {order.customer.email}
                  </a>
                </li>
                <li className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <span className="text-muted">
                    {order.customer.address}
                    <br />
                    {order.customer.city}, {order.customer.province}, {order.customer.postalCode}
                  </span>
                </li>
              </ul>
              <a
                href={whatsappLink(order.customer.phone, `Hi ${order.customer.name.split(" ")[0]}, it's Butterflies @ Work about your order ${order.reference}.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#1F7A4D] px-4 text-sm font-semibold text-white"
              >
                WhatsApp {order.customer.name.split(" ")[0]}
              </a>
              <div className="mt-3 rounded-2xl bg-bg p-3">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Payment link</p>
                <p className="mt-1 break-all font-mono text-[11px] leading-relaxed text-ink">{paymentUrl}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <CopyButton value={paymentUrl} label="Copy link" />
                  <a
                    href={whatsappLink(
                      order.customer.phone,
                      `Hi ${firstName}, it's Butterflies @ Work. Here is the payment page for order ${order.reference}: ${paymentUrl}`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center rounded-full bg-[#1F7A4D] px-3 text-xs font-semibold text-white"
                  >
                    Send on WhatsApp
                  </a>
                </div>
                <p className="mt-2 text-[11px] text-muted">Send this if they lost their confirmation email — it opens their order, bank details and QR code.</p>
              </div>
              <p className="mt-3 text-xs text-muted">
                Marketing: {order.customer.marketingOptIn ? "opted in" : "not opted in"}
              </p>
            </section>

            <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
              <h2 className="text-lg font-semibold">Private order notes</h2>
              <p id="private-notes-visibility" className="mt-1 text-sm text-muted">Visible to the owner in the dashboard.</p>
              <form action={saveNote} className="mt-2">
                <input type="hidden" name="id" value={order.id} />
                <textarea
                  name="note"
                  rows={5}
                  maxLength={500}
                  aria-label="Private order notes"
                  aria-describedby="private-notes-visibility"
                  defaultValue={order.customer.notes}
                  className="block w-full rounded-2xl border border-line px-3 py-2 text-sm focus:border-rose focus:outline-none"
                  placeholder="Colours chosen, deadline, anything the customer told you…"
                />
                <button className="mt-2 inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm font-semibold hover:border-rose hover:text-rose">
                  Save note
                </button>
              </form>
            </section>

            <section className="rounded-[var(--radius-card)] border border-rose/20 p-5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-rose-dark">Delete this order</h2>
              <p className="mt-1 text-xs text-muted">
                For spam and test orders only. The customer’s page stops working and this cannot be undone.
              </p>
              <form action={removeOrder} className="mt-3 flex flex-wrap items-center gap-2">
                <input type="hidden" name="id" value={order.id} />
                <input type="hidden" name="confirm" value="delete" />
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" required className="h-4 w-4 accent-[var(--color-rose)]" />
                  I’m sure
                </label>
                <button className="inline-flex min-h-9 items-center rounded-full border border-rose px-4 text-xs font-semibold text-rose hover:bg-rose hover:text-white">
                  Delete order
                </button>
              </form>
            </section>
          </aside>
        </div>
      </Container>
    </div>
  );
}
