/**
 * Offline outbox — client-side queue of enquiry submissions made with no connection.
 *
 * When a form is submitted offline (or the request fails in transport), the field values are
 * kept in the current tab. components/OutboxProvider replays them to /api/outbox the moment
 * the browser is back online, so an enquiry started on the bus is never lost. Only the three
 * no-payment enquiry kinds are queued; checkout is a payment flow and is never auto-replayed.
 *
 * Pure client module: no server imports.
 */
export type OutboxKind = "order" | "booking" | "contact";

export type OutboxItem = {
  id: string;
  kind: OutboxKind;
  fields: Record<string, string>;
  createdAt: number;
  tries: number;
};

const KEY = "baw.outbox.v1";
const MAX_ITEMS = 20;
const TTL_MS = 60 * 60 * 1000;

export function readOutbox(): OutboxItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(KEY);
    const legacy = localStorage.getItem(KEY);
    const parse = (value: string | null): OutboxItem[] => {
      const items: unknown = value ? JSON.parse(value) : [];
      return Array.isArray(items) ? items.filter((item) =>
        item && typeof item.id === "string" && item.fields &&
        ["order", "booking", "contact"].includes(item.kind) &&
        item.createdAt > Date.now() - TTL_MS,
      ) : [];
    };
    const items = [...new Map([...parse(legacy), ...parse(raw)].map((item) => [item.id, item])).values()].slice(-MAX_ITEMS);
    if (!write(items)) return [];
    if (legacy) localStorage.removeItem(KEY);
    return items;
  } catch {
    return [];
  }
}

function write(items: OutboxItem[]): boolean {
  try {
    if (items.length) sessionStorage.setItem(KEY, JSON.stringify(items.slice(-MAX_ITEMS)));
    else sessionStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}

export function enqueue(kind: OutboxKind, fields: Record<string, string>): OutboxItem | null {
  const item: OutboxItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    kind,
    fields,
    createdAt: Date.now(),
    tries: 0,
  };
  const existing = readOutbox();
  const duplicate = existing.find((entry) => entry.kind === kind && JSON.stringify(entry.fields) === JSON.stringify(fields));
  if (duplicate) return duplicate;
  return write([...existing, item]) ? item : null;
}

export function removeItem(id: string) {
  write(readOutbox().filter((i) => i.id !== id));
}

export function bumpTries(id: string) {
  write(readOutbox().map((i) => (i.id === id ? { ...i, tries: i.tries + 1 } : i)));
}

export function outboxCount(): number {
  return readOutbox().length;
}
