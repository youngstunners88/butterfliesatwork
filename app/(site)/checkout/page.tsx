import type { Metadata } from "next";
import { CheckoutForm } from "@/components/shop/CheckoutForm";
import { paymentsConfigured } from "@/lib/payments";

export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: false } };

export default async function CheckoutPage() {
  return (
    <div className="wash-festive grain relative min-h-[70vh]">
      <div className="relative">
        <CheckoutForm paymentsReady={paymentsConfigured()} />
      </div>
    </div>
  );
}
