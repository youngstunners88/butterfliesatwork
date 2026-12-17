import "server-only";
import crypto from "node:crypto";
import { store } from "@/lib/orders/store";

/**
 * Leads: order requests, booking requests and enquiries.
 *
 * These used to exist only as an email. If Resend was missing or down, the customer was
 * told to use WhatsApp and the request was lost. Every valid submission is now saved here
 * first, so the owner always has it in the dashboard; email is a notification, not the
 * system of record.
 */
export type LeadType = "order" | "booking" | "contact";

export type LeadField = { label: string; value: string };

export type Lead = {
  id: string;
  type: LeadType;
  createdAt: string;
  name: string;
  phone: string;
  email: string;
  /** One line for the inbox list. */
  summary: string;
  fields: LeadField[];
  handledAt: string | null;
};

const key = (id: string) => `leads/${id}.json`;
const DEDUP_MS = 10 * 60 * 1000;

export async function saveLead(input: Omit<Lead, "id" | "createdAt" | "handledAt">) {
  const now = new Date();
  const period = Math.floor(now.getTime() / DEDUP_MS);
  const fingerprint = crypto.createHash("sha256").update(JSON.stringify(input)).digest("hex").slice(0, 20).toUpperCase();
  const idFor = (window: number) => {
    const date = new Date(window * DEDUP_MS).toISOString().slice(2, 10).replaceAll("-", "");
    return `LD-${date}-${window.toString(36).toUpperCase()}-${fingerprint}`;
  };
  const s = await store();
  const previous = await s.readVersion(key(idFor(period - 1)));
  if (previous) {
    const lead: Lead = JSON.parse(previous.value);
    if (now.getTime() - Date.parse(lead.createdAt) < DEDUP_MS) return { lead, created: false };
  }
  const lead: Lead = { ...input, id: idFor(period), createdAt: now.toISOString(), handledAt: null };
  if (await s.compareAndSet(key(lead.id), null, JSON.stringify(lead))) return { lead, created: true };
  const existing = await s.readVersion(key(lead.id));
  if (!existing) throw new Error("Lead changed concurrently");
  return { lead: JSON.parse(existing.value) as Lead, created: false };
}

export async function getLead(id: string): Promise<Lead | null> {
  if (!/^LD-[A-Z0-9-]{8,40}$/.test(id)) return null;
  const raw = await (await store()).get(key(id));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Lead;
    return parsed && typeof parsed === "object" && typeof parsed.id === "string" ? parsed : null;
  } catch {
    return null;
  }
}

export async function listLeads(limit = 250): Promise<Lead[]> {
  const s = await store();
  let keys: string[] = [];
  try {
    keys = (await s.list("leads/")).filter((k) => /^leads\/LD-[A-Z0-9-]+\.json$/.test(k));
  } catch {
    return [];
  }
  const out: Lead[] = [];
  for (const k of keys.slice(-limit)) {
    const raw = await s.get(k);
    if (!raw) continue;
    try {
      const lead = JSON.parse(raw) as Lead;
      if (lead && typeof lead.id === "string") out.push(lead);
    } catch {
      /* skip a corrupt lead rather than breaking the inbox */
    }
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function setLeadHandled(id: string, handled: boolean): Promise<boolean> {
  const lead = await getLead(id);
  if (!lead) return false;
  await (await store()).set(key(lead.id), JSON.stringify({ ...lead, handledAt: handled ? new Date().toISOString() : null }));
  return true;
}

export async function deleteLead(id: string): Promise<boolean> {
  const lead = await getLead(id);
  if (!lead) return false;
  await (await store()).del(key(lead.id));
  return true;
}
