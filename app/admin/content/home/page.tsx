import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EditorForm, A, T } from "@/components/admin/Editor";
import { Container } from "@/components/ui";
import { isSignedIn } from "@/lib/auth";
import { getHome, getProducts } from "@/lib/content";
import { saveHome } from "@/lib/admin/content-actions";

export const metadata: Metadata = { title: "Home page", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function HomeEditor({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  if (!(await isSignedIn())) redirect("/admin");
  const { saved } = await searchParams;
  const home = await getHome();
  const products = await getProducts("beaded");

  return (
    <Container className="py-8 sm:py-10">
      <Link href="/admin/content" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All pieces
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">Home page words</h1>
      <p className="mt-1 text-sm text-muted">Prices and photos come from your pieces — these are just the words around them.</p>
      {saved && <p className="mt-4 rounded-xl bg-sage-soft px-4 py-3 text-sm font-medium text-sage-ink">Saved. It’s live.</p>}

      <EditorForm action={saveHome} className="mt-6">
        <div className="space-y-5">
          <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
            <h2 className="text-lg font-semibold">Top of the page</h2>
            <div className="mt-4 space-y-4">
              <T name="heroHeadline" label="Headline" defaultValue={home.heroHeadline} required hint="The last two words are coloured automatically." />
              <A name="heroSub" label="Sub-headline" rows={2} defaultValue={home.heroSub} />
              <div className="grid gap-4 sm:grid-cols-2">
                <T name="heroCardTitle" label="Photo card label" defaultValue={home.heroCardTitle} />
                <T name="heroCardText" label="Photo card line" defaultValue={home.heroCardText} />
              </div>
            </div>
          </section>

          <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
            <h2 className="text-lg font-semibold">The pieces section</h2>
            <div className="mt-4 space-y-4">
              <T name="productsHeading" label="Heading" defaultValue={home.productsHeading} />
              <A name="productsIntro" label="Intro" rows={2} defaultValue={home.productsIntro} />
              <div>
                <p className="text-sm font-semibold">Feature on the home page</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {products.map((p) => (
                    <label key={p.slug} className="flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-sm has-[:checked]:border-sage has-[:checked]:bg-sage-soft">
                      <input type="checkbox" name="featuredProducts" value={p.slug} defaultChecked={home.featuredProducts.includes(p.slug)} className="h-4 w-4 accent-[var(--color-sage)]" />
                      {p.name}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
            <h2 className="text-lg font-semibold">How ordering works</h2>
            <div className="mt-4 space-y-4">
              <T name="howItWorksHeading" label="Heading" defaultValue={home.howItWorksHeading} />
              {home.howItWorks.map((step, i) => (
                <div key={i} className="rounded-xl bg-bg p-3 ring-1 ring-line">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">Step {i + 1}</p>
                  <div className="mt-2 space-y-2">
                    <T name="stepTitle" label="Title" defaultValue={step.title} />
                    <A name="stepText" label="Text" rows={2} defaultValue={step.text} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
            <h2 className="text-lg font-semibold">Nails &amp; closing</h2>
            <div className="mt-4 space-y-4">
              <T name="nailsHeading" label="Nails heading" defaultValue={home.nailsHeading} />
              <A name="nailsIntro" label="Nails intro" rows={2} defaultValue={home.nailsIntro} />
              <T name="closingHeading" label="Closing heading" defaultValue={home.closingHeading} />
              <A name="closingText" label="Closing text" rows={2} defaultValue={home.closingText} />
            </div>
          </section>
        </div>
      </EditorForm>

    </Container>
  );
}
