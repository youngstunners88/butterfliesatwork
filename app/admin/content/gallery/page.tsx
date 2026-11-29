import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Container } from "@/components/ui";
import { isSignedIn } from "@/lib/auth";
import { getGallery } from "@/lib/content";
import { galleryLabels } from "@/lib/content/schema";
import { saveGalleryConsent } from "@/lib/admin/content-actions";

export const metadata: Metadata = { title: "Gallery", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function GalleryEditor({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  if (!(await isSignedIn())) redirect("/admin");
  const { saved } = await searchParams;
  const gallery = await getGallery();

  return (
    <Container className="py-8 sm:py-10">
      <Link href="/admin/content" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All pieces
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">Our Work gallery</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        A photo only appears on the site when consent is ticked — that protects you and the people in the photos.
      </p>
      {saved && <p className="mt-4 rounded-xl bg-sage-soft px-4 py-3 text-sm font-medium text-sage-ink">Saved. It’s live.</p>}

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {gallery.map((g) => (
          <li key={g.id} className="overflow-hidden rounded-[var(--radius-card)] bg-white ring-1 ring-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={g.image} alt="" className="aspect-[4/3] w-full object-cover" />
            <div className="p-4">
              <p className="font-semibold">{g.title}</p>
              <p className="text-xs text-muted">
                {galleryLabels[g.category]}
                {g.date ? ` · ${g.date}` : ""}
              </p>
              <p className="mt-1 text-sm text-muted">{g.caption}</p>
              <form action={saveGalleryConsent} className="mt-3 flex items-center gap-2">
                <input type="hidden" name="id" value={g.id} />
                <input type="hidden" name="consent" value="on" />
                <button className="inline-flex min-h-9 items-center rounded-full border border-line px-3 text-xs font-semibold hover:border-rose hover:text-rose">
                  Consent on file
                </button>
              </form>
            </div>
          </li>
        ))}
        {gallery.length === 0 && (
          <li className="rounded-[var(--radius-card)] bg-white p-8 text-center text-muted ring-1 ring-line">
            Nothing in the gallery yet.
          </li>
        )}
      </ul>

      <Link href="/our-work" target="_blank" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-rose hover:underline">
        See the gallery on the site <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </Container>
  );
}
