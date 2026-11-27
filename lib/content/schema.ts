import { z } from "zod";

const imagePath = z.string().regex(/^\/images\/.+\.(jpe?g|png|webp|avif)$/i, "must be a path like /images/products/name.jpg");
const alt = z.string().min(8, "alt text must describe the image (8+ characters)");

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "24-hour time like 09:00");
const dayHours = z
  .object({ closed: z.boolean().default(false), open: time, close: time })
  .refine((d) => d.closed || d.open < d.close, "closing time must be after opening time");

export const settingsSchema = z
  .object({
  businessName: z.string(),
  tagline: z.string(),
  /** Digits only. Empty until the owner supplies the number; whatsappLink is used meanwhile. */
  whatsapp: z
    .string()
    .regex(/^(\d{10,15})?$/, "digits only, international format e.g. 27821234567")
    .nullish()
    .transform((v) => v ?? ""),
  /** The owner's own wa.me/message/... link (from their QR). Preferred over the digits when set. */
  whatsappLink: z
    .union([z.literal(""), z.url().regex(/^https:\/\/(wa\.me|api\.whatsapp\.com)\//, "must be a wa.me link")])
    .nullish()
    .transform((v) => v ?? ""),
  whatsappIsPlaceholder: z.boolean().default(false),
  email: z.email(),
  /** Street address. Leave empty until the owner confirms it is a business (not home) address. */
  address: z.string().nullish().transform((v) => v ?? ""),
  openingHours: z.object({ weekdays: dayHours, saturday: dayHours, sunday: dayHours }),
  instagram: z.string().nullish().transform((v) => v ?? ""),
  facebook: z.string().nullish().transform((v) => v ?? ""),
  tiktok: z.string().nullish().transform((v) => v ?? ""),
  nailArea: z.string(),
  nailAreaDetail: z.string(),
  courierRule: z.string(),
  courierDetail: z.string(),
  responsePromise: z.string(),
  bookingHours: z.string(),
  timeWindows: z
    .array(z.object({ label: z.string().min(2), start: time, end: time }).refine((w) => w.start < w.end, "slot must end after it starts"))
    .min(1),
  })
  .refine((s) => s.whatsapp || s.whatsappLink, { message: "add a WhatsApp number or a WhatsApp link", path: ["whatsapp"] });

export const homeSchema = z.object({
  heroHeadline: z.string(),
  heroSub: z.string(),
  heroImage: imagePath,
  heroImageAlt: alt,
  heroCardTitle: z.string().default("Custom & bedazzled"),
  heroCardText: z.string().default("made one stone at a time."),
  featuredProducts: z.array(z.string()).default([]),
  featuredServices: z.array(z.string()).default([]),
  productsHeading: z.string(),
  productsIntro: z.string(),
  howItWorksHeading: z.string(),
  howItWorks: z.array(z.object({ title: z.string(), text: z.string() })).min(1).max(4),
  nailsHeading: z.string(),
  nailsIntro: z.string(),
  closingHeading: z.string(),
  closingText: z.string(),
});

export const productSchema = z.object({
  name: z.string().min(2),
  category: z.enum(["beaded", "custom"]),
  price: z.number({ error: "price must be a number, no R sign" }).nonnegative(),
  priceFrom: z.boolean().default(false),
  summary: z.string().min(5),
  details: z.string().nullish().transform((v) => v ?? ""),
  images: z.array(z.object({ src: imagePath, alt })).min(1, "add at least one photo"),
  options: z.array(z.object({ name: z.string(), values: z.array(z.string()).min(1) })).default([]),
  leadTime: z.string().nullish().transform((v) => v ?? ""),
  available: z.boolean().default(true),
  featured: z.boolean().default(false),
  sort: z.number().default(100),
});

export const nailServiceSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/, "lowercase-with-dashes"),
  name: z.string(),
  price: z.number({ error: "price must be a number, no R sign" }).nonnegative(),
  priceFrom: z.boolean().default(false),
  /** false = price not confirmed by the owner yet: the site shows "Price on request" instead of a number. */
  priceConfirmed: z.boolean().default(true),
  durationMins: z.number().int().positive(),
  summary: z.string(),
  image: imagePath,
  imageAlt: alt,
  featured: z.boolean().default(false),
});
export const nailServicesSchema = z.object({ services: z.array(nailServiceSchema).min(1) });

export const galleryCategories = ["beaded", "custom", "nails", "events"] as const;
export const galleryLabels: Record<(typeof galleryCategories)[number], string> = {
  beaded: "Beaded",
  custom: "Custom",
  nails: "Nails",
  events: "Events & Collabs",
};
export const galleryItemSchema = z.object({
  title: z.string(),
  image: imagePath,
  alt,
  caption: z.string().max(120),
  category: z.enum(galleryCategories),
  date: z.string().nullish().transform((v) => v ?? ""),
  consentOnFile: z.boolean(),
  sort: z.number().default(100),
});

export const testimonialsSchema = z.object({
  items: z.array(z.object({ quote: z.string(), name: z.string(), context: z.string().default("") })).default([]),
});

export const customOrdersSchema = z.object({
  intro: z.string(),
  steps: z.array(z.object({ title: z.string(), text: z.string() })).min(1).max(4),
});

export const aboutSchema = z.object({
  headline: z.string(),
  story: z.array(z.string()).min(1),
  founders: z.string(),
  values: z.array(z.object({ title: z.string(), text: z.string() })).default([]),
});

export type Settings = z.infer<typeof settingsSchema>;
export type Home = z.infer<typeof homeSchema>;
/** width/height are read from the photo file at build time (lib/content/image-size.ts); 0 = unknown. */
export type SizedImage = { src: string; alt: string; width: number; height: number };
export type Product = Omit<z.infer<typeof productSchema>, "images"> & { slug: string; images: SizedImage[] };
export type NailService = z.infer<typeof nailServiceSchema>;
export type GalleryItem = z.infer<typeof galleryItemSchema> & { id: string; width: number; height: number };
export type GalleryCategory = (typeof galleryCategories)[number];
