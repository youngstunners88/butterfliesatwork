"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartLine = {
  slug: string;
  name: string;
  sku: string;
  price: number;
  quantity: number;
  /** "Colour: Pink" - free text so any product option works. */
  option: string;
  image: string;
};

const KEY = "baw.cart.v1";
const CHECKOUT_KEY = "baw.checkout.v1";
const MAX_QTY = 20;

type CartContext = {
  lines: CartLine[];
  ready: boolean;
  checkoutKey: string;
  count: number;
  subtotal: number;
  add: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  setQuantity: (slug: string, option: string, quantity: number) => void;
  remove: (slug: string, option: string) => void;
  clear: () => void;
};

const Ctx = createContext<CartContext | null>(null);

const lineKey = (l: Pick<CartLine, "slug" | "option">) => `${l.slug}::${l.option}`;

function read(): CartLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (l): l is CartLine =>
        !!l && typeof l.slug === "string" && typeof l.price === "number" && typeof l.quantity === "number" && l.quantity > 0,
    );
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [checkoutKey, setCheckoutKey] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setLines(read());
    const fresh = crypto.randomUUID();
    try {
      const saved = sessionStorage.getItem(CHECKOUT_KEY);
      sessionStorage.setItem(CHECKOUT_KEY, saved || fresh);
      setCheckoutKey(saved || fresh);
    } catch {
      setCheckoutKey(fresh);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
      /* private mode - the cart still works for this page view */
    }
  }, [lines, ready]);

  const add = useCallback((line: Omit<CartLine, "quantity">, quantity = 1) => {
    setLines((prev) => {
      const i = prev.findIndex((l) => lineKey(l) === lineKey(line));
      if (i === -1) return [...prev, { ...line, quantity: Math.min(MAX_QTY, Math.max(1, quantity)) }];
      const next = [...prev];
      next[i] = { ...next[i], quantity: Math.min(MAX_QTY, next[i].quantity + quantity) };
      return next;
    });
  }, []);

  const setQuantity = useCallback((slug: string, option: string, quantity: number) => {
    setLines((prev) =>
      quantity <= 0
        ? prev.filter((l) => lineKey(l) !== lineKey({ slug, option }))
        : prev.map((l) => (lineKey(l) === lineKey({ slug, option }) ? { ...l, quantity: Math.min(MAX_QTY, quantity) } : l)),
    );
  }, []);

  const remove = useCallback((slug: string, option: string) => {
    setLines((prev) => prev.filter((l) => lineKey(l) !== lineKey({ slug, option })));
  }, []);

  const clear = useCallback(() => {
    const fresh = crypto.randomUUID();
    setCheckoutKey(fresh);
    setLines([]);
    try {
      sessionStorage.setItem(CHECKOUT_KEY, fresh);
      localStorage.removeItem(KEY);
    } catch {
      /* Storage may be unavailable. */
    }
  }, []);

  const value = useMemo<CartContext>(
    () => ({
      lines,
      ready,
      checkoutKey,
      count: lines.reduce((n, l) => n + l.quantity, 0),
      subtotal: lines.reduce((n, l) => n + l.price * l.quantity, 0),
      add,
      setQuantity,
      remove,
      clear,
    }),
    [lines, ready, checkoutKey, add, setQuantity, remove, clear],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
