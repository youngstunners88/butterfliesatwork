import type { Metadata } from "next";
import { SafeImage as Image } from "@/components/SafeImage";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, ImagePlus, Trash2 } from "lucide-react";
import { EditorForm, A, L, Sel, T, Toggle } from "@/components/admin/Editor";
import { Container } from "@/components/ui";
import { isSignedIn } from "@/lib/auth";
import { getProduct } from "@/lib/content";
import { products_collections } from "@/lib/content/schema";
import { deleteProduct, restoreProduct, saveProduct, uploadProductImage } from "@/lib/admin/content-actions";
import { SmartImageInput } from "@/components/forms/SmartImageInput";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Edit a piece", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const COLLECTIONS = products_collections.map((c) => ({ value: c, label: c[0].toUpperCase() + c.slice(1) }));

const optionsToText = (options: { name: string; values: string[] }[]) =>
  options.map((o) => `${o.name}: ${o.values.join(" | ")}`).join("\n");

export default async function ProductEditor({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ saved?: string; uploaded?: string }>;
}) {
  if (!(await isSignedIn())) notFound();
  const { slug } = await params;
  const { saved, uploaded } = await searchParams;
  const isNew = slug === "new";
  const product = isNew ? null : await getProduct(slug);
  if (!isNew && !product) notFound();

  return (
    <Container className="py-8 sm:py-10">
      <Link href="/admin/content" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All pieces
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{isNew ? "Add a piece" : product!.name}</h1>
          {!isNew && (
            <p className="mt-1 text-sm text-muted">
              {product!.priceConfirmed ? formatPrice(product!.price) : "Price on request"} ·{" "}
              {product!.available ? "for sale" : "sold out"}
            </p>
          )}
        </div>
        {!isNew && (
          <Link href={`/shop/${slug}`} target="_blank" className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose hover:underline">
            View on site <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>

      {saved && <p className="mt-4 rounded-xl bg-sage-soft px-4 py-3 text-sm font-medium text-sage-ink">Saved. It’s live.</p>}
      {uploaded && <p className="mt-4 rounded-xl bg-sage-soft px-4 py-3 text-sm font-medium text-sage-ink">Photo added.</p>}

      <EditorForm action={saveProduct} className="mt-6">
        <input type="hidden" name="_slug" value={isNew ? "" : slug} />

        <div className="space-y-5">
          <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
            <h2 className="text-lg font-semibold">The basics</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <T name="name" label="Name" required defaultValue={product?.name} className="sm:col-span-2" />
              {isNew && <T name="newSlug" label="Link (leave blank to build it from the name)" placeholder="e.g. beaded-earrings" className="sm:col-span-2" />}
              <Sel name="collection" label="Collection" options={COLLECTIONS} defaultValue={product?.collection ?? "charms"} />
              <Sel
                name="category"
                label="Where it lives"
                options={[
                  { value: "beaded", label: "Shop catalogue" },
                  { value: "custom", label: "Custom orders page" },
                ]}
                defaultValue={product?.category ?? "beaded"}
              />
              <T name="sku" label="SKU (optional)" defaultValue={product?.sku} hint="Shows on your order exports." />
              <T name="sort" label="Order in the grid" type="number" defaultValue={product?.sort ?? 100} hint="Lower numbers come first." />
              <A name="summary" label="Short description" rows={2} defaultValue={product?.summary} required hint="One sentence, shown on the card." className="sm:col-span-2" />
              <A name="details" label="Full details" rows={4} defaultValue={product?.details} hint="The longer paragraph on the product page." className="sm:col-span-2" />
            </div>
          </section>

          <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
            <h2 className="text-lg font-semibold">Price</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <T name="price" label="Price (R)" type="number" min="0" step="1" defaultValue={product?.price ?? 0} required />
              <Toggle name="priceConfirmed" label="Price is confirmed" hint="Untick to show “Price on request”." defaultChecked={product?.priceConfirmed ?? true} />
              <Toggle name="priceFrom" label="Show as “From R…”" defaultChecked={product?.priceFrom ?? false} />
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <T name="leadTime" label="Making time" defaultValue={product?.leadTime} placeholder="Made to order" />
              <T name="stock" label="Stock left (blank = made to order)" type="number" min="0" defaultValue={product?.stock ?? ""} />
              <T name="badge" label="Ribbon (optional)" defaultValue={product?.badge} placeholder="New" />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Toggle name="available" label="Available to order" hint="Untick to mark it sold out." defaultChecked={product?.available ?? true} />
              <Toggle name="featured" label="Feature on the home page" defaultChecked={product?.featured ?? false} />
            </div>
          </section>

          <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
            <h2 className="text-lg font-semibold">Choices the customer picks</h2>
            <p className="mt-1 text-sm text-muted">
              One option per line, like <code className="rounded bg-surface px-1.5 py-0.5">Colour: Pink | White | Blue</code>.
            </p>
            <div className="mt-3">
              <A name="options" label="Options" rows={3} mono defaultValue={optionsToText(product?.options ?? [])} />
            </div>
          </section>

          <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
            <h2 className="text-lg font-semibold">Photos</h2>
            <p className="mt-1 text-sm text-muted">The first photo is the one customers see in the grid.</p>

            <ul className="mt-4 grid gap-3 sm:grid-cols-3">
              {(product?.images ?? []).map((img, i) => (
                <li key={img.src} className="rounded-xl ring-1 ring-line">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-t-xl bg-surface">
                    <Image src={img.src} alt="" fill sizes="200px" className="object-cover" />
                  </div>
                  <div className="p-2">
                    <p className="truncate text-xs text-muted" title={img.alt}>
                      {i === 0 ? "Main photo" : `Photo ${i + 1}`}
                    </p>
                    <label className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-dark">
                      <input type="checkbox" name="removeImage" value={img.src} className="h-3.5 w-3.5 accent-[var(--color-rose)]" />
                      Remove
                    </label>
                  </div>
                </li>
              ))}
              {(product?.styledOn ?? []).map((img) => (
                <li key={img.src} className="rounded-xl ring-1 ring-line">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-t-xl bg-surface">
                    <Image src={img.src} alt="" fill sizes="200px" className="object-cover" />
                  </div>
                  <p className="p-2 text-xs text-muted">Campaign shot (AI)</p>
                </li>
              ))}
            </ul>

            <p className="mt-4 text-sm text-muted">
              Tick “Remove” on a photo and save to take it off. To add one, use the uploader below after saving.
            </p>
          </section>
        </div>
      </EditorForm>

      {!isNew && (
        <>
          <form action={uploadProductImage} className="mt-5 rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line" encType="multipart/form-data">
            <h2 className="text-lg font-semibold">Add a photo</h2>
            <input type="hidden" name="slug" value={slug} />
            <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <L label="Image file">
                <SmartImageInput name="file" accept="image/jpeg,image/png,image/webp" required maxDim={2200} className="mt-1 block w-full rounded-xl border border-line px-3 py-2 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-rose file:px-3 file:py-1.5 file:text-white" />
              </L>
              <T name="alt" label="Describe it (for screen readers)" placeholder="Pink beaded bracelet on a wrist" />
              <button className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-rose-dark">
                <ImagePlus className="h-4 w-4" aria-hidden="true" /> Upload
              </button>
            </div>
          </form>

          <form action={deleteProduct} className="mt-5 rounded-[var(--radius-card)] border border-rose/20 p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-rose-dark">Remove this piece</h2>
            <p className="mt-1 text-xs text-muted">It disappears from the shop immediately. You can bring it back from the “removed” list on the main editor page.</p>
            <input type="hidden" name="slug" value={slug} />
            <label className="mt-3 flex items-center gap-2 text-xs">
              <input type="checkbox" required className="h-4 w-4 accent-[var(--color-rose)]" /> I’m sure
            </label>
            <button className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-rose px-4 text-xs font-semibold text-rose hover:bg-rose hover:text-white">
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove from the shop
            </button>
          </form>

          <form action={restoreProduct} className="mt-3">
            <input type="hidden" name="slug" value={slug} />
            <button className="text-xs font-semibold text-muted underline underline-offset-4 hover:text-ink">
              Reset this piece to the last published version
            </button>
          </form>
        </>
      )}
    </Container>
  );
}
