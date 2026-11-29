import { NextResponse } from "next/server";
import { onNetlify, onVercel, store } from "@/lib/orders/store";
import { readAllOverrides } from "@/lib/content/overrides";
import { getProducts } from "@/lib/content";

/** Diagnostic endpoint: which storage driver is live, and can it read? */
export const dynamic = "force-dynamic";

export async function GET() {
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
  let roundTrip = false;
  try {
    const s = await store();
    const probe = `diag/probe-${Date.now()}.json`;
    await s.set(probe, JSON.stringify({ ok: true }));
    roundTrip = (await s.get(probe)) !== null;
    await s.del(probe);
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

  return NextResponse.json({
    ok: errors.length === 0 && roundTrip,
    driver: onVercel ? "vercel-blob" : onNetlify ? "netlify-blobs" : "filesystem",
    storageRoundTrip: roundTrip,
    totalMs: Date.now() - t0,
    marks,
    overrides,
    products,
    errors,
    node: process.version,
    region: process.env.VERCEL_REGION ?? process.env.AWS_REGION ?? "unknown",
  });
}
