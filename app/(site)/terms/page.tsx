import type { Metadata } from "next";
import { Container, PageIntro } from "@/components/ui";
import { getSettings } from "@/lib/content";

export const metadata: Metadata = { title: "Terms of sale", description: "How orders, payment, delivery and returns work at Butterflies @ Work." };

/**
 * Plain-language terms of sale for a small South African handmade business.
 * The owner should read this once and adjust the lead time and returns window if their
 * practice differs; everything else mirrors how the checkout and pay pages already work.
 */
export default async function TermsPage() {
  const s = (await getSettings());
  return (
    <>
      <PageIntro title="Terms of sale" />
      <Container className="max-w-3xl space-y-5 text-muted [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink">
        <p>
          These terms apply when you order from {s.businessName}. They sit alongside your rights under the Consumer Protection Act
          and the Electronic Communications and Transactions Act, which always apply.
        </p>

        <h2>Orders are requests until we confirm</h2>
        <p>
          Adding an item to your basket and checking out sends us an order request. It is not a binding sale until we confirm
          availability, the final price and the delivery cost with you, usually on WhatsApp. If we cannot make or source what you
          asked for, we will tell you and you will not be charged.
        </p>
        <p>
          Everything is made by hand. Small differences in colour, size and finish are normal and are not defects. Where a piece is
          made to order, the lead time we quote on WhatsApp is an estimate, not a guaranteed date.
        </p>

        <h2>Prices and payment</h2>
        <p>
          Prices are in South African rand and include VAT where applicable. Courier cost is quoted separately and is paid by you.
          We accept payment by EFT to the bank details shown on your payment page, using your order number as the reference. An order
          is only marked paid once the money reflects in our account. We do not ask for card numbers, OTPs or banking passwords, and
          we will never send you a link asking for them.
        </p>

        <h2>Delivery</h2>
        <p>
          We deliver through a courier company to the address you give us. Please check that the address, postal code and phone
          number are correct — re-delivery caused by wrong details may be charged again. Risk passes to you on delivery. If a parcel
          arrives damaged, tell us within 48 hours with photos so we can claim with the courier.
        </p>

        <h2>Changing or cancelling</h2>
        <p>
          You may cancel before we start making the piece and we will refund what you have paid. Once a custom or personalised piece
          is in production it cannot be cancelled, because it cannot be resold. Section 20 of the Consumer Protection Act (the
          cooling-off right for direct marketing) does not apply to orders you place yourself through this website, but nothing here
          removes any right you do have.
        </p>

        <h2>Returns and defects</h2>
        <p>
          If something is faulty or not what you ordered, contact us within 7 days of delivery with a photo. We will repair, replace
          or refund it. We do not accept returns for change of mind on earrings or custom pieces for hygiene and personalisation
          reasons. This does not limit your statutory rights.
        </p>

        <h2>Nail bookings</h2>
        <p>
          A booking request is confirmed only when we reply. Please give at least 24 hours&apos; notice to move or cancel an
          appointment. We may decline a treatment where it would be unsafe, for example over broken skin.
        </p>

        <h2>Our content and your content</h2>
        <p>
          The photos, designs and words on this site belong to {s.businessName}. Please do not copy them for commercial use. If you
          send us a review or a photo, you give us permission to publish it (with your first name only) and you confirm it is yours to
          share.
        </p>

        <h2>Liability</h2>
        <p>
          We are responsible for loss that is a foreseeable result of our own failure to take reasonable care. We are not responsible
          for delays caused by couriers, load-shedding, strikes or other events outside our control, but we will always help you
          resolve them.
        </p>

        <h2>Questions</h2>
        <p>
          Email <a className="text-rose underline" href={`mailto:${s.email}`}>{s.email}</a> or message us on WhatsApp. Our privacy
          notice explains how we handle your information.
        </p>
        <p className="text-sm">Last updated: December 2026.</p>
      </Container>
    </>
  );
}
