import "server-only";
import crypto from "node:crypto";
import { listOrders } from "@/lib/orders";
import { orderTotal, type Order } from "@/lib/orders/types";
import { store } from "@/lib/orders/store";

/**
 * Customers, derived from real orders.
 *
 * There is no separate customer table to keep in sync: we group orders by email (falling
 * back to phone) so the CRM can never claim someone bought who didn't. Tags and notes are
 * stored separately, keyed by a hash of that identity.
 */
export type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  province: string;
  orders: number;
  spent: number;
  lastOrderAt: string;
  firstOrderAt: string;
  marketing: boolean;
  tags: string[];
  notes: string;
  refs: string[];
};

export type CustomerMeta = { tags: string[]; notes: string };

export const customerId = (email: string, phone: string) =>
  crypto
    .createHash("sha256")
    .update((email || phone).toLowerCase().trim())
    .digest("hex")
    .slice(0, 12);

const metaKey = (id: string) => `crm/${id}`;

export async function readCustomerMeta(id: string): Promise<CustomerMeta> {
  const s = await store();
  const raw = await s.get(metaKey(id));
  if (!raw) return { tags: [], notes: "" };
  try {
    const parsed = JSON.parse(raw) as Partial<CustomerMeta>;
    return { tags: Array.isArray(parsed.tags) ? parsed.tags : [], notes: typeof parsed.notes === "string" ? parsed.notes : "" };
  } catch {
    return { tags: [], notes: "" };
  }
}

export async function writeCustomerMeta(id: string, meta: CustomerMeta) {
  await (await store()).set(metaKey(id), JSON.stringify(meta));
}

export async function getCustomers(): Promise<Customer[]> {
  const orders = await listOrders();
  const byId = new Map<string, { orders: Order[] }>();

  for (const o of orders) {
    if (o.status === "cancelled") continue;
    const id = customerId(o.customer.email, o.customer.phone);
    const entry = byId.get(id) ?? { orders: [] };
    entry.orders.push(o);
    byId.set(id, entry);
  }

  const out: Customer[] = [];
  for (const [id, { orders: list }] of byId) {
    const sorted = [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const latest = sorted[sorted.length - 1];
    const meta = await readCustomerMeta(id);
    out.push({
      id,
      name: latest.customer.name,
      email: latest.customer.email,
      phone: latest.customer.phone,
      city: latest.customer.city,
      province: latest.customer.province,
      orders: sorted.length,
      spent: sorted.filter((o) => o.payment.paidAt).reduce((n, o) => n + orderTotal(o), 0),
      lastOrderAt: latest.createdAt,
      firstOrderAt: sorted[0].createdAt,
      marketing: sorted.some((o) => o.customer.marketingOptIn),
      tags: meta.tags,
      notes: meta.notes,
      refs: sorted.map((o) => o.reference),
    });
  }

  return out.sort((a, b) => b.lastOrderAt.localeCompare(a.lastOrderAt));
}

export async function getCustomer(id: string) {
  const all = await getCustomers();
  const customer = all.find((c) => c.id === id);
  if (!customer) return null;
  const orders = (await listOrders()).filter((o) => customer.refs.includes(o.reference));
  return { customer, orders };
}
