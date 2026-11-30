"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isSignedIn } from "@/lib/auth";
import { getProduct, getSettings } from "@/lib/content";
import { productSchema, settingsSchema } from "@/lib/content/schema";
import { deleteOverride, putMedia, writeOverride } from "@/lib/content/overrides";
import { sniffFile } from "@/lib/files";
import { sendEmail } from "@/lib/forms/email";

async function requireAdmin() {
  if (!(await isSignedIn())) redirect("/admin");
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

const bool = (v: FormDataEntryValue | null) => v === "on" || v === "true";
const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");
const num = (v: FormDataEntryValue | null, fallback = 0) => {
  const n = Number(str(v));
  return Number.isFinite(n) ? n : fallback;
};

/** Options come from the form as "Name: a | b | c" lines. */
function parseOptions(raw: string) {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, values] = line.split(":");
      return {
        name: (name ?? "").trim(),
        values: (values ?? "")
          .split("|")
          .map((v) => v.trim())
          .filter(Boolean),
      };
    })
    .filter((o) => o.name && o.values.length > 0);
}

export type SaveState = { ok: boolean; message: string } | null;

/* ------------------------------------------------------------------ products */

export async function saveProduct(_prev: SaveState, fd: FormData): Promise<SaveState> {
  await requireAdmin();
  const existing = str(fd.get("_slug")) ? await getProduct(str(fd.get("_slug"))) : null;

  const name = str(fd.get("name"));
  const rawSlug = str(fd.get("_slug")) || str(fd.get("newSlug")) || name;
  const slug = slugify(rawSlug);
  if (!slug) return { ok: false, message: "Give the piece a name so we can build a link for it." };

  // keep whatever photos are already attached, minus any ticked for removal
  const remove = fd.getAll("removeImage").map(String);
  const kept = (existing?.images ?? [])
    .filter((i) => !remove.includes(i.src))
    .map((i) => ({ src: i.src, alt: i.alt }));
  const extra = fd
    .getAll("imageSrc")
    .map(String)
    .filter(Boolean)
    .map((src, idx) => ({ src, alt: str(fd.getAll("imageAlt")[idx] ?? "") || `${name} from Butterflies @ Work` }));
  const images = [...kept, ...extra].filter((i, idx, arr) => arr.findIndex((x) => x.src === i.src) === idx);

  if (images.length === 0) return { ok: false, message: "A piece needs at least one photo. Upload one below." };

  const candidate = {
    name,
    category: str(fd.get("category")) === "custom" ? "custom" : "beaded",
    collection: str(fd.get("collection")) || "charms",
    sku: str(fd.get("sku")),
    price: num(fd.get("price")),
    priceConfirmed: bool(fd.get("priceConfirmed")),
    priceFrom: bool(fd.get("priceFrom")),
    summary: str(fd.get("summary")),
    details: str(fd.get("details")),
    images,
    styledOn: existing?.styledOn?.map(({ src, alt, scene, aiGenerated }) => ({ src, alt, scene, aiGenerated })) ?? [],
    options: parseOptions(str(fd.get("options"))),
    leadTime: str(fd.get("leadTime")),
    stock: str(fd.get("stock")) === "" ? null : num(fd.get("stock")),
    badge: str(fd.get("badge")),
    available: bool(fd.get("available")),
    featured: bool(fd.get("featured")),
    sort: num(fd.get("sort"), 100),
  };

  const parsed = productSchema.safeParse(candidate);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · ") };
  }

  await writeOverride(`product/${slug}`, { ...parsed.data, deleted: false });
  redirect(`/admin/content/product/${slug}?saved=1`);
}

export async function deleteProduct(fd: FormData) {
  await requireAdmin();
  const slug = slugify(str(fd.get("slug")));
  if (!slug) return;
  await writeOverride(`product/${slug}`, { deleted: true });
  revalidatePath("/admin/content");
  redirect("/admin/content?deleted=1");
}

export async function restoreProduct(fd: FormData) {
  await requireAdmin();
  const slug = slugify(str(fd.get("slug")));
  if (!slug) return;
  await deleteOverride(`product/${slug}`);
  redirect(`/admin/content/product/${slug}`);
}

/* -------------------------------------------------------------------- media */

export async function uploadProductImage(fd: FormData): Promise<void> {
  await requireAdmin();
  const slug = slugify(str(fd.get("slug"))) || "unassigned";
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return;
  if (file.size > 8 * 1024 * 1024) return;

  // Trust the bytes, not the browser: only a real JPG/PNG/WebP/AVIF is stored, and the
  // extension comes from the sniffed type so an uploaded .html can never be served back.
  const bytes = new Uint8Array(await file.arrayBuffer());
  const safe = sniffFile(bytes);
  if (!safe || !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(safe.contentType)) return;

  const key = `products/${slug}/${Date.now()}.${safe.ext}`;
  const src = `/api/media/${key}`;

  await putMedia(key, bytes, safe.contentType);

  const product = await getProduct(slug);
  const images = [...(product?.images.map((i) => ({ src: i.src, alt: i.alt })) ?? []), { src, alt: str(fd.get("alt")) || `${product?.name ?? slug} from Butterflies @ Work` }];
  const candidate = { ...(product ?? {}), images };
  const parsed = productSchema.safeParse(candidate);
  if (parsed.success) await writeOverride(`product/${slug}`, { ...parsed.data, deleted: false });
  else await writeOverride(`product/${slug}-pending`, { src, alt: str(fd.get("alt")) });

  revalidatePath(`/admin/content/product/${slug}`);
  redirect(`/admin/content/product/${slug}?uploaded=1`);
}

/* ----------------------------------------------------------------- settings */

export async function saveSettings(_prev: SaveState, fd: FormData): Promise<SaveState> {
  await requireAdmin();
  const current = await getSettings();
  const h = (k: string) => ({
    closed: bool(fd.get(`${k}Closed`)),
    open: str(fd.get(`${k}Open`)) || current.openingHours[k as "weekdays"].open,
    close: str(fd.get(`${k}Close`)) || current.openingHours[k as "weekdays"].close,
  });

  const windows = fd
    .getAll("windowLabel")
    .map((label, i) => ({
      label: String(label).trim(),
      start: str(fd.getAll("windowStart")[i] ?? ""),
      end: str(fd.getAll("windowEnd")[i] ?? ""),
    }))
    .filter((w) => w.label && w.start && w.end);

  const candidate = {
    ...current,
    businessName: str(fd.get("businessName")) || current.businessName,
    tagline: str(fd.get("tagline")) || current.tagline,
    whatsapp: str(fd.get("whatsapp")).replace(/\D/g, ""),
    whatsappLink: str(fd.get("whatsappLink")),
    email: str(fd.get("email")) || current.email,
    address: str(fd.get("address")),
    openingHours: { weekdays: h("weekdays"), saturday: h("saturday"), sunday: h("sunday") },
    instagram: str(fd.get("instagram")),
    facebook: str(fd.get("facebook")),
    tiktok: str(fd.get("tiktok")),
    nailArea: str(fd.get("nailArea")) || current.nailArea,
    nailAreaDetail: str(fd.get("nailAreaDetail")) || current.nailAreaDetail,
    courierRule: str(fd.get("courierRule")) || current.courierRule,
    courierDetail: str(fd.get("courierDetail")) || current.courierDetail,
    responsePromise: str(fd.get("responsePromise")) || current.responsePromise,
    bookingHours: str(fd.get("bookingHours")) || current.bookingHours,
    timeWindows: windows.length ? windows : current.timeWindows,
  };

  const parsed = settingsSchema.safeParse(candidate);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · ") };
  }
  await writeOverride("settings", parsed.data);
  revalidatePath("/", "layout");
  redirect("/admin/content/settings?saved=1");
}

/* --------------------------------------------------------------------- home */

export async function saveHome(_prev: SaveState, fd: FormData): Promise<SaveState> {
  await requireAdmin();
  const { getHome } = await import("@/lib/content");
  const current = await getHome();

  const steps = fd
    .getAll("stepTitle")
    .map((title, i) => ({ title: String(title).trim(), text: str(fd.getAll("stepText")[i] ?? "") }))
    .filter((s) => s.title && s.text);

  const candidate = {
    ...current,
    heroHeadline: str(fd.get("heroHeadline")) || current.heroHeadline,
    heroSub: str(fd.get("heroSub")) || current.heroSub,
    heroCardTitle: str(fd.get("heroCardTitle")) || current.heroCardTitle,
    heroCardText: str(fd.get("heroCardText")) || current.heroCardText,
    productsHeading: str(fd.get("productsHeading")) || current.productsHeading,
    productsIntro: str(fd.get("productsIntro")) || current.productsIntro,
    howItWorksHeading: str(fd.get("howItWorksHeading")) || current.howItWorksHeading,
    howItWorks: steps.length ? steps : current.howItWorks,
    nailsHeading: str(fd.get("nailsHeading")) || current.nailsHeading,
    nailsIntro: str(fd.get("nailsIntro")) || current.nailsIntro,
    closingHeading: str(fd.get("closingHeading")) || current.closingHeading,
    closingText: str(fd.get("closingText")) || current.closingText,
    featuredProducts: fd.getAll("featuredProducts").map(String).filter(Boolean),
  };

  const { homeSchema } = await import("@/lib/content/schema");
  const parsed = homeSchema.safeParse(candidate);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · ") };
  }
  await writeOverride("home", parsed.data);
  revalidatePath("/", "layout");
  redirect("/admin/content/home?saved=1");
}

/* ------------------------------------------------------------------ gallery */

export async function saveGalleryConsent(fd: FormData) {
  await requireAdmin();
  const id = str(fd.get("id"));
  if (!/^[a-z0-9-]{1,80}$/.test(id)) return;
  const { getGallery } = await import("@/lib/content");
  const item = (await getGallery()).find((g) => g.id === id);
  const consent = bool(fd.get("consent"));
  const base = item ? { ...item } : {};
  delete (base as Record<string, unknown>).width;
  delete (base as Record<string, unknown>).height;
  delete (base as Record<string, unknown>).id;
  await writeOverride(`gallery/${id}`, { ...base, consentOnFile: consent });
  redirect("/admin/content/gallery?saved=1");
}

/* ------------------------------------------------------------------ support */

/** Tell the owner when an order arrives, from the editor's preview button. */
export async function sendTestEmail(): Promise<void> {
  await requireAdmin();
  const s = await getSettings();
  await sendEmail({
    to: process.env.OWNER_EMAIL || s.email,
    subject: "Test email from your dashboard",
    html: "<p>This is a test. If you can read this, order notifications will reach you.</p>",
  });
}
