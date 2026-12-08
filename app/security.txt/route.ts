import { siteUrl } from "@/lib/utils";

/**
 * security.txt, generated from the configured site URL so it never points at a stale host.
 * Rewritten from /.well-known/security.txt in next.config.ts (the public folder would
 * otherwise shadow this route).
 */
// Read the URL at request time: a static build would bake in localhost (or a preview host)
// and a security.txt that points at the wrong origin is worse than none.
export const dynamic = "force-dynamic";

export function GET() {
  const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  const body = [
    "Contact: mailto:info@butterfliesatwork.co.za",
    "Contact: https://wa.me/message/FKVDVCCVMXW6C1",
    `Expires: ${expires}`,
    `Canonical: ${siteUrl}/.well-known/security.txt`,
    "Preferred-Languages: en",
    `Policy: ${siteUrl}/security`,
  ].join("\n");

  return new Response(`${body}\n`, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=86400",
    },
  });
}
