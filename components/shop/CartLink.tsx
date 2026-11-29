"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/components/shop/CartProvider";
import { cn } from "@/lib/utils";

/** Basket link with a live count. Reads from the client cart, so unknown counts show nothing (no hydration flash). */
export function CartLink({ className, label = true }: { className?: string; label?: boolean }) {
  const { count, ready } = useCart();
  return (
    <Link
      href="/cart"
      aria-label={count > 0 ? `Basket, ${count} item${count === 1 ? "" : "s"}` : "Basket"}
      className={cn(
        "relative inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-white px-3.5 text-sm font-semibold transition-colors hover:border-rose hover:text-rose",
        className,
      )}
    >
      <ShoppingBag className="h-4 w-4" aria-hidden="true" />
      {label && <span className="hidden sm:inline">Basket</span>}
      {ready && count > 0 && (
        <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose px-1 text-[11px] font-bold text-white">
          {count}
        </span>
      )}
    </Link>
  );
}
