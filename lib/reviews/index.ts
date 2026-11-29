import "server-only";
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

export async function readPending(): Promise<Review[]> {
  const raw = await (await store()).get(PENDING);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Review[]) : [];
  } catch {
    return [];
  }
}

async function writePending(list: Review[]) {
  await (await store()).set(PENDING, JSON.stringify(list.slice(-200)));
}

export async function addReview(input: { quote: string; name: string; context: string; rating: number }) {
  const list = await readPending();
  const review: Review = {
    id: `r${Date.now().toString(36)}`,
    quote: input.quote.slice(0, 600),
    name: input.name.slice(0, 60),
    context: input.context.slice(0, 80),
    rating: Math.min(5, Math.max(1, Math.round(input.rating))),
    submittedAt: new Date().toISOString(),
  };
  await writePending([...list, review]);
  return review;
}

/** Moves a pending review into the published list. */
export async function approveReview(id: string) {
  const list = await readPending();
  const review = list.find((r) => r.id === id);
  if (!review) return;
  const published = await getTestimonials();
  const next = [
    ...published,
    { quote: review.quote, name: review.name, context: review.context || `${review.rating}★` },
  ];
  await writeOverride("testimonials", { items: next });
  await writePending(list.map((r) => (r.id === id ? { ...r, approvedAt: new Date().toISOString() } : r)));
}

export async function rejectReview(id: string) {
  const list = await readPending();
  await writePending(list.filter((r) => r.id !== id));
}

/** Used by the public form so a spam bot can't flood the queue. */
export async function reviewRateLimited(ip: string) {
  const key = `reviews/rate/${ip.replace(/[^a-zA-Z0-9.:-]/g, "")}`;
  const s = await store();
  const raw = await s.get(key);
  const last = raw ? Number(raw) : 0;
  if (Date.now() - last < 60_000) return true;
  await s.set(key, String(Date.now()));
  return false;
}

export const notifyOwnerOfReview = async (review: Review) => {
  const s = await getSettings();
  const { sendEmail } = await import("@/lib/forms/email");
  await sendEmail({
    to: process.env.OWNER_EMAIL || s.email,
    subject: `New review waiting for approval from ${review.name}`,
    html: `<p><b>${review.name}</b> (${review.rating}★) wrote:</p><blockquote>${review.quote}</blockquote><p>Approve or delete it at /admin/testimonials</p>`,
  });
};
