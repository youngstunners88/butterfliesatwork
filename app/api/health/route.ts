import { NextResponse } from "next/server";

/** Diagnoses Netlify Blobs read paths. Not linked from anywhere; safe to delete. */
export const dynamic = "force-dynamic";

const timed = async <T,>(label: string, fn: () => Promise<T>, ms = 6000) => {
  const t0 = Date.now();
  try {
    const value = await Promise.race([fn(), new Promise((_, r) => setTimeout(() => r(new Error("timeout")), ms))]);
    return { label, ms: Date.now() - t0, ok: true, value: typeof value === "string" ? value.slice(0, 60) : typeof value };
  } catch (e) {
    return { label, ms: Date.now() - t0, ok: false, error: (e as Error).message };
  }
};

export async function GET() {
  const { getStore } = await import("@netlify/blobs");
  const out: unknown[] = [];

  const mk = await timed("getStore", async () => {
    const s = getStore({ name: "baw-orders" });
    return s ? "ok" : "null";
  });
  out.push(mk);

  if (mk.ok) {
    const store = getStore({ name: "baw-orders" });
    out.push(await timed("write", () => store.set("diag/probe.txt", "hello")));
    out.push(await timed("get(type:text)", () => store.get("diag/probe.txt", { type: "text" })));
    out.push(await timed("get(no opts)", () => store.get("diag/probe.txt")));
    out.push(await timed("get(missing,type:text)", () => store.get("diag/missing.txt", { type: "text" })));
    out.push(await timed("list", async () => {
      const page = await store.list({ prefix: "diag/" });
      return page.blobs.map((b) => b.key).join(",");
    }));
  }

  return NextResponse.json({ node: process.version, hasContext: !!process.env.NETLIFY_BLOBS_CONTEXT, results: out });
}
