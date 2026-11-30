/**
 * The ONLY module that reads content.
 *
 * Two layers, in order:
 *   1. content/*.json on disk - the shipped defaults, validated at build time
 *   2. owner overrides in Netlify Blobs - what they changed in /admin, applied at request time
 *
 * Overrides replace a whole document rather than deep-merging fields, so a bad edit can never
 * half-apply: either the override validates and is used, or it is ignored and the default
 * ships. Swapping in Sanity/Payload later means replacing readAllOverrides, nothing else.
 */
import "server-only";
import fs from "node:fs";
import path from "node:path";
import type { z } from "zod";
import {
  aboutSchema,
  customOrdersSchema,
  galleryItemSchema,
  homeSchema,
  nailServicesSchema,
  productSchema,
  settingsSchema,
  testimonialsSchema,
  type GalleryItem,
  type Product,
  type SizedImage,
} from "./schema";
import { imageSize } from "./image-size";
import { readAllOverrides } from "./overrides";

const ROOT = path.join(process.cwd(), "content");

/** One read of the override blob per request-ish, shared by every getter below. */
const overrides = () => readAllOverrides();

const sized = (src: string): { width: number; height: number } => imageSize(src) ?? { width: 0, height: 0 };

function readFile<T extends z.ZodType>(schema: T, file: string): z.infer<T> {
  const full = path.join(ROOT, file);
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(full, "utf8"));
  } catch (e) {
    throw new Error(`\n\n[content] Could not read content/${file}: ${(e as Error).message}\n`);
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  - ${i.path.join(".") || "(file)"}: ${i.message}`).join("\n");
    throw new Error(`\n\n[content] content/${file} has a problem:\n${issues}\n`);
  }
  return result.data;
}

/** Override first (if it still validates), then the shipped file. */
async function readDoc<T extends z.ZodType>(schema: T, key: string, file: string): Promise<z.infer<T>> {
  const ov = await overrides();
  if (Object.hasOwn(ov, key)) {
    const result = schema.safeParse(ov[key]);
    if (result.success) return result.data;
    console.error(`[content] override "${key}" failed validation; using content/${file}`);
  }
  return readFile(schema, file);
}

function listJson(dir: string) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full).filter((f) => f.endsWith(".json")).sort();
}

export const getSettings = async () => readDoc(settingsSchema, "settings", "settings.json");
export const getHome = async () => readDoc(homeSchema, "home", "home.json");
export const getAbout = async () => readDoc(aboutSchema, "about", "about.json");
export const getCustomOrders = async () => readDoc(customOrdersSchema, "custom-orders", "custom-orders.json");

export const getTestimonials = async () =>
  (await readDoc(testimonialsSchema, "testimonials", "testimonials.json")).items;

export const getNailServices = async () =>
  (await readDoc(nailServicesSchema, "nails", "nail-services.json")).services;

/**
 * Products = the ones on disk, plus any the owner added in /admin, minus any they deleted
 * (a deleted product is stored as `{ deleted: true }`).
 */
export const getProducts = async (category?: Product["category"]): Promise<Product[]> => {
  const ov = await overrides();
  const diskSlugs = listJson("products").map((f) => f.replace(/\.json$/, ""));
  const overrideSlugs = Object.keys(ov)
    .filter((k) => k.startsWith("product/"))
    .map((k) => k.slice("product/".length))
    .filter((slug) => /^[a-z0-9-]{1,80}$/.test(slug) && !diskSlugs.includes(slug));
  const slugs = [...diskSlugs, ...overrideSlugs];

  const products: Product[] = [];
  for (const slug of slugs) {
    const key = `product/${slug}`;
    const raw = ov[key];
    if (raw && typeof raw === "object" && (raw as { deleted?: boolean }).deleted) continue;

    let parsed: Product | null = null;
    if (raw && typeof raw === "object" && !(raw as { deleted?: boolean }).deleted) {
      const result = productSchema.safeParse(raw);
      if (result.success) {
        const p = result.data;
        parsed = {
          ...p,
          slug,
          images: p.images.map((img) => ({ ...img, ...sized(img.src) })),
          styledOn: p.styledOn
            .filter((img) => img.src.startsWith("/api/media/") || fs.existsSync(path.join(process.cwd(), "public", img.src)))
            .map((img) => ({ ...img, ...sized(img.src) })),
        };
      }
    }
    if (!parsed) {
      const file = `products/${slug}.json`;
      if (!fs.existsSync(path.join(ROOT, file))) continue;
      const p = readFile(productSchema, file);
      parsed = {
        ...p,
        slug,
        images: p.images.map((img) => ({ ...img, ...sized(img.src) })),
        styledOn: p.styledOn
          .filter((img) => img.src.startsWith("/api/media/") || fs.existsSync(path.join(process.cwd(), "public", img.src)))
          .map((img) => ({ ...img, ...sized(img.src) })),
      };
    }

    if (category && parsed.category !== category) continue;
    products.push(parsed);
  }

  return products.sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
};

export const getProduct = async (slug: string) => (await getProducts()).find((p) => p.slug === slug);

/** Images without written consent are never returned (brief: permissions rule). */
export const getGallery = async (): Promise<GalleryItem[]> => {
  const ov = await overrides();
  const diskIds = listJson("gallery").map((f) => f.replace(/\.json$/, ""));
  const overrideIds = Object.keys(ov)
    .filter((k) => k.startsWith("gallery/"))
    .map((k) => k.slice("gallery/".length))
    .filter((id) => /^[a-z0-9-]{1,80}$/.test(id) && !diskIds.includes(id));

  const items: GalleryItem[] = [];
  for (const id of [...diskIds, ...overrideIds]) {
    const key = `gallery/${id}`;
    const raw = ov[key];
    if (raw && typeof raw === "object" && (raw as { deleted?: boolean }).deleted) continue;

    let doc = null;
    if (raw && typeof raw === "object") {
      const result = galleryItemSchema.safeParse(raw);
      if (result.success) doc = result.data;
    }
    if (!doc) {
      const file = `gallery/${id}.json`;
      if (!fs.existsSync(path.join(ROOT, file))) continue;
      doc = readFile(galleryItemSchema, file);
    }
    if (!doc.consentOnFile) continue;
    items.push({ ...doc, id, ...sized(doc.image) });
  }

  return items.sort((a, b) => a.sort - b.sort || b.date.localeCompare(a.date));
};

export const getNailService = async (slug: string) => (await getNailServices()).find((s) => s.slug === slug);

export type { SizedImage };
