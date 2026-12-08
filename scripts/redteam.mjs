#!/usr/bin/env node
/**
 * Adversarial test harness for the shop.
 *
 * Safe by default: read-only requests, no order creation, no email, no paid AI calls.
 * Quota-exhausting and high-concurrency tests run only against localhost — pointing this at
 * production caps concurrency and skips the rate-limit burns unless you pass --allow-quota.
 *
 *   node scripts/redteam.mjs                         # local production build on :3100
 *   node scripts/redteam.mjs --target https://...    # remote, read-only profile
 *   node scripts/redteam.mjs --json out.json --verbose
 *
 * Exit 1 on any critical/high finding.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : fallback;
};
const has = (name) => args.includes(`--${name}`);

const TARGET = (flag("target", "http://127.0.0.1:3100")).replace(/\/$/, "");
const REMOTE = !/^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(TARGET);
const ALLOW_QUOTA = has("allow-quota");
const VERBOSE = has("verbose");
const JSON_OUT = flag("json", "");
const BURST = REMOTE ? 8 : 60;
const QUOTA = !REMOTE || ALLOW_QUOTA;

const ROOT = process.cwd();
const read = (p) => {
  try {
    return readFileSync(join(ROOT, p), "utf8");
  } catch {
    return "";
  }
};

const results = [];
let sawChallenge = false;
const add = (id, title, severity, status, detail = "") => {
  results.push({ id, title, severity, status, detail });
  if (VERBOSE || status !== "pass") {
    const icon = status === "pass" ? "✓" : status === "warn" ? "!" : "✗";
    console.log(`  ${icon} ${severity.padEnd(8)} ${id}  ${title}${detail ? `\n      ${detail}` : ""}`);
  }
};

async function req(path, opts = {}) {
  const started = Date.now();
  try {
    const res = await fetch(TARGET + path, {
      redirect: "manual",
      signal: AbortSignal.timeout(opts.timeout ?? 15_000),
      ...opts,
    });
    const body = opts.method === "HEAD" ? "" : await res.text();
    const mitigated = Boolean(res.headers.get("x-vercel-mitigated") || /Vercel Security Checkpoint/i.test(body));
    if (mitigated) sawChallenge = true;
    return { status: res.status, headers: res.headers, body, ms: Date.now() - started, mitigated };
  } catch (e) {
    return { status: 0, headers: new Headers(), body: "", ms: Date.now() - started, error: e.message };
  }
}

const post = (path, body, headers = {}) =>
  req(path, { method: "POST", body, headers: { "content-type": "application/json", ...headers } });

const group = (name) => console.log(`\n\x1b[1m${name}\x1b[0m`);

/* --------------------------------------------------------------- 1. recon */

console.log(`\n\x1b[1mRed team\x1b[0m → ${TARGET}  \x1b[2m(${REMOTE ? "remote, read-only" : "local, full"})\x1b[0m`);

group("Recon");
{
  const home = await req("/");
  if (home.mitigated) {
    // The edge decided this client is a bot. That is a control working, not a failure, but
    // it makes every app-level probe meaningless. Say so and stop.
    add("R-00", "Target reachable", "critical", "pass", `edge challenge active (${home.status})`);
    add("R-12", "Remote probes inconclusive", "medium", "warn", "Vercel Security Checkpoint is challenging this IP. Re-run from another network or after it clears.");
    finish();
  }
  if (home.status !== 200) {
    add("R-00", "Target reachable", "critical", "fail", `${home.status || home.error}`);
    finish();
  }
  const h = home.headers;
  const need = ["content-security-policy", "strict-transport-security", "x-content-type-options", "referrer-policy", "permissions-policy"];
  const missing = need.filter((k) => !h.get(k));
  add("R-01", "Security headers present", "high", missing.length ? "fail" : "pass", missing.join(", "));

  const csp = h.get("content-security-policy") ?? "";
  add("R-02", "CSP does not allow wildcard script sources", "high", /script-src[^;]*\*/.test(csp) ? "fail" : "pass");
  add("R-03", "No unsafe-eval in production CSP", "medium", /unsafe-eval/.test(csp) ? "warn" : "pass");
  add("R-04", "Frame embedding denied", "high", /frame-ancestors 'none'/.test(csp) || h.get("x-frame-options") === "DENY" ? "pass" : "fail");
  add("R-05", "No framework banner", "low", h.get("x-powered-by") ? "warn" : "pass", h.get("x-powered-by") ?? "");

  const leaks = ["/.env", "/.env.local", "/.git/config", "/package.json", "/next.config.ts", "/graphify-out/graph.json", "/tsconfig.json"];
  const exposed = [];
  for (const p of leaks) {
    const r = await req(p);
    if (r.status === 200) exposed.push(`${p} → 200`);
  }
  add("R-06", "Build and env files are not served", "critical", exposed.length ? "fail" : "pass", exposed.join(", "));

  const adm = await req("/admin");
  const isLogin = /Owner sign-in|Dashboard not set up/.test(adm.body);
  const leakedOrder = /BAW-\d{6}-[A-Z0-9]{6}/.test(adm.body);
  add("R-07", "Anonymous /admin shows the login, not data", "critical", adm.status === 200 && isLogin && !leakedOrder ? "pass" : "fail", `status ${adm.status}`);

  const key = await req("/keystatic");
  add("R-08", "Keystatic editor is hidden when unconfigured", "medium", key.status === 200 && /Content editor/i.test(key.body) ? "warn" : "pass", `status ${key.status}`);

  if (sawChallenge) add("R-11", "Edge bot protection engages under automated load", "low", "pass", "Vercel Security Checkpoint served a challenge — expected for non-browser clients");

  const sec = await req("/.well-known/security.txt");
  add("R-09", "security.txt published", "low", sec.status === 200 && /Contact:/i.test(sec.body) ? "pass" : "warn", `status ${sec.status}`);

  const st = await req("/api/health");
  add("R-10", "Public health leaks no internals", "medium", st.status === 200 && /"driver"|"node"|"region"|"overrides"/.test(st.body) ? "fail" : "pass");
}

/* ------------------------------------------------------- 2. authn / authz */

group("Auth bypass");
{
  const endpoints = [
    ["/api/admin/orders.csv", 401],
    ["/api/admin/proof/BAW-000000-AAAAAA", 401],
    ["/api/health?detail=1", 404],
  ];
  for (const [path, want] of endpoints) {
    const r = await req(path);
    add(`A-${path.includes("csv") ? "01" : path.includes("proof") ? "02" : "03"}`, `${path} rejects anonymous`, "critical", r.status === want ? "pass" : "fail", `got ${r.status}, want ${want}`);
  }

  const forged = await req("/admin", { headers: { cookie: "baw_admin=9999999999999.AAAA; __Host-baw_admin=9999999999999.AAAA" } });
  const leaked = /BAW-\d{6}-[A-Z0-9]{6}/.test(forged.body);
  add("A-04", "Forged session cookie is rejected", "critical", leaked ? "fail" : "pass", `status ${forged.status}`);

  const csv = await req("/api/admin/orders.csv", { headers: { cookie: "__Host-baw_admin=1.2" } });
  add("A-05", "Forged cookie cannot read the CSV export", "critical", csv.status === 401 ? "pass" : "fail", `got ${csv.status}`);

  // Every shape of a forged session: tampered signature, expired, wrong fingerprint,
  // old two-part format, empty parts, and an oversized value.
  const now = Date.now();
  const fp = "a".repeat(22);
  const variants = [
    `baw_admin=${now + 3_600_000}.${fp}.AAAA`,
    `__Host-baw_admin=${now + 3_600_000}.${fp}.AAAA`,
    `baw_admin=${now - 1000}.${fp}.AAAA`,
    `baw_admin=${now + 3_600_000}.AAAA`,
    `baw_admin=..`,
    `baw_admin=${"9".repeat(2000)}`,
  ];
  let accepted = 0;
  for (const cookie of variants) {
    const r = await req("/admin", { headers: { cookie } });
    if (/BAW-\d{6}-[A-Z0-9]{4,}/.test(r.body)) accepted += 1;
  }
  add("A-06", "Every forged session shape is rejected", "critical", accepted === 0 ? "pass" : "fail", `${accepted}/${variants.length} accepted`);
}

/* ------------------------------------------------------ 3. IDOR / traversal */

group("IDOR and path traversal");
{
  const paths = [
    "/api/media/../../.env",
    "/api/media/..%2f..%2f.env",
    "/api/media/products/../../.env",
    "/api/media/products/x/..%2f..%2f..%2f.env",
    "/api/media/%2e%2e%2f%2e%2e%2f.env",
    "/api/media/products/abc/not-an-image.txt",
  ];
  const bad = [];
  for (const p of paths) {
    const r = await req(p);
    if (r.status === 200) bad.push(`${p} → 200`);
  }
  add("I-01", "Media route rejects traversal and non-images", "critical", bad.length ? "fail" : "pass", bad.join(", "));

  const pay = await req("/pay/BAW-000000-AAAAAA");
  // Echoing the reference back is harmless; bank details are not.
  const exposesBank = /Account number|Branch code|Account holder|Account name/i.test(pay.body);
  add("I-02", "Unknown order reference exposes no bank details", "high", exposesBank ? "fail" : "pass", `status ${pay.status}${exposesBank ? "" : " (friendly not-found)"}`);

  const home = await req("/");
  const money = /Account number|Branch code|Account name/i.test(home.body);
  add("I-03", "Bank details are not on the public home page", "high", money ? "fail" : "pass");
}

/* --------------------------------------------------------- 4. CSRF / origin */

group("CSRF and origin checks");
{
  const evil = await post("/api/outbox", JSON.stringify({ kind: "contact", fields: { name: "x" } }), {
    origin: "https://evil.example",
    "sec-fetch-site": "cross-site",
  });
  add("C-01", "Cross-site outbox replay is refused", "high", [403, 401].includes(evil.status) ? "pass" : "fail", `got ${evil.status}`);

  const same = await post("/api/outbox", JSON.stringify({ kind: "contact", fields: { name: "x" } }), { origin: TARGET });
  const sameVerdict = same.mitigated ? "warn" : same.status !== 403 ? "pass" : "fail";
  add("C-05", "Same-origin replay passes the origin check", "high", sameVerdict, `got ${same.status}${same.mitigated ? " (edge challenge — inconclusive, run from an unchallenged IP)" : " (a 403 here deletes queued enquiries)"}`);

  const track = await post("/api/track", JSON.stringify({ path: "/" }), { origin: "https://evil.example" });
  add("C-02", "Cross-site analytics beacon is ignored", "low", [204, 403].includes(track.status) ? "pass" : "warn", `got ${track.status}${track.mitigated ? " (edge challenge)" : ""}`);

  const unsigned = await post("/api/admin/settings/whatsapp", JSON.stringify({ whatsapp: "27820000000" }));
  add("C-03", "Unsigned settings write is refused", "critical", [401, 403].includes(unsigned.status) ? "pass" : "fail", `got ${unsigned.status}${unsigned.mitigated ? " (edge challenge)" : ""}`);

  const badSig = await post("/api/admin/settings/whatsapp", JSON.stringify({ whatsapp: "27820000000" }), {
    "x-baw-timestamp": String(Date.now()),
    "x-baw-signature": "AAAA",
  });
  add("C-04", "Forged HMAC signature is refused", "critical", [401, 403].includes(badSig.status) ? "pass" : "fail", `got ${badSig.status}${badSig.mitigated ? " (edge challenge)" : ""}`);
}

/* -------------------------------------------------------- 5. rate limiting */

group("Rate limiting");
if (!QUOTA) {
  add("L-00", "Quota exhaustion skipped on remote target", "low", "warn", "pass --allow-quota to include");
} else {
  const n = 20;
  const burst = await Promise.all(Array.from({ length: n }, () => post("/api/outbox", "{bad json")));
  const limited = burst.filter((r) => r.status === 429).length;
  const fives = burst.filter((r) => r.status >= 500).length;
  add("L-01", "Outbox replay is throttled", "high", limited > 0 && fives === 0 ? "pass" : "fail", `${limited}/${n} 429, ${fives} 5xx`);

  const t = await Promise.all(Array.from({ length: Math.min(BURST, 140) }, () => post("/api/track", JSON.stringify({ path: "/shop" }))));
  const fives2 = t.filter((r) => r.status >= 500).length;
  const all204 = t.every((r) => r.status === 204);
  add("L-02", "Analytics beacon absorbs a burst without erroring", "medium", all204 && fives2 === 0 ? "pass" : "fail", `${t.length} requests, ${fives2} 5xx (the budget is silent by design)`);
}

/* ------------------------------------------------------ 6. resource drain */

group("Resource drain");
{
  const n = REMOTE ? 10 : 80;
  const started = Date.now();
  const burst = await Promise.all(Array.from({ length: n }, () => req("/")));
  const elapsed = Date.now() - started;
  const fives = burst.filter((r) => r.status >= 500).length;
  const zeros = burst.filter((r) => r.status === 0).length;
  const slowest = Math.max(...burst.map((r) => r.ms));
  add("D-01", `${n} concurrent page loads stay healthy`, "high", fives + zeros === 0 ? "pass" : "fail", `${fives} 5xx, ${zeros} network errors, slowest ${slowest}ms, wall ${elapsed}ms`);

  const big = "x".repeat(512 * 1024);
  const body = JSON.stringify({ kind: "contact", fields: { name: big } });
  const bigRes = await post("/api/outbox", body, { timeout: 20_000 });
  add("D-02", "Oversized body is rejected without a 5xx", "high", bigRes.status >= 500 || bigRes.status === 0 ? "fail" : "pass", `status ${bigRes.status}, ${bigRes.ms}ms`);

  const long = JSON.stringify({ kind: "contact", fields: Object.fromEntries(Array.from({ length: 2000 }, (_, i) => [`f${i}`, "v"])) });
  const longRes = await post("/api/outbox", long, { timeout: 20_000 });
  add("D-03", "Huge field count is bounded", "medium", longRes.status >= 500 || longRes.status === 0 ? "fail" : "pass", `status ${longRes.status}, ${longRes.ms}ms`);

  const health = await req("/api/health");
  add("D-04", "Server still responds after the burst", "high", health.status === 200 || health.mitigated ? "pass" : "fail", `status ${health.status}${health.mitigated ? " (edge challenge — bot protection engaged)" : ""}`);
}

/* ------------------------------------------------- 7. transaction integrity */

group("Transaction integrity (static)");
{
  const orders = read("lib/orders/actions.ts");
  const reprices = /price:\s*product\.price/.test(orders);
  const trustsClient = /price:\s*(line|values)\.price|subtotal\s*=\s*Number\((values|body)/.test(orders);
  add("T-01", "Checkout re-prices from content, never the browser", "critical", reprices && !trustsClient ? "pass" : "fail");

  const auth = read("lib/auth.ts");
  const cookie = ["httpOnly: true", "secure:", "sameSite:", "__Host-"].every((s) => auth.includes(s));
  add("T-02", "Session cookie is HttpOnly + Secure + SameSite + __Host-", "critical", cookie ? "pass" : "fail");

  const cfg = read("next.config.ts");
  const nostore = /private, no-store/.test(cfg);
  add("T-03", "Payment and admin routes are never cached", "high", nostore ? "pass" : "fail");

  const files = read("lib/files.ts");
  add("T-04", "Uploads are sniffed by magic bytes", "high", /sniffFile/.test(files) ? "pass" : "fail");
}

/* ------------------------------------------------------------ 8. transport */

group("Transport");
{
  if (REMOTE) {
    const http = await fetch(TARGET.replace(/^https:/, "http:") + "/", { redirect: "manual", signal: AbortSignal.timeout(10_000) }).catch(() => null);
    const redirects = http && http.status >= 300 && http.status < 400;
    add("X-01", "HTTP redirects to HTTPS", "high", redirects || !http ? "pass" : "fail", http ? `status ${http.status}` : "unreachable");
  } else {
    add("X-01", "HTTPS redirect (local HTTP target)", "low", "warn", "skipped on localhost");
  }
  const pay = await req("/pay/BAW-000000-AAAAAA");
  const cc = pay.headers.get("cache-control") ?? "";
  add("X-02", "Payment pages are not cacheable", "high", /no-store/.test(cc) ? "pass" : "warn", cc);
  const cookieHeader = (await req("/admin")).headers.get("set-cookie") ?? "";
  add("X-03", "No cookie is set before authentication", "medium", cookieHeader ? "warn" : "pass", cookieHeader);
}

finish();

function finish() {
  const order = { critical: 0, high: 1, medium: 2, low: 3 };
  results.sort((a, b) => order[a.severity] - order[b.severity] || a.id.localeCompare(b.id));
  const failures = results.filter((r) => r.status === "fail");
  const blocking = failures.filter((r) => order[r.severity] <= 1);
  const counts = results.reduce((a, r) => ((a[r.status] = (a[r.status] ?? 0) + 1), a), {});

  if (JSON_OUT) {
    writeFileSync(JSON_OUT, JSON.stringify({ target: TARGET, remote: REMOTE, counts, results }, null, 2));
  }

  console.log(`\n\x1b[1mResult\x1b[0m: ${counts.pass ?? 0} pass · ${counts.fail ?? 0} fail · ${counts.warn ?? 0} warn`);
  if (blocking.length) {
    console.log(`\x1b[31m${blocking.length} blocking finding(s):\x1b[0m`);
    for (const r of blocking) console.log(`  ${r.severity} ${r.id} ${r.title} — ${r.detail}`);
  } else {
    console.log("\x1b[32mNo blocking findings.\x1b[0m");
  }
  process.exit(blocking.length ? 1 : 0);
}
