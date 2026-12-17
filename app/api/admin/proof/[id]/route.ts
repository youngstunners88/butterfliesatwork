import { isSignedIn } from "@/lib/auth";
import { getOrder, readProof } from "@/lib/orders";
import { safeFilename } from "@/lib/files";

/** Proof-of-payment images are private: only a signed-in owner can fetch one. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isSignedIn())) return new Response("Sign in first", { status: 401 });
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) return new Response("Not found", { status: 404 });
  const file = await readProof(order);
  if (!file) return new Response("No proof uploaded", { status: 404 });

  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "content-type": "application/octet-stream",
      "content-security-policy": "sandbox; default-src 'none'",
      "content-disposition": `attachment; filename="${safeFilename(order.payment.proof?.filename ?? "proof")}"`,
      "x-content-type-options": "nosniff",
      "cross-origin-resource-policy": "same-origin",
      "cache-control": "private, no-store, max-age=0",
      "cdn-cache-control": "no-store",
    },
  });
}
