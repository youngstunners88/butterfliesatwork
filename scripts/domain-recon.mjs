#!/usr/bin/env node
/**
 * External surface audit for a domain: DNS, email auth, TLS, redirects, headers,
 * subdomain inventory and exposed control panels.
 *
 * Read-only. No brute force, no broad port scan. It tests the handful of ports a hosting
 * control panel actually uses, and only GET/HEAD.
 *
 *   node scripts/domain-recon.mjs butterfliesatwork.co.za
 *   node scripts/domain-recon.mjs example.com --json out.json
 */
import dns from "node:dns/promises";
import tls from "node:tls";
import https from "node:https";
import net from "node:net";

const domain = (process.argv[2] ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "").toLowerCase();
if (!domain || !domain.includes(".")) {
  console.error("Usage: node scripts/domain-recon.mjs <domain> [--json out.json]");
  process.exit(2);
}
const jsonAt = process.argv.indexOf("--json");
const JSON_OUT = jsonAt > 0 ? process.argv[jsonAt + 1] : "";
const { writeFileSync } = await import("node:fs");

const results = [];
const add = (id, title, severity, status, detail = "") => {
  results.push({ id, title, severity, status, detail });
  const icon = status === "pass" ? "✓" : status === "warn" ? "!" : "✗";
  console.log(`  ${icon} ${severity.padEnd(8)} ${id}  ${title}${detail ? `\n      ${detail}` : ""}`);
};
const group = (n) => console.log(`\n\x1b[1m${n}\x1b[0m`);

const txt = async (name) => {
  try {
    return (await dns.resolveTxt(name)).map((parts) => parts.join(""));
  } catch {
    return [];
  }
};
const a = async (name) => {
  try {
    return await dns.resolve4(name);
  } catch {
    return [];
  }
};
const cname = async (name) => {
  try {
    return await dns.resolveCname(name);
  } catch {
    return [];
  }
};

async function http(url, opts = {}) {
  try {
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(9000), ...opts });
    return { status: res.status, headers: res.headers, body: await res.text(), url };
  } catch (e) {
    return { status: 0, headers: new Headers(), body: "", url, error: e.code || e.message };
  }
}

function tlsVersion(host, version) {
  return new Promise((resolve) => {
    try {
      const socket = tls.connect(
        { host, port: 443, servername: host, minVersion: version, maxVersion: version, rejectUnauthorized: false, timeout: 7000 },
        () => {
          socket.end();
          resolve(true);
        },
      );
      socket.on("error", () => resolve(false));
      socket.on("timeout", () => {
        socket.destroy();
        resolve(false);
      });
    } catch {
      // Node/OpenSSL may refuse an old protocol at the client; treat as "not offered".
      resolve(false);
    }
  });
}

/** GET with certificate verification off — control panels often use their own cert. */
function getInsecure(url, timeout = 8000) {
  return new Promise((resolve) => {
    try {
      const req = https.get(url, { rejectUnauthorized: false, timeout }, (res) => {
        let body = "";
        res.on("data", (c) => { body += c; });
        res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }));
      });
      req.on("error", (e) => resolve({ status: 0, headers: {}, body: "", error: e.code }));
      req.on("timeout", () => { req.destroy(); resolve({ status: 0, headers: {}, body: "" }); });
    } catch {
      resolve({ status: 0, headers: {}, body: "" });
    }
  });
}

function portOpen(host, port, timeout = 5000) {
  return new Promise((resolve) => {
    const s = net.connect({ host, port });
    const done = (ok) => { s.destroy(); resolve(ok); };
    s.setTimeout(timeout, () => done(false));
    s.on("connect", () => done(true));
    s.on("error", () => done(false));
  });
}

console.log(`\n\x1b[1mDomain audit\x1b[0m → ${domain}\n`);

/* ------------------------------------------------------------------ DNS */

group("DNS");
const apex = await a(domain);
const ns = await dns.resolveNs(domain).catch(() => []);
add("DNS-01", "Apex resolves", "high", apex.length ? "pass" : "fail", apex.join(", ") || "NXDOMAIN");
add("DNS-02", "Nameservers", "low", ns.length ? "pass" : "warn", ns.join(", "));
const mx = await dns.resolveMx(domain).catch(() => []);
add("DNS-03", "Mail exchangers", "low", mx.length ? "pass" : "warn", mx.map((m) => `${m.priority} ${m.exchange}`).join(", "));

/* ------------------------------------------------------------ email auth */

group("Email authentication");
const spf = (await txt(domain)).find((t) => /^v=spf1/i.test(t));
add("MAIL-01", "SPF published", "high", spf ? "pass" : "fail", spf ?? "missing");
if (spf) {
  const strict = /-all\s*$/.test(spf);
  add("MAIL-02", "SPF hard-fails unauthorised senders", "medium", strict ? "pass" : "warn", strict ? "-all" : "~all (soft fail)");
}
const dmarc = (await txt(`_dmarc.${domain}`)).find((t) => /^v=DMARC1/i.test(t));
add("MAIL-03", "DMARC published", "high", dmarc ? "pass" : "fail", dmarc ?? "missing");
if (dmarc) {
  const policy = dmarc.match(/p=([a-z]+)/i)?.[1] ?? "none";
  add("MAIL-04", "DMARC enforces", "high", policy === "reject" || policy === "quarantine" ? "pass" : "warn", `p=${policy}`);
}
const selectors = ["resend", "default", "google", "selector1", "selector2", "mail", "dkim"];
const dkim = [];
for (const s of selectors) {
  const rec = (await txt(`${s}._domainkey.${domain}`)).find((t) => /v=DKIM1|k=|p=/.test(t));
  if (rec) dkim.push(s);
}
add("MAIL-05", "DKIM selector found", "high", dkim.length ? "pass" : "fail", dkim.length ? dkim.join(", ") : "none of: " + selectors.join(", "));
const caa = await dns.resolveCaa(domain).catch(() => []);
add("MAIL-06", "CAA restricts certificate issuance", "medium", caa.length ? "pass" : "warn", caa.map((c) => `${c.critical} ${c.issue ?? c.iodef ?? ""}`).join(", ") || "none");

/* ----------------------------------------------------------- TLS/HTTP */

group("TLS and redirects");
const t10 = await tlsVersion(domain, "TLSv1");
const t11 = await tlsVersion(domain, "TLSv1.1");
const t12 = await tlsVersion(domain, "TLSv1.2");
const t13 = await tlsVersion(domain, "TLSv1.3");
add("TLS-01", "TLS 1.0/1.1 disabled", "high", !t10 && !t11 ? "pass" : "fail", `1.0=${t10 ? "on" : "off"} 1.1=${t11 ? "on" : "off"}`);
add("TLS-02", "TLS 1.2/1.3 enabled", "high", t12 && t13 ? "pass" : "warn", `1.2=${t12 ? "on" : "off"} 1.3=${t13 ? "on" : "off"}`);

const httpApex = await http(`http://${domain}/`);
const httpsApex = await http(`https://${domain}/`);
add("WEB-01", "HTTP redirects to HTTPS", "high", [301, 302, 307, 308].includes(httpApex.status) ? "pass" : "fail", `http ${httpApex.status} → ${httpApex.headers.get("location") ?? "no Location"}`);
add("WEB-02", "HTTPS responds", "high", httpsApex.status > 0 && httpsApex.status < 500 ? "pass" : "fail", `status ${httpsApex.status}`);

const h = httpsApex.headers;
const need = ["strict-transport-security", "content-security-policy", "x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy"];
const missing = need.filter((k) => !h.get(k));
add("WEB-03", "Security headers present", "high", missing.length ? "fail" : "pass", missing.length ? `missing: ${missing.join(", ")}` : "");
add("WEB-04", "Server banner", "low", /apache|nginx|iis/i.test(h.get("server") ?? "") ? "warn" : "pass", h.get("server") ?? "");

/* --------------------------------------------------------- subdomains */

group("Subdomains and control planes");
const names = ["www", "mail", "smtp", "ftp", "cpanel", "whm", "webmail", "dev", "staging", "test", "api", "admin", "portal", "app", "m", "vpn", "autodiscover", "ns1", "ns2", "status"];
const inventory = [];
for (const n of names) {
  const fqdn = `${n}.${domain}`;
  const [ip, cn] = await Promise.all([a(fqdn), cname(fqdn)]);
  if (ip.length || cn.length) inventory.push({ name: fqdn, ip, cname: cn });
}
add("SUB-01", "Subdomain inventory", "low", "pass", inventory.map((i) => i.name.replace(`.${domain}`, "")).join(", ") || "none");

const panels = [];
const autoindex = [];
for (const item of inventory) {
  const res = await getInsecure(`https://${item.name}/`);
  const title = res.body.match(/<title>([^<]*)<\/title>/i)?.[1]?.trim() ?? "";
  if (/cpanel login|whm login|webmail login|plesk|directadmin/i.test(title)) panels.push(`${item.name} (${title})`);
  if (/index of \//i.test(title) && res.status === 200) autoindex.push(item.name);
}
add("SUB-02", "No hosting control panel on a public subdomain", "critical", panels.length ? "fail" : "pass", panels.join(", ") || "none");
add("SUB-03", "No directory autoindex exposed", "medium", autoindex.length ? "fail" : "pass", autoindex.join(", ") || "none");

const panelPorts = [2083, 2087, 2096];
const open = [];
for (const p of panelPorts) {
  if (await portOpen(domain, p)) open.push(String(p));
}
add("SUB-04", "Control-panel ports are not publicly reachable", "critical", open.length ? "fail" : "pass", open.join(", ") || "none of 2083/2087/2096");

/* ------------------------------------------------------------ verdict */

const weight = { critical: 0, high: 1, medium: 2, low: 3 };
const failed = results.filter((r) => r.status === "fail");
const blocking = failed.filter((r) => weight[r.severity] <= 1);
const counts = results.reduce((a2, r) => ((a2[r.status] = (a2[r.status] ?? 0) + 1), a2), {});
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify({ domain, counts, results, inventory }, null, 2));
console.log(`\n\x1b[1mResult\x1b[0m: ${counts.pass ?? 0} pass · ${counts.fail ?? 0} fail · ${counts.warn ?? 0} warn`);
if (blocking.length) {
  console.log(`\x1b[31m${blocking.length} blocking finding(s):\x1b[0m`);
  for (const r of blocking) console.log(`  ${r.severity} ${r.id} ${r.title} — ${r.detail}`);
} else {
  console.log("\x1b[32mNo blocking findings.\x1b[0m");
}
process.exit(blocking.length ? 1 : 0);
