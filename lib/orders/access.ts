import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Order } from "./types";

function accessKey(order: Order) {
  if (order.accessKey) return order.accessKey;
  const secret = process.env.ADMIN_SESSION_SECRET;
  // Existing orders remain recoverable through the owner and the legacy tracking form.
  return secret ? createHmac("sha256", secret).update(`legacy-order:${order.id}`).digest("base64url") : null;
}

export function paymentPath(order: Order) {
  const key = accessKey(order);
  return key ? `/pay/${order.reference}?key=${key}` : null;
}

export function hasOrderAccess(order: Order, key: unknown): boolean {
  if (typeof key !== "string" || !/^[\w-]{43}$/.test(key)) return false;
  const expected = accessKey(order);
  return !!expected && timingSafeEqual(Buffer.from(expected), Buffer.from(key));
}
