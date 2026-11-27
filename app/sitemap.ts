import type { MetadataRoute } from "next";
import { getProducts } from "@/lib/content";
import { siteUrl } from "@/lib/utils";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/beaded-crafts", "/custom-orders", "/nails", "/nails/book", "/our-work", "/about-contact", "/privacy"];
  return [
    ...pages.map((p) => ({ url: `${siteUrl}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...getProducts("beaded").map((p) => ({ url: `${siteUrl}/beaded-crafts/${p.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
