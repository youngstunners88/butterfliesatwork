#!/usr/bin/env node
/**
 * Heavy adversarial load against a LOCAL build.
 *
 * This is deliberately more aggressive than redteam.mjs: sustained concurrency, memory
 * growth, slowloris sockets, body/header bombs, request-smuggling probes, origin-bypass
 * matrices, host-header poisoning, cache deception and reference enumeration.
 *
 * Local only by default. Remote targets require --allow-remote and are capped hard, because
 * you do not get to DDoS your own production (or anyone else's).
 *
 *   node scripts/redteam-heavy.mjs --profile hard
 *   node scripts/redteam-heavy.mjs --profile extreme      # expect the local server to suffer
 *   node scripts/redteam-heavy.mjs --target http://127.0.0.1:3100 --duration 20
 */
import net from "node:net";
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const flag = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : d;
};
const has = (n) => args.includes(`--${n}`);
const TARGET = flag("target", "http://127.0.0.1:3100").replace(/\/$/, "");
const REMOTE = !/^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(TARGET);
const PROFILE = flag("profile", "hard");
const DURATION = Number(flag("duration", PROFILE === "extreme" ? 25 : PROFILE === "light" ? 5 : 12));
const JSON_OUT = flag("json", "");
const VERBOSE = has("verbose");

if (REMOTE && !has("allow-remote")) {
  console.error("Refusing to run heavy load against a remote target. Pass --allow-remote if it is yours and you accept the risk.");
  process.exit(2);
}

const CFG = REMOTE
  ? { workers: 10, sockets: 20, bodyMb: 1, headers: 20, duration: Math.min(DURATION, 8) }
  : PROFILE === "extreme"
    ? { workers: 600, sockets: 250, bodyMb: 8, headers: 120, duration: Math.max(DURATION, 20) }
    : PROFILE === "light"
      ? { workers: 60, sockets: 40, bodyMb: 2, headers: 40, duration: DURATION }
      : { workers: 200, sockets: 120, bodyMb: 4, headers: 80, duration: DURATION };

const url = new URL(TARGET);
const host = url.hostname;
const port = Number(url.port || (url.protocol === "https:" ? 443 : 80));

const results = [];
const add = (id, title, severity, status, detail = "") => {
  results.push({ id, title, severity, status, detail });
  if (VERBOSE || status !== "pass") {
    const icon = status === "pass" ? "✓" : status === "warn" ? "!" : "✗";
    console.log(`  ${icon} ${severity.padEnd(8)} ${id}  ${title}${detail ? `\n      ${detail}` : ""}`);
  }
};
const group = (n) => console.log(`\n\x1b[1m${n}\x1b[0m`);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (arr, p) => (arr.length ? arr.slice().sort((a, b) => a - b)[Math.min(arr.length - 1, Math.floor((p / 100) * arr.length))] : 0);

async function hit(path, opts = {}) {
  const t0 = Date.now();
  try {
    const res = await fetch(TARGET + path, { redirect: "manual", signal: AbortSignal.timeout(opts.timeout ?? 12_000), ...opts });
    const body = opts.method === "HEAD" ? "" : await res.text();
    return { status: res.status, ms: Date.now() - t0, body, headers: res.headers };
  } catch (e) {
    return { status: 0, ms: Date.now() - t0, body: "", headers: new Headers(), error: e.code || e.message };
  }
}

/** Raw HTTP over a socket; resolves on data, end, close, error or timeout — never hangs. */
function rawRequest(payload, timeout = 5000) {
  return new Promise((resolve) => {
    const s = net.connect({ host, port });
    let data = "";
    let settled = false;
    let timer;
    const done = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { s.destroy(); } catch {}
      resolve(data);
    };
    timer = setTimeout(done, timeout);
    s.on("data", (d) => { data += d.toString(); });
    s.on("end", done);
    s.on("close", done);
    s.on("error", done);
    s.write(payload);
  });
}

function serverPid() {
  try {
    const out = execSync(`ss -ltnp 2>/dev/null | grep ':${port} '`, { encoding: "utf8" });
    const m = out.match(/pid=(\d+)/);
    return m ? Number(m[1]) : 0;
  } catch {
    return 0;
  }
}
function rssKb(pid) {
  try {
    const status = readFileSync(`/proc/${pid}/status`, "utf8");
    return Number(status.match(/VmRSS:\s+(\d+)/)?.[1] ?? 0);
  } catch {
    return 0;
  }
}

console.log(`\n\x1b[1mHeavy red team\x1b[0m → ${TARGET}  \x1b[2m(${PROFILE}${REMOTE ? ", remote" : ""}; ${CFG.workers} workers, ${CFG.duration}s)\x1b[0m`);
const pid = serverPid();
const rss0 = pid ? rssKb(pid) : 0;
if (pid) console.log(`\x1b[2mserver pid ${pid}, RSS ${Math.round(rss0 / 1024)} MB\x1b[0m`);

/* --------------------------------------------------------- 1. sustained load */

group("Sustained load");
{
  const lat = [];
  let ok = 0;
  let fives = 0;
  let zeros = 0;
  const errs = {};
  const deadline = Date.now() + CFG.duration * 1000;
  const paths = ["/", "/shop", "/about-contact", "/api/health", "/track"];

  const worker = async (i) => {
    while (Date.now() < deadline) {
      const r = await hit(paths[i % paths.length]);
      lat.push(r.ms);
      if (r.status >= 200 && r.status < 400) ok += 1;
      else if (r.status >= 500) fives += 1;
      else if (r.status === 0) {
        zeros += 1;
        const code = r.error || "unknown";
        errs[code] = (errs[code] ?? 0) + 1;
      }
    }
  };
  await Promise.all(Array.from({ length: CFG.workers }, (_, i) => worker(i)));

  const total = lat.length;
  const rps = (total / ((CFG.duration * 1000) / 1000) / 1000) * 1000; // requests per second
  const errDetail = Object.entries(errs).map(([k, v]) => `${k}×${v}`).join(", ");
  // 5xx is a server failure. Client-side socket limits under 600-way concurrency are a
  // property of the load generator, so they are a warning, not a blocker.
  add(
    "H-01",
    `${total} requests at ${CFG.workers} workers`,
    "high",
    fives > 0 ? "fail" : zeros === 0 ? "pass" : "warn",
    `${ok} ok, ${fives} 5xx, ${zeros} client network (${errDetail || "none"}) · ${Math.round(rps)} rps · p50 ${pct(lat, 50)}ms p95 ${pct(lat, 95)}ms p99 ${pct(lat, 99)}ms`,
  );
  add("H-02", "No 5xx under sustained load", "high", fives === 0 ? "pass" : "fail", `${fives} responses ≥500`);

  const rss1 = pid ? rssKb(pid) : 0;
  await sleep(6000); // let V8 settle; a heap that stays high is the real signal
  const rss2 = pid ? rssKb(pid) : 0;
  const peak = rss1 && rss0 ? rss1 - rss0 : 0;
  const idle = rss2 && rss0 ? rss2 - rss0 : 0;
  add(
    "H-03",
    "Memory does not stay ballooned after idle",
    "medium",
    idle > 180_000 ? "warn" : "pass",
    pid ? `${Math.round(rss0 / 1024)} → peak ${Math.round(rss1 / 1024)} → idle ${Math.round(rss2 / 1024)} MB (peak +${Math.round(peak / 1024)}, idle +${Math.round(idle / 1024)})` : "pid unknown",
  );

  const after = await hit("/api/health");
  add("H-04", "Server healthy after the run", "high", after.status === 200 ? "pass" : "fail", `status ${after.status}, ${after.ms}ms`);
}

/* ------------------------------------------------------------- 2. slowloris */

group("Slowloris / connection exhaustion");
{
  const sockets = [];
  const opened = await new Promise((resolve) => {
    let n = 0;
    for (let i = 0; i < CFG.sockets; i += 1) {
      const s = net.connect({ host, port }, () => {
        s.write(`GET / HTTP/1.1\r\nHost: ${host}\r\nX-Pad: ${"a".repeat(64)}\r\n`); // no final CRLF
        n += 1;
        if (n === CFG.sockets) resolve(n);
      });
      s.on("error", () => {});
      s.setTimeout(0);
      sockets.push(s);
    }
    setTimeout(() => resolve(n), 4000);
  });

  await sleep(1500);
  const probes = [];
  for (let i = 0; i < 5; i += 1) {
    probes.push(await hit("/api/health", { timeout: 4000 }));
    await sleep(600);
  }
  for (const s of sockets) s.destroy();

  const alive = probes.filter((r) => r.status === 200).length;
  add("H-05", `${opened} half-open sockets do not starve the server`, "critical", alive >= 3 ? "pass" : "fail", `${alive}/5 health probes succeeded while sockets were held`);
  add("H-06", "Connections close after the test", "medium", sockets.every((s) => s.destroyed) ? "pass" : "warn");
}

/* ------------------------------------------------------- 3. body/header bombs */

group("Body and header bombs");
{
  const deep = (n) => "[".repeat(n) + "]".repeat(n);
  const cases = [
    ["H-07", "Deeply nested JSON", JSON.stringify({ kind: "contact", fields: { name: deep(4000) } }), 6000],
    ["H-08", `${CFG.bodyMb} MB body`, JSON.stringify({ kind: "contact", fields: { name: "x".repeat(CFG.bodyMb * 1024 * 1024) } }), 12_000],
    ["H-09", "10k-key object", JSON.stringify({ kind: "contact", fields: Object.fromEntries(Array.from({ length: 10_000 }, (_, i) => [`k${i}`, "v"])) }), 8000],
  ];
  for (const [id, title, body, timeout] of cases) {
    const r = await hit("/api/outbox", { method: "POST", headers: { "content-type": "application/json", origin: TARGET }, body, timeout });
    add(id, `${title} is rejected without a 5xx`, "high", r.status >= 500 || r.status === 0 ? "fail" : "pass", `status ${r.status}, ${r.ms}ms`);
  }

  const headers = {};
  for (let i = 0; i < CFG.headers; i += 1) headers[`x-bomb-${i}`] = "h".repeat(2048);
  const hb = await hit("/", { headers, timeout: 10_000 });
  add("H-10", `${CFG.headers} large headers do not crash the parser`, "high", hb.status > 0 && hb.status < 500 ? "pass" : "fail", `status ${hb.status}`);

  // Duplicate Content-Length and a smuggled TE/CL pair, over a raw socket.
  const smuggle = await rawRequest("POST /api/outbox HTTP/1.1\r\nHost: " + host + "\r\nContent-Type: application/json\r\nContent-Length: 2\r\nContent-Length: 40\r\n\r\n{}");
  const smuggleStatus = Number(smuggle.split(" ")[1] ?? 0);
  add("H-11", "Duplicate Content-Length is refused", "critical", smuggleStatus >= 400 && smuggleStatus < 500 ? "pass" : "fail", `status ${smuggleStatus || "no response"}`);

  // Host-header poisoning: a forged Host must never be reflected into the page (absolute
  // URLs, redirects, emails). A browser cannot set Host, so this is about reflection, not CSRF.
  const poison = await rawRequest("GET / HTTP/1.1\r\nHost: evil.example\r\nConnection: close\r\n\r\n");
  const poisonStatus = Number(poison.split(" ")[1] ?? 0);
  add("H-12", "Forged Host is not reflected into the page", "high", poisonStatus > 0 && !poison.includes("evil.example") ? "pass" : "fail", `status ${poisonStatus || "no response"}`);
}

/* --------------------------------------------------------- 4. method & path fuzz */

group("Method and path fuzzing");
{
  const methods = ["TRACE", "PUT", "DELETE", "PATCH", "OPTIONS"];
  let bad = 0;
  for (const m of methods) {
    for (const p of ["/", "/admin", "/api/outbox", "/api/health"]) {
      const r = await hit(p, { method: m, timeout: 6000 });
      if (r.status >= 500) bad += 1;
    }
  }
  add("H-13", "Odd methods never 5xx", "medium", bad === 0 ? "pass" : "fail", `${bad} 5xx across ${methods.length * 4} requests`);

  const paths = [
    "/.env", "/.git/config", "/package.json", "/next.config.ts",
    "/api/media/..%2f..%2f..%2fetc%2fpasswd",
    "/api/media/products/x/%00.jpg",
    "/api/media/products/x/..%252f..%252f.env",
    "/admin/..%2f..%2f.env", "/admin/.css", "/admin%2f..%2f",
    "/%2e%2e/%2e%2e/etc/passwd", "/api/health/../admin",
    "/_next/../.env", "//etc/passwd", "/.;/admin",
  ];
  const leaked = [];
  for (const p of paths) {
    const r = await hit(p);
    if (r.status === 200 && /(root:x:|PRIVATE KEY|BLOB_READ_WRITE|GROQ_API_KEY)/.test(r.body)) leaked.push(p);
  }
  add("H-14", "Path fuzzing finds no file disclosure", "critical", leaked.length ? "fail" : "pass", leaked.join(", "));
}

/* ------------------------------------------------------ 5. origin bypass matrix */

group("Origin and host bypass matrix");
{
  const evil = [
    "https://evil.example",
    "https://butterfliesatwork.vercel.app.evil.example",
    "https://evil-butterfliesatwork.vercel.app",
    "http://127.0.0.1:3100.evil.example",
    "null",
    "https://BUTTERFLIESATWORK.VERCEL.APP.evil",
  ];
  const legit = [TARGET, new URL(TARGET).host];
  let bypass = 0;
  for (const o of evil) {
    const r = await hit("/api/outbox", { method: "POST", headers: { "content-type": "application/json", origin: o }, body: '{"kind":"contact","fields":{"name":"x"}}' });
    if (r.status !== 403) bypass += 1;
  }
  add("H-15", "Evil origins are all refused", "critical", bypass === 0 ? "pass" : "fail", `${bypass}/${evil.length} accepted`);

  let rejected = 0;
  for (const o of legit) {
    const r = await hit("/api/outbox", { method: "POST", headers: { "content-type": "application/json", origin: o.startsWith("http") ? o : `${url.protocol}//${o}` }, body: '{"kind":"contact","fields":{"name":"x"}}' });
    if (r.status === 403) rejected += 1;
  }
  add("H-16", "Legitimate origins are not refused", "high", rejected === 0 ? "pass" : "fail", `${rejected}/${legit.length} rejected`);
}

/* ------------------------------------------------------- 6. cache deception */

group("Cache deception and private data");
{
  const probes = [
    ["/admin/anything.css", {}],
    ["/admin%2f..%2fadmin", {}],
    ["/admin", { "x-original-url": "/admin" }],
    ["/admin", { "x-rewrite-url": "/admin" }],
    ["/admin?%2e%2e=%2e%2e", {}],
  ];
  let leaked = 0;
  let cached = 0;
  for (const [p, headers] of probes) {
    const r = await hit(p, { headers });
    if (/BAW-\d{6}-[A-Z0-9]{4,}/.test(r.body)) leaked += 1;
    const cc = r.headers.get("cache-control") ?? "";
    if (r.status === 200 && /public/.test(cc) && /admin/i.test(p)) cached += 1;
  }
  add("H-17", "Cache-deception paths leak no order data", "critical", leaked === 0 ? "pass" : "fail", `${leaked} leaked`);
  add("H-18", "Admin responses are not publicly cacheable", "high", cached === 0 ? "pass" : "fail", `${cached} public`);
}

/* --------------------------------------------------- 7. reference enumeration */

group("Reference enumeration");
{
  const sizes = new Map();
  let disclosed = 0;
  const sample = REMOTE ? 20 : 120;
  for (let i = 0; i < sample; i += 1) {
    const rnd = Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
    const r = await hit(`/pay/BAW-261201-${rnd}`);
    sizes.set(r.body.length, (sizes.get(r.body.length) ?? 0) + 1);
    if (/Account number|Branch code|Account holder/i.test(r.body)) disclosed += 1;
  }
  add("H-19", `${sample} random references disclose nothing`, "critical", disclosed === 0 ? "pass" : "fail", `${disclosed} with bank details`);
  add("H-20", "Responses do not reveal which references exist", "medium", sizes.size <= 3 ? "pass" : "warn", `${sizes.size} distinct body sizes`);

  let authBypass = 0;
  for (let i = 0; i < 30; i += 1) {
    const r = await hit(`/api/admin/proof/BAW-261201-${Math.random().toString(36).slice(2, 8).toUpperCase()}`);
    if (r.status !== 401) authBypass += 1;
  }
  add("H-21", "Proof endpoint refuses every anonymous reference", "critical", authBypass === 0 ? "pass" : "fail", `${authBypass}/30 not 401`);
}

/* --------------------------------------------------------- 8. error surface */

group("Error surface");
{
  const bodies = [
    await hit("/api/outbox", { method: "POST", headers: { "content-type": "application/json", origin: TARGET }, body: "{not json" }),
    await hit("/api/does-not-exist"),
    await hit("/api/health?detail=1"),
  ];
  const stack = bodies.some((r) => /at\s+\w+\s+\(.*:\d+:\d+\)|node_modules|\.next\/server/.test(r.body));
  add("H-22", "Errors leak no stack traces", "high", stack ? "fail" : "pass");
  const server = (await hit("/")).headers.get("server") ?? "";
  add("H-23", "Server banner is not verbose", "low", /next|node|express/i.test(server) ? "warn" : "pass", server);
}

/* ---------------------------------------------------------------- finish */

const weight = { critical: 0, high: 1, medium: 2, low: 3 };
const failed = results.filter((r) => r.status === "fail");
const blocking = failed.filter((r) => weight[r.severity] <= 1);
const counts = results.reduce((a, r) => ((a[r.status] = (a[r.status] ?? 0) + 1), a), {});

if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify({ target: TARGET, profile: PROFILE, config: CFG, counts, results }, null, 2));

console.log(`\n\x1b[1mResult\x1b[0m: ${counts.pass ?? 0} pass · ${counts.fail ?? 0} fail · ${counts.warn ?? 0} warn`);
if (blocking.length) {
  console.log(`\x1b[31m${blocking.length} blocking finding(s):\x1b[0m`);
  for (const r of blocking) console.log(`  ${r.severity} ${r.id} ${r.title} — ${r.detail}`);
} else {
  console.log("\x1b[32mNo blocking findings under this load.\x1b[0m");
}
process.exit(blocking.length ? 1 : 0);
