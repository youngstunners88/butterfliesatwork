import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/utils";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/keystatic", "/api/", "/thank-you", "/order"] }],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
