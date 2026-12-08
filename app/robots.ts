import type { MetadataRoute } from "next";
import { noIndex, siteUrl } from "@/lib/utils";

export default async function robots(): Promise<MetadataRoute.Robots> {
  if (noIndex) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/office", "/api/", "/keystatic", "/thank-you", "/order", "/cart", "/checkout", "/pay/", "/track"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
