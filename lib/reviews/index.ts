import "server-only";
import { randomUUID } from "node:crypto";
import { store } from "@/lib/orders/store";
import { writeOverride } from "@/lib/content/overrides";
import { getTestimonials, getSettings } from "@/lib/content";

/**
 * Customer reviews, moderated.
 *
 * Submissions land in `reviews/pending.json` and are invisible on the site. Approving one
 * copies it into the `testimonials` content override, which is what the homepage reads.
 * Nothing a stranger types can ever appear without the owner pressing Approve.
 */
export type Review = {
  id: string;
  quote: string;
  name: string;
  context: string;
  rating: number;
  submittedAt: string;
  /** Set once approved, so the admin list can show history. */
  approvedAt?: string;
};

const PENDING = "reviews/pending.json";

async function readQueue() {
  const stored = await (await store()).readVersion(PENDING);
  const list: unknown = stored ? JSON.parse(stored.value) : [];
  if (!Array.isArray(list)) throw new Error("Reviews queue is unreadable");
  return { list: list as Review[], version: stored?.version ?? null };
}

export async function readPending(): Promise<Review[]> {
  return (await readQueue()).list;
}

async function changePending<T>(change: (list: Review[]) => { value: T; next?: Review[] }): Promise<T> {
  const s = await store();
  for (let attempt = 0; attempt < 5; attempt++) {
    const { list, version } = await readQueue();
    const { value, next } = change(list);
    if (!next || await s.compareAndSet(PENDING, version, JSON.stringify(next.slice(-200)))) return value;
  }
  throw new Error("Reviews queue changed concurrently");
}

export async function addReview(input: Pick<Review, "quote" | "name" | "context" | "rating">) {
  const now = Date.now();
  const review: Review = { ...input, id: randomUUID(), submittedAt: new Date(now).toISOString() };
  return changePending<Review | null>((list) => {
    const duplicate = list.some((entry) => entry.quote === input.quote && entry.name === input.name &&
      entry.context === input.context && entry.rating === input.rating && now - Date.parse(entry.submittedAt) < 600_000);
    return duplicate ? { value: null } : { value: review, next: [...list, review] };
  });
}

/** Moves a pending review into the published list. */
export async function approveReview(id: string) {
  const list = await readPending();
  const review = list.find((r) => r.id === id);
  if (!review || review.approvedAt) return;
  const published = await getTestimonials();
  const next = [
    ...published,
    { quote: review.quote, name: review.name.trim().split(/\s+/)[0], context: review.context || `${review.rating}★` },
  ];
  await writeOverride("testimonials", { items: next });
  await changePending((current) => ({
    value: undefined,
    next: current.map((r) => (r.id === id ? { ...r, approvedAt: new Date().toISOString() } : r)),
  }));
}

export async function rejectReview(id: string) {
  await changePending((list) => ({ value: undefined, next: list.filter((r) => r.id !== id) }));
}

const esc = (v: string) =>
  v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export const notifyOwnerOfReview = async (review: Review) => {
  const s = await getSettings();
  const { sendEmail } = await import("@/lib/forms/email");
  const { headerSafe } = await import("@/lib/request");
  await sendEmail({
    to: process.env.OWNER_EMAIL || s.email,
    subject: headerSafe(`New review waiting for approval from ${review.name}`, 160),
    html: `<p><b>${esc(review.name)}</b> (${review.rating}★) wrote:</p><blockquote>${esc(review.quote)}</blockquote><p>Approve or delete it at /admin/testimonials</p>`,
  });
};
