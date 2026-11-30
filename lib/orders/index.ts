import "server-only";
import crypto from "node:crypto";
import { store } from "./store";
import { orderSchema, type Order, type OrderStatus } from "./types";

/**
 * Order read/write. Every mutation appends to `timeline`, so the dashboard can show a real
 * history and the customer page can say "we got it" without the owner writing anything.
 */

const keyFor = (id: string) => `orders/${id}/order.json`;

/** Human-readable, unique, and safe to type into a bank reference field. */
export function newOrderId(now = new Date()) {
  const y = String(now.getUTCFullYear()).slice(2);
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I/O/0/1 - they get misread over the phone
  // 6 characters from a 32-symbol alphabet (~1.07 billion per day) so a pay-page
  // reference cannot realistically be guessed or walked. Older 4-character orders still work.
  const rand = Array.from(crypto.randomBytes(6))
    .map((b) => alphabet[b % alphabet.length])
    .join("");
  return `BAW-${y}${m}${d}-${rand}`;
}

export async function saveOrder(order: Order): Promise<Order> {
  const parsed = orderSchema.parse(order);
  await (await store()).set(keyFor(parsed.id), JSON.stringify(parsed));
  return parsed;
}

export async function getOrder(id: string): Promise<Order | null> {
  if (!/^BAW-[A-Z0-9-]{6,40}$/i.test(id)) return null;
  const raw = await (await store()).get(keyFor(id.toUpperCase()));
  if (!raw) return null;
  try {
    const parsed = orderSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) console.error("[orders] stored order failed validation", id);
    return parsed.success ? parsed.data : null;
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
  const order = await getOrder(id);
  if (!order) return null;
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
  return saveOrder(next);
}

export async function updateOrder(id: string, patch: Partial<Pick<Order, "courier" | "customer" | "shipping">>): Promise<Order | null> {
  const order = await getOrder(id);
  if (!order) return null;
  const next: Order = { ...order, ...patch, updatedAt: new Date().toISOString() };
  return saveOrder(next);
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
  const order = await getOrder(id);
  if (!order) return null;
  // Never overwrite a customer's already-confirmed payment with a later upload.
  if (order.payment.paidAt) return order;

  const safeName = file.filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80) || "proof";
  const storedKey = `orders/${order.id}/proof-${Date.now()}-${safeName}`;
  const s = await store();
  await s.putFile(storedKey, file.bytes, file.contentType);

  // Remove the previous proof so old bank screenshots don't accumulate in storage.
  const previous = order.payment.proof?.storedKey;
  if (previous && previous !== storedKey) {
    try {
      await s.del(previous);
    } catch {
      /* the new proof is already safe; an orphan is harmless */
    }
  }

  const at = new Date().toISOString();
  const nextStatus = order.status === "new" ? "awaiting_payment" : order.status;
  const next: Order = {
    ...order,
    updatedAt: at,
    status: nextStatus,
    payment: {
      ...order.payment,
      proof: {
        filename: safeName,
        contentType: file.contentType,
        bytes: file.bytes.byteLength,
        storedKey,
        uploadedAt: at,
      },
    },
    timeline: [...order.timeline, { at, status: nextStatus, note: "Proof of payment uploaded" }],
  };
  return saveOrder(next);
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
}): Promise<Order> {
  const now = new Date().toISOString();
  const s = await store();
  let id = newOrderId();
  // Collisions are astronomically unlikely now, but never overwrite an existing order.
  for (let i = 0; i < 5 && (await s.has(keyFor(id))); i++) id = newOrderId();
  return saveOrder({
    id,
    reference: id,
    createdAt: now,
    updatedAt: now,
    status: "new",
    items: input.items,
    customer: input.customer,
    subtotal: input.subtotal,
    courier: null,
    shipping: { courier: "", tracking: "", sentAt: null },
    payment: { method: "eft", paidAt: null, confirmedBy: null, proof: null },
    timeline: [{ at: now, status: "new", note: "Order placed" }],
  });
}

/** Alias kept so call sites read like the thing they do. */
export const advanceOrder = setStatus;
