#!/usr/bin/env node
/**
 * pnpm email:status
 * -----------------------------------------------------------------------------
 * Prints the Resend domain status and the DNS records that still need attention.
 * Values are never echoed; only names/statuses are shown.
 *
 *   pnpm email:status           show the current state
 *   pnpm email:status --records show the DNS values to copy
 *   pnpm email:status --verify  ask Resend to re-check the DNS records
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const envPath = path.join(ROOT, ".env.local");

function readKey() {
  try {
    const text = fs.readFileSync(envPath, "utf8");
    const line = text.split(/\r?\n/).find((l) => /^RESEND_API_KEY\s*=/.test(l));
    if (!line) return "";
    return line.replace(/^RESEND_API_KEY\s*=\s*/, "").replace(/^["']|["']$/g, "").trim();
  } catch {
    return "";
  }
}

const key = readKey();
if (!key) {
  console.error("RESEND_API_KEY is missing from .env.local. Run `pnpm secrets` first.");
  process.exit(1);
}

const verify = process.argv.includes("--verify");
const records = process.argv.includes("--records");
const headers = { Authorization: `Bearer ${key}`, "User-Agent": "ButterfliesAtWork/1.0" };

async function api(pathname, options = {}) {
  const res = await fetch(`https://api.resend.com${pathname}`, { ...options, headers: { ...headers, ...(options.headers ?? {}) } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${res.status} ${body.message ?? res.statusText}`);
  return body;
}

try {
  let { data: domains = [] } = await api("/domains");
  if (!domains.length) {
    console.log("\nNo domains in Resend yet.");
    console.log("Add butterfliesatwork.co.za at https://resend.com/domains, then run this again.\n");
    process.exit(0);
  }

  if (verify) {
    for (const domain of domains) {
      try {
        await api(`/domains/${domain.id}/verify`, { method: "POST" });
        console.log(`Asked Resend to re-check ${domain.name}.`);
      } catch (e) {
        console.log(`Could not verify ${domain.name}: ${e.message}`);
      }
    }
    ({ data: domains = [] } = await api("/domains"));
  }

  console.log("\nResend domains\n");
  for (const summary of domains) {
    const domain = summary.records ? summary : await api(`/domains/${summary.id}`);
    console.log(`  ${domain.name}  [${domain.status}]`);
    for (const record of domain.records ?? []) {
      const where = record.name ? `${record.name}.${domain.name}` : domain.name;
      console.log(`    ${record.type.padEnd(5)} ${where.padEnd(52)} ${record.status ?? ""}`);
      if (records) {
        console.log(`          priority: ${record.priority ?? "-"}`);
        console.log(`          value:    ${record.value}`);
      }
    }
  }
  console.log("\nWhen the domain says verified, set FROM_EMAIL to:");
  console.log('  Butterflies @ Work <orders@butterfliesatwork.co.za>\n');
} catch (e) {
  console.error("Resend API error:", e.message);
  process.exit(1);
}
