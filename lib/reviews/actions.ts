"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isSignedIn } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { verifyTurnstile } from "@/lib/turnstile";
import { addReview, approveReview, notifyOwnerOfReview, readPending, rejectReview } from "@/lib/reviews";
import { writeOverride } from "@/lib/content/overrides";
import { getTestimonials } from "@/lib/content";

export type ReviewState = { ok: boolean; message: string } | null;

const schema = z.object({
  name: z.string().trim().min(2, "Please tell us your name").max(60),
  context: z.string().trim().max(80).default(""),
  quote: z.string().trim().min(15, "A sentence or two, please").max(600),
  rating: z.coerce.number().int().min(1).max(5).default(5),
});

export async function submitReview(_prev: ReviewState, fd: FormData): Promise<ReviewState> {
  if (String(fd.get("company") ?? "") !== "") {
    return { ok: true, message: "Thank you — we'll take a look." }; // honeypot: pretend it worked
  }

  const parsed = schema.safeParse({
    name: fd.get("name"),
    context: fd.get("context") ?? undefined,
    quote: fd.get("quote"),
    rating: fd.get("rating"),
  });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }

  const ip = await clientIp();
  const limit = await rateLimit("review", ip, 3, 10 * 60);
  if (!limit.ok) {
    return { ok: false, message: "You've already sent one just now — give it a minute." };
  }
  if (!(await verifyTurnstile(fd.get("cf-turnstile-response"), ip, "review"))) {
    return { ok: false, message: "The spam check didn't complete. Please try again." };
  }

  const review = await addReview(parsed.data);
  if (review) await notifyOwnerOfReview(review);

  return {
    ok: true,
    message: "Thank you. Your words go to the owner for a quick read before they appear — nothing is published automatically.",
  };
}

export async function approve(fd: FormData) {
  if (!(await isSignedIn())) redirect("/admin");
  await approveReview(String(fd.get("id") ?? ""));
  revalidatePath("/admin/testimonials");
  revalidatePath("/", "layout");
  redirect("/admin/testimonials?saved=approved");
}

export async function reject(fd: FormData) {
  if (!(await isSignedIn())) redirect("/admin");
  await rejectReview(String(fd.get("id") ?? ""));
  revalidatePath("/admin/testimonials");
  redirect("/admin/testimonials?saved=deleted");
}

export async function unpublish(fd: FormData) {
  if (!(await isSignedIn())) redirect("/admin");
  const index = Number(fd.get("index"));
  const published = await getTestimonials();
  const next = published.filter((_, i) => i !== index);
  await writeOverride("testimonials", { items: next });
  revalidatePath("/admin/testimonials");
  revalidatePath("/", "layout");
  redirect("/admin/testimonials?saved=hidden");
}

export async function pendingCount() {
  if (!(await isSignedIn())) return 0;
  return (await readPending()).filter((r) => !r.approvedAt).length;
}
