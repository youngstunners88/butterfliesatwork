"use client";

import { useActionState, useState } from "react";
import { Star } from "lucide-react";
import { submitReview, type ReviewState } from "@/lib/reviews/actions";
import { Turnstile } from "@/components/forms/Turnstile";
import { cn } from "@/lib/utils";

/** Public review form. Nothing appears on the site until the owner approves it. */
export function ReviewForm() {
  const [state, action, pending] = useActionState<ReviewState, FormData>(submitReview, null);
  const [rating, setRating] = useState(5);

  if (state?.ok) {
    return (
      <div className="rounded-[var(--radius-card)] bg-sage-soft p-6 text-center">
        <p className="text-lg font-semibold text-sage-ink">Thank you.</p>
        <p className="mt-1 text-sm text-sage-ink/90">{state.message}</p>
      </div>
    );
  }

  return (
    <form action={action} className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line sm:p-6">
      <h2 className="text-xl font-semibold">Tell us how it went</h2>
      <p className="mt-1 text-sm text-muted">Your words help the next person decide. They go live after a quick read.</p>

      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Company <input type="text" name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <Turnstile action="review" />

      <fieldset className="mt-4">
        <legend className="text-sm font-semibold">How many stars?</legend>
        <div className="mt-1 flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer p-1" title={`${n} star${n === 1 ? "" : "s"}`}>
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
              <Star className={cn("h-7 w-7", n <= rating ? "fill-gold text-gold" : "text-line")} aria-hidden="true" />
              <span className="sr-only">{n} stars</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="mt-4 block">
        <span className="text-sm font-semibold">Your name</span>
        <input
          name="name"
          required
          className="mt-1 block w-full rounded-xl border border-line px-3 py-2.5 focus:border-rose focus:outline-none"
          placeholder="Thandi M."
        />
      </label>

      <label className="mt-3 block">
        <span className="text-sm font-semibold">
          What did you buy? <span className="font-normal text-muted">(optional)</span>
        </span>
        <input
          name="context"
          className="mt-1 block w-full rounded-xl border border-line px-3 py-2.5 focus:border-rose focus:outline-none"
          placeholder="Butterfly bracelet, gift for my sister"
        />
      </label>

      <label className="mt-3 block">
        <span className="text-sm font-semibold">Your review</span>
        <textarea
          name="quote"
          required
          rows={4}
          className="mt-1 block w-full rounded-xl border border-line px-3 py-2.5 focus:border-rose focus:outline-none"
          placeholder="It arrived beautifully wrapped and she hasn't taken it off since…"
        />
      </label>

      {state && !state.ok && (
        <p role="alert" className="mt-3 rounded-xl bg-rose-soft px-3 py-2 text-sm font-medium text-rose-dark">
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-rose px-6 font-semibold text-white hover:bg-rose-dark disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send my review"}
      </button>
    </form>
  );
}
