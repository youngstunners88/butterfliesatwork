#!/usr/bin/env node
/**
 * ST1 — concurrency / load stress test.
 * Hammers the public site with parallel visitors and reports status mix, latency
 * percentiles and error rate. Read-only GETs by default; safe against localhost.
 *
 *   node scripts/stress/load.mjs [--base http://localhost:3000] [--concurrency 40]
 *                                [--seconds 30] [--paths /,/shop,...] [--json out.json]
 *
 * No dependencies: plain fetch + worker pool. Exit code 1 if error rate > 1% or p95 > 3000ms.
 */
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const BASE = flag("base", "http://localhost:3000");
const CONCURRENCY = Number(flag("concurrency", 40));
const SECONDS = Number(flag("seconds", 30));
const PATHS = flag(
  "paths",
  "/,/shop,/our-work,/nails,/nails/book,/custom-orders,/about-contact,/track,/cart,/privacy,/order,/api/health"
).split(",");
const JSON_OUT = flag("json", "");

const results = [];
let stopped = false;
const deadline = Date.now() + SECONDS * 1000;

async function worker(id) {
  let i = 0;
  while (!stopped && Date.now() < deadline) {
    const path = PATHS[(id + i++) % PATHS.length];
    const t0 = performance.now();
    try {
      const res = await fetch(BASE + path, {
        redirect: "manual",
        signal: AbortSignal.timeout(15000),
        headers: { "user-agent": "baw-stress/1.0" },
      });
      // Drain the body so sockets are released and timings reflect full responses.
      await res.arrayBuffer();
      results.push({ path, status: res.status, ms: performance.now() - t0 });
    } catch (err) {
      results.push({ path, status: 0, ms: performance.now() - t0, error: String(err?.cause?.code || err?.name || err) });
    }
  }
}

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? 0;

console.log(`ST1 load: ${CONCURRENCY} workers × ${SECONDS}s against ${BASE}`);
console.log(`paths: ${PATHS.join(" ")}`);
await Promise.all(Array.from({ length: CONCURRENCY }, (_, i) => worker(i)));
stopped = true;

const ok = results.filter((r) => r.status >= 200 && r.status < 400);
const errs = results.filter((r) => r.status === 0 || r.status >= 500);
const rateLimited = results.filter((r) => r.status === 429);
const sorted = ok.map((r) => r.ms).sort((a, b) => a - b);
const byPath = {};
for (const r of results) {
  byPath[r.path] ??= { n: 0, err: 0, ms: [] };
  byPath[r.path].n++;
  if (r.status === 0 || r.status >= 500) byPath[r.path].err++;
  if (r.status >= 200 && r.status < 400) byPath[r.path].ms.push(r.ms);
}
const summary = {
  base: BASE,
  concurrency: CONCURRENCY,
  seconds: SECONDS,
  requests: results.length,
  rps: +(results.length / SECONDS).toFixed(1),
  ok: ok.length,
  errors: errs.length,
  rateLimited: rateLimited.length,
  errorRate: +(errs.length / Math.max(1, results.length)).toFixed(4),
  latencyMs: {
    p50: +pct(sorted, 50).toFixed(0),
    p95: +pct(sorted, 95).toFixed(0),
    p99: +pct(sorted, 99).toFixed(0),
    max: +Math.max(0, ...sorted).toFixed(0),
  },
  statusMix: Object.fromEntries(
    Object.entries(results.reduce((m, r) => ((m[r.status] = (m[r.status] || 0) + 1), m), {})).sort()
  ),
  perPath: Object.fromEntries(
    Object.entries(byPath).map(([p, v]) => [
      p,
      { n: v.n, err: v.err, p95: +pct(v.ms.sort((a, b) => a - b), 95).toFixed(0) },
    ])
  ),
  errorSample: errs.slice(0, 5),
};
console.log(JSON.stringify(summary, null, 2));
if (JSON_OUT) {
  const fs = await import("node:fs");
  fs.writeFileSync(JSON_OUT, JSON.stringify({ summary, results }, null, 2));
  console.log(`raw results → ${JSON_OUT}`);
}
const fail = summary.errorRate > 0.01 || summary.latencyMs.p95 > 3000;
console.log(fail ? "ST1 RESULT: FAIL" : "ST1 RESULT: PASS");
process.exit(fail ? 1 : 0);
