import type { MetadataRoute } from "next";
import { getProducts } from "@/lib/content";
import { siteUrl } from "@/lib/utils";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = [
    "",
    "/shop",
    "/custom-orders",
    "/nails",
    "/nails/book",
    "/our-work",
    "/about-contact",
    "/privacy",
    "/terms",
    "/security",
  ];
  const now = new Date();
  return [
    ...pages.map((p) => ({
      url: `${siteUrl}${p}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: p === "" || p === "/shop" ? 1 : 0.7,
    })),
    ...(await getProducts("beaded"))
      .filter((p) => p.available)
      .map((p) => ({
        url: `${siteUrl}/shop/${p.slug}`,
        lastModified: now,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
  ];
}
