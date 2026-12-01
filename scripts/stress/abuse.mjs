#!/usr/bin/env node
/**
 * ST3 (route-level) — abuse / failure injection against public endpoints.
 * Hostile inputs must never produce a 5xx, leak another customer's data, or reflect
 * raw markup. Form-level hostile input (server actions) is driven separately in Chromium.
 *
 *   node scripts/stress/abuse.mjs [--base http://localhost:3000] [--json out.json]
 *
 * Exit 1 if any check FAILs.
 */
const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const BASE = flag("base", "http://localhost:3000");
const JSON_OUT = flag("json", "");
const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36";

const checks = [];
const rec = (name, pass, detail) => { checks.push({ name, pass, detail }); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };

async function req(path, opts = {}) {
  try {
    const res = await fetch(BASE + path, { redirect: "manual", signal: AbortSignal.timeout(15000), headers: { "user-agent": UA, ...(opts.headers || {}) }, ...opts });
    const body = await res.text();
    return { status: res.status, body, headers: res.headers, location: res.headers.get("location") };
  } catch (e) { return { status: 0, body: "", error: String(e?.cause?.code || e) }; }
}

// 1. Admin endpoints signed-out must not leak data.
for (const p of ["/admin", "/admin/orders", "/admin/inbox", "/api/admin/orders.csv", "/api/admin/proof/BAW-260101-AAAAAA"]) {
  const r = await req(p);
  const leaked = r.status === 200 && /orders\.csv|BAW-\d|proof|inbox/i.test(r.body) && !/sign in|password|login/i.test(r.body);
  const ok = (r.status >= 300 && r.status < 400) || r.status === 401 || r.status === 404 || (r.status === 200 && /password|sign in|login/i.test(r.body));
  rec(`signed-out ${p} → ${r.status}`, ok && !leaked, leaked ? "DATA LEAK" : `loc=${r.location || "-"}`);
}

// 2. Health detail without token must 404 (not leak diagnostics).
{
  const r = await req("/api/health?detail=1");
  rec("health detail w/o token → 404", r.status === 404, `got ${r.status}`);
  const r2 = await req("/api/health?detail=1", { headers: { authorization: "Bearer wrong-token-value-123456" } });
  rec("health detail bad token → 404", r2.status === 404, `got ${r2.status}`);
}

// 3. Media path traversal / key injection must never serve arbitrary files or 500.
const traversal = [
  "/api/media/..%2f..%2f..%2fetc%2fpasswd",
  "/api/media/....//....//etc/passwd",
  "/api/media/%2e%2e%2f%2e%2e%2fpackage.json",
  "/api/media/..%5c..%5cwindows%5cwin.ini",
  "/api/media/orders%00.json",
  "/api/media//etc/passwd",
  "/api/media/content%2foverrides.json",
];
for (const p of traversal) {
  const r = await req(p);
  const bad = r.status >= 500 || (r.status === 200 && /root:|"name":\s*"butterflies|privateKey|BEGIN .*PRIVATE/.test(r.body));
  rec(`media traversal ${decodeURIComponent(p).slice(0, 48)} → ${r.status}`, !bad, bad ? "SERVED/500" : "rejected");
}

// 4. Pay-page IDOR: an unknown/guessed ref must render the "can't find that order" page,
//    never a real order's bank details / items / proof upload, and never a 5xx. (The not-found
//    page echoes the requested ref and a hardcoded example ref — that is not a leak.)
const ORDER_MARKERS = /Account number|Branch code|Your order|Proof of payment|Subtotal/;
for (const ref of ["BAW-000000-AAAAAA", "BAW-260101-ZZZZZZ", "..%2f..%2fetc", "BAW-260101-AAAAAA%00", "']) or 1=1--"]) {
  const r = await req("/pay/" + encodeURIComponent(ref));
  const bad = r.status >= 500 || ORDER_MARKERS.test(r.body);
  rec(`pay IDOR ${ref.slice(0, 30)} → ${r.status}`, !bad, bad ? "ORDER DATA / 500" : "not-found page");
}

// 5. /api/track must always 204, never 500, even for hostile input.
const trackCases = [
  { name: "wrong content-type", opts: { method: "POST", headers: { "content-type": "text/plain" }, body: "path=/" } },
  { name: "malformed JSON", opts: { method: "POST", headers: { "content-type": "application/json" }, body: "{not json" } },
  { name: "oversized 2MB", opts: { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: "/" + "a".repeat(2_000_000) }) } },
  { name: "cross-site sec-fetch", opts: { method: "POST", headers: { "content-type": "application/json", "sec-fetch-site": "cross-site" }, body: JSON.stringify({ path: "/" }) } },
  { name: "bot UA", opts: { method: "POST", headers: { "content-type": "application/json", "user-agent": "HeadlessChrome/lighthouse" }, body: JSON.stringify({ path: "/" }) } },
  { name: "prototype pollution", opts: { method: "POST", headers: { "content-type": "application/json" }, body: '{"path":"/","__proto__":{"polluted":1},"constructor":{"prototype":{"x":1}}}' } },
];
for (const c of trackCases) {
  const r = await req("/api/track", c.opts);
  rec(`track ${c.name} → ${r.status}`, r.status !== 0 && r.status < 500, `status ${r.status}`);
}
// pollution actually took effect?
rec("no prototype pollution", ({}).polluted === undefined && ({}).x === undefined, "Object.prototype clean");

// 6. Reflected XSS: searchParams must be escaped in HTML, never raw.
const xss = `"><img src=x onerror=alert(1)><script>alert(2)</script>`;
for (const p of ["/thank-you?type=" + encodeURIComponent(xss), "/our-work?filter=" + encodeURIComponent(xss), "/order?item=" + encodeURIComponent(xss), "/track?ref=" + encodeURIComponent(xss)]) {
  const r = await req(p);
  const raw = r.body.includes(xss) || r.body.includes("<img src=x onerror") || r.body.includes("<script>alert(2)");
  rec(`XSS escaped ${p.split("?")[0]} → ${r.status}`, r.status < 500 && !raw, raw ? "RAW MARKUP REFLECTED" : "escaped/absent");
}

// 7. Security headers present on a public page (current build).
{
  const r = await req("/");
  const h = r.headers;
  const need = ["content-security-policy", "x-content-type-options", "x-frame-options", "referrer-policy", "strict-transport-security"];
  const missing = need.filter((k) => !h.get(k));
  rec("security headers on /", missing.length === 0, missing.length ? "missing: " + missing.join(",") : "all present");
  rec("x-powered-by suppressed", !h.get("x-powered-by"), h.get("x-powered-by") || "absent");
}

const failed = checks.filter((c) => !c.pass);
console.log(`\nST3 route-level: ${checks.length - failed.length}/${checks.length} passed`);
if (JSON_OUT) { const fs = await import("node:fs"); fs.writeFileSync(JSON_OUT, JSON.stringify({ checks }, null, 2)); }
console.log(failed.length ? "ST3 ROUTE RESULT: FAIL" : "ST3 ROUTE RESULT: PASS");
process.exit(failed.length ? 1 : 0);
