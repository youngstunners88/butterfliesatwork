import "server-only";
import crypto from "node:crypto";
import { store } from "./store";
import { isPayable, orderSchema, type Order, type OrderStatus } from "./types";

/**
 * Order read/write. Every mutation appends to `timeline`, so the dashboard can show a real
 * history and the customer page can say "we got it" without the owner writing anything.
 */

const keyFor = (id: string) => `orders/${id}/order.json`;

export async function getOrder(id: string): Promise<Order | null> {
  return (await readOrder(id))?.order ?? null;
}

async function readOrder(id: string) {
  if (!/^BAW-[A-Z0-9-]{6,40}$/i.test(id)) return null;
  const stored = await (await store()).readVersion(keyFor(id.toUpperCase()));
  if (!stored) return null;
  try {
    const parsed = orderSchema.safeParse(JSON.parse(stored.value));
    if (!parsed.success) console.error("[orders] stored order failed validation", id);
    return parsed.success ? { order: parsed.data, version: stored.version } : null;
  } catch {
    console.error("[orders] stored order is not valid JSON", id);
    return null;
  }
}

export async function listOrders(): Promise<Order[]> {
  const s = await store();
  const keys = await s.list("orders/");
  const orders: Order[] = [];
  for (const key of keys) {
    if (!key.endsWith("/order.json")) continue;
    const raw = await s.get(key);
    if (!raw) continue;
    try {
      const parsed = orderSchema.safeParse(JSON.parse(raw));
      if (parsed.success) orders.push(parsed.data);
    } catch {
      console.error("[orders] skipping unreadable order", key);
    }
  }
  return orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function setStatus(id: string, status: OrderStatus, note = "", by = "owner"): Promise<Order | null> {
  const result = await mutateOrder(id, (order) => {
    const at = new Date().toISOString();
    const next: Order = {
      ...order,
      status,
      updatedAt: at,
      payment:
        status === "paid"
          ? { ...order.payment, paidAt: order.payment.paidAt ?? at, confirmedBy: by }
          : order.payment,
      timeline: [...order.timeline, { at, status, note }],
    };
    return next;
  });
  return result?.next ?? null;
}

async function mutateOrder(id: string, change: (order: Order) => Order | null) {
  const s = await store();
  for (let attempt = 0; attempt < 5; attempt++) {
    const found = await readOrder(id);
    if (!found) return null;
    const updated = change(found.order);
    if (!updated) return null;
    const next = orderSchema.parse(updated);
    if (await s.compareAndSet(keyFor(next.id), found.version, JSON.stringify(next))) {
      return { next, previous: found.order };
    }
  }
  throw new Error("Order changed concurrently");
}

export async function updateOrder(id: string, patch: Partial<Pick<Order, "courier" | "customer" | "shipping">>): Promise<Order | null> {
  const result = await mutateOrder(id, (order) => ({ ...order, ...patch, updatedAt: new Date().toISOString() }));
  return result?.next ?? null;
}

/** Removes the order record. Used for spam and test orders; there is no undo. */
export async function deleteOrder(id: string): Promise<boolean> {
  const order = await getOrder(id);
  if (!order) return false;
  const s = await store();
  if (order.payment.proof) await s.del(order.payment.proof.storedKey);
  await s.del(keyFor(order.id));
  return true;
}

export async function attachProof(
  id: string,
  file: { filename: string; contentType: string; bytes: Uint8Array },
): Promise<Order | null> {
  const safeName = file.filename;
  const storedKey = `orders/${id}/proof-${crypto.randomUUID()}-${safeName}`;
  const s = await store();
  await s.putFile(storedKey, file.bytes, file.contentType);
  const result = await mutateOrder(id, (order) => {
    if (!isPayable(order)) return null;
    const at = new Date().toISOString();
    const status = order.status === "new" ? "awaiting_payment" : order.status;
    return {
      ...order,
      updatedAt: at,
      status,
      payment: {
        ...order.payment,
        proof: { filename: safeName, contentType: file.contentType, bytes: file.bytes.byteLength, storedKey, uploadedAt: at },
      },
      timeline: [...order.timeline, { at, status, note: "Proof of payment uploaded" }],
    };
  });
  // An indeterminate storage failure throws above, so we don't delete a possibly committed proof.
  const obsolete = result ? result.previous.payment.proof?.storedKey : storedKey;
  if (obsolete) await s.del(obsolete).catch(() => console.error("[orders] proof cleanup failed"));
  return result?.next ?? null;
}

export async function readProof(order: Order) {
  if (!order.payment.proof) return null;
  return (await store()).getFile(order.payment.proof.storedKey);
}

/** A brand-new order. Prices must already be re-read server-side by the caller. */
export async function createOrder(input: {
  items: Order["items"];
  customer: Order["customer"];
  subtotal: number;
  id: string;
  checkoutFingerprint: string;
}): Promise<{ order: Order; created: boolean }> {
  const now = new Date().toISOString();
  const { id, ...details } = input;
  const s = await store();
  const order = orderSchema.parse({
    ...details,
    id,
    accessKey: crypto.randomBytes(32).toString("base64url"),
    reference: id,
    createdAt: now,
    updatedAt: now,
    status: "new",
    courier: null,
    shipping: { courier: "", tracking: "", sentAt: null },
    payment: { method: "eft", paidAt: null, confirmedBy: null, proof: null },
    timeline: [{ at: now, status: "new", note: "Order placed" }],
  });
  if (await s.compareAndSet(keyFor(id), null, JSON.stringify(order))) return { order, created: true };
  const existing = await getOrder(id);
  if (!existing || existing.checkoutFingerprint !== input.checkoutFingerprint) throw new Error("Checkout already used");
  return { order: existing, created: false };
}

/** Alias kept so call sites read like the thing they do. */
export const advanceOrder = setStatus;
