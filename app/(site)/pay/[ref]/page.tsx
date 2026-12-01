import type { Metadata } from "next";
import Link from "next/link";

import { AlertCircle, CheckCircle2, Clock, MessageCircle, Smartphone } from "lucide-react";
import { CopyRow, ProofUpload } from "@/components/shop/PayPanel";
import { Container } from "@/components/ui";
import { getOrder } from "@/lib/orders";
import { orderTotal, statusLabel, statusTone } from "@/lib/orders/types";
import { getBankDetails } from "@/lib/payments";
import { qrSvg } from "@/lib/qr";
import { getSettings } from "@/lib/content";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { cn, formatPrice, siteUrl, whatsappHref } from "@/lib/utils";

export const metadata: Metadata = { title: "Pay for your order", robots: { index: false, follow: false } };

/** Partially hide contact details so a guessed reference never exposes a full phone/email. */
const maskEmail = (e: string) => {
  const [user, domain] = e.split("@");
  if (!domain) return e;
  return `${user.slice(0, 1)}•••@${domain}`;
};
const maskPhone = (p: string) => (p.length <= 4 ? p : `${p.slice(0, 3)}•••${p.slice(-3)}`);

export default async function PayPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;

  // The reference is a capability, but throttle lookups so refs cannot be enumerated to
  // harvest customer details (security audit #2). Generous for a real customer reloading.
  const ip = await clientIp();
  const limit = await rateLimit("pay-page", ip, 30, 10 * 60);
  if (!limit.ok) {
    return (
      <div className="wash-warm grain relative min-h-[60vh]">
        <Container className="relative py-16">
          <div className="mx-auto max-w-lg rounded-[var(--radius-card)] bg-white p-7 ring-1 ring-line">
            <h1 className="text-2xl font-semibold">One moment</h1>
            <p className="mt-2 text-muted">
              We’ve had a lot of lookups from this connection. Please wait a minute and refresh, or message us on
              WhatsApp with your reference and we’ll help straight away.
            </p>
          </div>
        </Container>
      </div>
    );
  }

  const order = await getOrder(ref);

  if (!order) {
    return (
      <div className="wash-warm grain relative min-h-[60vh]">
        <Container className="relative py-16">
          <div className="mx-auto max-w-lg rounded-[var(--radius-card)] bg-white p-7 ring-1 ring-line">
            <h1 className="text-2xl font-semibold">We can’t find that order</h1>
            <p className="mt-2 text-muted">
              Check the reference in your confirmation email — it looks like <span className="font-mono">BAW-261129-A7F3K9</span>.
              References are not case-sensitive.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/shop" className="inline-flex min-h-11 items-center rounded-full bg-rose px-5 font-semibold text-white hover:bg-rose-dark">
                Back to the catalogue
              </Link>
              <Link href="/about-contact" className="inline-flex min-h-11 items-center rounded-full border border-line px-5 font-semibold hover:border-rose hover:text-rose">
                Ask us to find it
              </Link>
            </div>
          </div>
        </Container>
      </div>
    );
  }

  const bank = getBankDetails();
  const settings = (await getSettings());
  const total = orderTotal(order);
  const courierUnknown = order.courier === null;
  const paid = order.status === "paid" || order.status === "making" || order.status === "shipped" || order.status === "delivered";
  const qr = await qrSvg(`${siteUrl}/pay/${order.reference}`);

  return (
    <div className="wash-warm grain relative min-h-[70vh]">
      <Container className="relative py-10 sm:py-14">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-gold-ink">Order {order.reference}</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              {paid ? "Thank you — you’re all paid up." : "Almost yours."}
            </h1>
            <p className="mt-2 max-w-xl text-muted">
              {paid
                ? "We're on it. You’ll hear from us on WhatsApp when your piece is ready to go out."
                : "Pay by EFT with your reference, then send us the proof. Nothing ships until we’ve confirmed the whole total, including courier."}
            </p>
          </div>
          <span className={cn("inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold", statusTone[order.status])}>
            {paid ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <Clock className="h-4 w-4" aria-hidden="true" />}
            {statusLabel[order.status]}
          </span>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          {/* ------------------------------------------------------- payment card */}
          <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line sm:p-7">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-5">
              <div>
                <p className="text-sm text-muted">Due now (excluding courier)</p>
                <p className="text-3xl font-bold tabular-nums text-rose-dark">{formatPrice(total)}</p>
              </div>
              {courierUnknown && (
                <p className="inline-flex max-w-[16rem] items-start gap-2 rounded-2xl bg-gold-soft px-3 py-2 text-xs font-medium text-gold-ink">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Courier is quoted separately, once we’ve packed your parcel.
                </p>
              )}
            </div>

            {bank ? (
              <>
                <div className="mt-4">
                  <CopyRow label="Your payment reference" value={order.reference} mono />
                  <CopyRow label="Account name" value={bank.accountName} />
                  <CopyRow label="Bank" value={bank.bankName} />
                  <CopyRow label="Account number" value={bank.accountNumber} mono />
                  <CopyRow label="Branch code" value={bank.branchCode} mono />
                  <CopyRow label="Account type" value={bank.accountType} />
                </div>

                <div className="mt-5 flex flex-col items-center gap-4 rounded-[var(--radius-card)] bg-surface p-5 sm:flex-row">
                  <div className="shrink-0 rounded-2xl bg-white p-2.5 ring-1 ring-line" dangerouslySetInnerHTML={{ __html: qr }} />
                  <div>
                    <p className="inline-flex items-center gap-2 font-semibold">
                      <Smartphone className="h-4 w-4 text-rose" aria-hidden="true" /> Scan to finish on your phone
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      Point your phone camera here to open this page on your phone, then copy the details straight into your banking app.
                    </p>
                    {bank.payShap && (
                      <p className="mt-2 text-sm">
                        Or pay to PayShap ID <span className="font-mono font-semibold">{bank.payShap}</span>
                      </p>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="mt-5 rounded-[var(--radius-card)] bg-gold-soft p-5">
                <p className="font-semibold text-gold-ink">Our banking details are being set up.</p>
                <p className="mt-1 text-sm text-gold-ink/90">
                  Message us on WhatsApp with your reference and we’ll send them straight away — or you’ll get them by email shortly.
                </p>
                <a
                  href={whatsappHref(settings, `Hi! I've just placed order ${order.reference} and I'd like the banking details.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1F7A4D] px-5 text-sm font-semibold text-white"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp us
                </a>
              </div>
            )}

            {!paid && bank && <ProofUpload orderId={order.id} />}
          </section>

          {/* ---------------------------------------------------------- your order */}
          <aside>
            <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
              <h2 className="text-lg font-semibold">Your order</h2>
              <ul className="mt-3 space-y-3 text-sm">
                {order.items.map((i) => (
                  <li key={`${i.slug}-${i.option}`} className="flex justify-between gap-3">
                    <span>
                      {i.quantity} × {i.name}
                      {i.option && <span className="block text-muted">{i.option}</span>}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">{formatPrice(i.price * i.quantity)}</span>
                  </li>
                ))}
              </ul>
              <dl className="mt-4 space-y-1.5 border-t border-line pt-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="font-semibold tabular-nums">{formatPrice(order.subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Courier</dt>
                  <dd className="tabular-nums">{order.courier === null ? "To be quoted" : formatPrice(order.courier)}</dd>
                </div>
                <div className="flex justify-between pt-1 text-base font-bold">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{order.courier === null ? `${formatPrice(order.subtotal)} + courier` : formatPrice(total)}</dd>
                </div>
              </dl>

              <div className="mt-4 border-t border-line pt-3 text-sm">
                <p className="font-semibold">{order.customer.name}</p>
                <p className="text-muted">{maskEmail(order.customer.email)}</p>
                <p className="text-muted">{maskPhone(order.customer.phone)}</p>
                <p className="mt-1 text-muted">
                  {order.customer.address}, {order.customer.city}, {order.customer.province}, {order.customer.postalCode}
                </p>
              </div>
            </section>

            {order.shipping?.tracking && (
              <section className="mt-4 rounded-[var(--radius-card)] bg-sage-soft p-5">
                <h2 className="text-sm font-bold uppercase tracking-wider text-sage-ink">On its way</h2>
                <p className="mt-1 text-sm text-sage-ink">
                  {order.shipping.courier || "Courier"} · waybill <span className="font-mono font-semibold">{order.shipping.tracking}</span>
                </p>
                <p className="mt-2 text-xs text-sage-ink/80">
                  Bring this number to the courier’s site if you need to change the delivery address.
                </p>
              </section>
            )}

            <section className="mt-4 rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
              <h2 className="text-sm font-bold uppercase tracking-wider text-gold-ink">Progress</h2>
              <ol className="mt-3 space-y-3 text-sm">
                {order.timeline.slice(-5).map((t, i) => (
                  <li key={`${t.at}-${i}`} className="flex gap-3">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rose" aria-hidden="true" />
                    <span>
                      <span className="font-semibold">{statusLabel[t.status]}</span>
                      {t.note && <span className="text-muted"> · {t.note}</span>}
                      <span className="block text-xs text-muted">{new Date(t.at).toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" })}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>

            <p className="mt-4 text-sm text-muted">
              Something wrong with this order?{" "}
              <Link href="/about-contact" className="font-semibold text-rose underline underline-offset-4">
                Tell us here
              </Link>
              .
            </p>
          </aside>
        </div>
      </Container>
    </div>
  );
}
