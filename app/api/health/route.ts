import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { isSignedIn } from "@/lib/auth";
import { onNetlify, onVercel, store } from "@/lib/orders/store";
import { readAllOverrides } from "@/lib/content/overrides";
import { getProducts } from "@/lib/content";

/** Diagnostic endpoint: uptime checks get a tiny answer; details need a token or the owner. */
export const dynamic = "force-dynamic";

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

export async function GET(request: Request) {
  const url = new URL(request.url);
  const wantsDetail = url.searchParams.get("detail") === "1";
  if (!wantsDetail) {
    return NextResponse.json(
      { ok: true, service: "butterflies-at-work" },
      { headers: { "cache-control": "no-store, max-age=0" } },
    );
  }

  // Detail is owner-only: a health token (for external monitoring) or a signed-in session.
  const token = process.env.HEALTH_TOKEN ?? "";
  const auth = request.headers.get("authorization") ?? "";
  const tokenOk = token.length >= 16 && safeEqual(auth, `Bearer ${token}`);
  if (!tokenOk && !(await isSignedIn())) {
    return NextResponse.json({ ok: false }, { status: 404, headers: { "cache-control": "no-store" } });
  }

  const t0 = Date.now();
  const marks: Record<string, number> = {};
  const errors: string[] = [];

  let overrides = 0;
  try {
    const ov = await readAllOverrides();
    overrides = Object.keys(ov).length;
  } catch (e) {
    errors.push(`overrides: ${(e as Error).message}`);
  }
  marks.overrides = Date.now() - t0;

  const t1 = Date.now();
  let storageOk = false;
  try {
    // Read-only probe: listing is enough to prove the driver and credentials work.
    storageOk = Array.isArray(await (await store()).list("orders/"));
  } catch (e) {
    errors.push(`storage: ${(e as Error).message}`);
  }
  marks.storage = Date.now() - t1;

  const t2 = Date.now();
  let products = 0;
  try {
    products = (await getProducts()).length;
  } catch (e) {
    errors.push(`products: ${(e as Error).message}`);
  }
  marks.products = Date.now() - t2;

  return NextResponse.json(
    {
      ok: errors.length === 0 && storageOk,
      driver: onVercel ? "vercel-blob" : onNetlify ? "netlify-blobs" : "filesystem",
      storageOk,
      totalMs: Date.now() - t0,
      marks,
      overrides,
      products,
      errors,
      node: process.version,
      region: process.env.VERCEL_REGION ?? process.env.AWS_REGION ?? "unknown",
    },
    { headers: { "cache-control": "no-store, max-age=0" } },
  );
}
