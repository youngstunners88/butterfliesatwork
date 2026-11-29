import type { Metadata } from "next";
import { CartView } from "@/components/shop/CartView";

export const metadata: Metadata = { title: "Your basket", robots: { index: false, follow: false } };

export default async function CartPage() {
  return (
    <div className="wash-warm grain relative min-h-[60vh]">
      <div className="relative">
        <CartView />
      </div>
    </div>
  );
}
