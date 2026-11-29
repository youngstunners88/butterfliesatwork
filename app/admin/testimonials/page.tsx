import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Check, Trash2, EyeOff, Star } from "lucide-react";
import { Container } from "@/components/ui";
import { isSignedIn } from "@/lib/auth";
import { readPending } from "@/lib/reviews";
import { approve, reject, unpublish } from "@/lib/reviews/actions";
import { getTestimonials } from "@/lib/content";

export const metadata: Metadata = { title: "Reviews", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ReviewsAdmin({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  if (!(await isSignedIn())) redirect("/admin");
  const { saved } = await searchParams;
  const pending = (await readPending()).filter((r) => !r.approvedAt);
  const published = await getTestimonials();

  return (
    <Container className="py-8 sm:py-10">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-gold-ink">Dashboard</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Reviews</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Nothing a customer writes appears on the site until you approve it here. One tap to publish, one to bin.
      </p>

      {saved && (
        <p className="mt-4 rounded-xl bg-sage-soft px-4 py-3 text-sm font-medium text-sage-ink">
          {saved === "approved" ? "Published on the home page." : saved === "hidden" ? "Hidden from the site." : "Deleted."}
        </p>
      )}

      <section className="mt-6">
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          Waiting
          <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-sm font-bold text-gold-ink">{pending.length}</span>
        </h2>

        {pending.length === 0 ? (
          <p className="mt-3 rounded-[var(--radius-card)] bg-white p-6 text-muted ring-1 ring-line">
            Nothing waiting. The review form is on{" "}
            <Link href="/our-work" className="font-semibold text-rose underline underline-offset-4">
              Our Work
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {pending.map((r) => (
              <li key={r.id} className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{r.name}</p>
                    <p className="text-xs text-muted">
                      {r.context || "no product given"} · {new Date(r.submittedAt).toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-0.5" aria-label={`${r.rating} out of 5`}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className={i < r.rating ? "h-4 w-4 fill-gold text-gold" : "h-4 w-4 text-line"} aria-hidden="true" />
                    ))}
                  </span>
                </div>
                <blockquote className="mt-3 border-l-2 border-rose/30 pl-3 text-[15px] text-ink">“{r.quote}”</blockquote>

                <div className="mt-4 flex flex-wrap gap-2">
                  <form action={approve}>
                    <input type="hidden" name="id" value={r.id} />
                    <button className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-sage px-4 text-sm font-semibold text-white hover:bg-sage-ink">
                      <Check className="h-4 w-4" aria-hidden="true" /> Publish
                    </button>
                  </form>
                  <form action={reject}>
                    <input type="hidden" name="id" value={r.id} />
                    <button className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-semibold text-muted hover:border-rose hover:text-rose">
                      <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">Live on the site</h2>
        {published.length === 0 ? (
          <p className="mt-3 rounded-[var(--radius-card)] bg-white p-6 text-muted ring-1 ring-line">No reviews published yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {published.map((t, i) => (
              <li key={`${t.name}-${i}`} className="flex flex-wrap items-start justify-between gap-3 rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
                <div className="max-w-2xl">
                  <p className="text-[15px]">“{t.quote}”</p>
                  <p className="mt-1 text-xs text-muted">
                    {t.name}
                    {t.context ? ` · ${t.context}` : ""}
                  </p>
                </div>
                <form action={unpublish}>
                  <input type="hidden" name="index" value={i} />
                  <button className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-semibold text-muted hover:border-rose hover:text-rose">
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> Hide
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Container>
  );
}
