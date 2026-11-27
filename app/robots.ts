import type { MetadataRoute } from "next";
import { noIndex, siteUrl } from "@/lib/utils";

export default function robots(): MetadataRoute.Robots {
  if (noIndex) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/keystatic", "/api/", "/thank-you", "/order"] }],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
