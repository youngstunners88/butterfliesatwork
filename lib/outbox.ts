/**
 * Offline outbox — client-side queue of enquiry submissions made with no connection.
 *
 * When a form is submitted offline (or the request fails in transport), the field values are
 * kept here in localStorage. components/OutboxProvider replays them to /api/outbox the moment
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

export function readOutbox(): OutboxItem[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((i) => i && typeof i.id === "string" && i.fields) : [];
  } catch {
    return [];
  }
}

function write(items: OutboxItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items.slice(-MAX_ITEMS)));
  } catch {
    /* private mode / quota — the in-memory form state still shows the message */
  }
}

export function enqueue(kind: OutboxKind, fields: Record<string, string>): OutboxItem {
  const item: OutboxItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    kind,
    fields,
    createdAt: Date.now(),
    tries: 0,
  };
  write([...readOutbox(), item]);
  return item;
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
