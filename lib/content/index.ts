/**
 * The ONLY module that reads content. Swap this file for a Sanity/Payload client later;
 * every page/component keeps working because they only import these functions.
 * Validation runs at build time: a bad edit fails `pnpm build` with a readable message.
 */
import "server-only";
import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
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
} from "./schema";
import { imageSize } from "./image-size";

const sized = (src: string) => imageSize(src) ?? { width: 0, height: 0 };

const ROOT = path.join(process.cwd(), "content");

function parse<T extends z.ZodType>(schema: T, file: string): z.infer<T> {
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

function listJson(dir: string) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full).filter((f) => f.endsWith(".json")).sort();
}

export const getSettings = cache(() => parse(settingsSchema, "settings.json"));
export const getHome = cache(() => parse(homeSchema, "home.json"));
export const getAbout = cache(() => parse(aboutSchema, "about.json"));
export const getCustomOrders = cache(() => parse(customOrdersSchema, "custom-orders.json"));
export const getTestimonials = cache(() => parse(testimonialsSchema, "testimonials.json").items);
export const getNailServices = cache(() => parse(nailServicesSchema, "nail-services.json").services);

export const getProducts = cache((category?: Product["category"]): Product[] =>
  listJson("products")
    .map((f) => {
      const p = parse(productSchema, `products/${f}`);
      return {
        ...p,
        slug: f.replace(/\.json$/, ""),
        images: p.images.map((img) => ({ ...img, ...sized(img.src) })),
        styledOn: p.styledOn.filter((img) => fs.existsSync(path.join(process.cwd(), "public", img.src))).map((img) => ({ ...img, ...sized(img.src) })),
      };
    })
    .filter((p) => !category || p.category === category)
    .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name)),
);

export const getProduct = cache((slug: string) => getProducts().find((p) => p.slug === slug));

/** Images without written consent are never returned (brief: permissions rule). */
export const getGallery = cache((): GalleryItem[] =>
  listJson("gallery")
    .map((f) => {
      const g = parse(galleryItemSchema, `gallery/${f}`);
      return { ...g, id: f.replace(/\.json$/, ""), ...sized(g.image) };
    })
    .filter((g) => g.consentOnFile)
    .sort((a, b) => a.sort - b.sort || b.date.localeCompare(a.date)),
);

export const getNailService = cache((slug: string) => getNailServices().find((s) => s.slug === slug));
