import type { Metadata } from "next";
import { Container } from "@/components/ui";
import { TrackOrderForm } from "@/components/orders/TrackOrderForm";
import { getSettings } from "@/lib/content";
import { whatsappHref } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Track your order",
  description: "Look up your Butterflies @ Work order with your order number and email.",
  robots: { index: false, follow: true },
};

export default async function TrackOrderPage() {
  const settings = await getSettings();
  return (
    <Container className="max-w-3xl py-12 sm:py-16">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-gold-ink">Orders</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Where is my order?</h1>
      <p className="mt-3 max-w-xl text-muted">
        Enter the full order number from your confirmation (it starts with <span className="font-mono">BAW-</span> and is
        long, like <span className="font-mono">BAW-3F2C1A7E-9D4B-4C61-8A2E-7B5D0F1C9E63</span>) and the email you used.
        You’ll see the order status here. For payment details, use the private link from your receipt.
      </p>
      <div className="mt-8">
        <TrackOrderForm waHref={whatsappHref(settings, "Hi Butterflies @ Work! I need help finding my order.")} />
      </div>
    </Container>
  );
}
