import { getMedia } from "@/lib/content/overrides";

/**
 * Uploaded product photos, served from blob storage.
 * Only referenced paths are public; the key is namespaced under media/products/<slug>/.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key } = await params;
  const path = key.join("/");
  if (!/^products\/[a-z0-9-]+\/[A-Za-z0-9._-]+\.(jpe?g|png|webp|avif)$/i.test(path)) {
    return new Response("Not found", { status: 404 });
  }
  const file = await getMedia(path);
  if (!file) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "content-type": file.contentType,
      "content-disposition": "inline",
      "x-content-type-options": "nosniff",
      "cross-origin-resource-policy": "same-origin",
      "cache-control": "public, max-age=31536000, immutable",
      "cdn-cache-control": "public, max-age=31536000, immutable",
    },
  });
}
