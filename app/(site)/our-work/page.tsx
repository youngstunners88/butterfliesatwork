import type { Metadata } from "next";
import Link from "next/link";
import { GalleryGrid } from "@/components/gallery/GalleryGrid";
import { ReviewForm } from "@/components/reviews/ReviewForm";
import { getTestimonials } from "@/lib/content";
import { Container, PageIntro } from "@/components/ui";
import { getGallery, getSettings } from "@/lib/content";
import { galleryCategories, galleryLabels, type GalleryCategory } from "@/lib/content/schema";
import { cn, whatsappHref } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Our Work",
  description: "A gallery of handmade beadwork and custom bedazzled pieces from Butterflies @ Work.",
};

type Props = { searchParams: Promise<{ filter?: string }> };

export default async function OurWorkPage({ searchParams }: Props) {
  const { filter } = await searchParams;
  const active = galleryCategories.includes(filter as GalleryCategory) ? (filter as GalleryCategory) : null;
  const all = (await getGallery());
  const items = all.filter((g) => !active || g.category === active);
  const settings = (await getSettings());
  const reviews = await getTestimonials();
  // Only categories that have photos get a chip; empty ones would be dead ends.
  const chips: { key: GalleryCategory | null; label: string }[] = [
    { key: null, label: "All" },
    ...galleryCategories.filter((c) => c === active || all.some((g) => g.category === c)).map((c) => ({ key: c, label: galleryLabels[c] })),
  ];

  return (
    <>
      <PageIntro eyebrow="Gallery" title="Our work">
        <p>Real pieces from the studio, photographed as they were made. Tap any photo to see it larger.</p>
      </PageIntro>
      <Container>
        {/* Filter = shareable URL (?filter=nails), works without JS */}
        <nav aria-label="Filter gallery" className="-mx-5 overflow-x-auto px-5 pb-2">
          <ul className="flex gap-2">
            {chips.map((c) => {
              const isOn = c.key === active;
              const count = c.key ? all.filter((g) => g.category === c.key).length : all.length;
              return (
                <li key={c.label}>
                  <Link
                    href={c.key ? `/our-work?filter=${c.key}` : "/our-work"}
                    scroll={false}
                    aria-current={isOn ? "page" : undefined}
                    className={cn(
                      "inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-[15px] font-medium transition-colors",
                      isOn ? "border-rose bg-rose text-white" : "border-line bg-white text-ink hover:border-rose",
                    )}
                  >
                    {c.label} <span className={isOn ? "text-white" : "text-muted"}>{count}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="mt-8">
          <GalleryGrid key={active ?? "all"} items={items.map((g) => ({ id: g.id, image: g.image, alt: g.alt, caption: g.caption, categoryLabel: galleryLabels[g.category], width: g.width, height: g.height }))} />
        </div>
        <div className="mt-16 rounded-[2rem] bg-surface p-8 text-center">
          <h2 className="text-2xl font-semibold">Seen something you love?</h2>
          <p className="mt-2 text-muted">Send us a message and we&apos;ll make one for you.</p>
          <a href={whatsappHref(settings, "Hi! I saw something in your gallery I'd love to order.")} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-rose px-6 font-semibold text-white hover:bg-rose-dark">
            Enquire on WhatsApp
          </a>
        </div>

        {reviews.length > 0 && (
          <section className="mt-16">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">What people said</h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {reviews.slice(0, 6).map((t, i) => (
                <li key={`${t.name}-${i}`} className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
                  <p className="text-[15px] leading-relaxed">“{t.quote}”</p>
                  <p className="mt-3 text-xs font-semibold text-muted">
                    {t.name}
                    {t.context ? ` · ${t.context}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-14 max-w-xl">
          <ReviewForm />
        </div>
      </Container>
    </>
  );
}
