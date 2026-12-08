#!/usr/bin/env node
/**
 * Store administration: list, backup, restore, delete-customer.
 *
 * Works against the local filesystem store (.data/) and the private Vercel Blob store,
 * using the same key layout as lib/orders/store.ts:
 *
 *   orders/<ID>/order.json, orders/<ID>/proof-*
 *   leads/LD-*.json
 *   content/overrides.json, connectors/settings, media/<key>, analytics/*, rl/*
 *
 *   node scripts/store-admin.mjs list
 *   node scripts/store-admin.mjs backup --out .backups/2026-12-02
 *   node scripts/store-admin.mjs restore --from .backups/2026-12-02 --yes
 *   node scripts/store-admin.mjs delete-customer --email someone@example.com          # dry run
 *   node scripts/store-admin.mjs delete-customer --email someone@example.com --yes
 *
 * Restore and delete are destructive and refuse to run without --yes.
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const cmd = args[0];
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : fallback;
};
const has = (name) => args.includes(`--${name}`);

const DATA = path.resolve(flag("data", path.join(process.cwd(), ".data")));
const onVercel = Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const say = (s) => console.log(s);

/* ------------------------------------------------------------------ drivers */

function fsDriver(root) {
  return {
    name: `filesystem (${root})`,
    async list(prefix = "") {
      const out = [];
      const walk = (dir) => {
        let entries;
        try {
          entries = fs.readdirSync(dir, { withFileTypes: true });
        } catch {
          return;
        }
        for (const e of entries) {
          const full = path.join(dir, e.name);
          if (e.isDirectory()) walk(full);
          else out.push(path.relative(root, full).split(path.sep).join("/"));
        }
      };
      walk(root);
      return out.filter((k) => k.startsWith(prefix));
    },
    async getBytes(key) {
      return fs.readFileSync(path.join(root, key));
    },
    async putBytes(key, bytes) {
      const full = path.join(root, key);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, bytes);
    },
    async del(key) {
      fs.rmSync(path.join(root, key), { force: true });
    },
  };
}

async function vercelDriver() {
  const { list, get, put, del } = await import("@vercel/blob");
  const all = async (prefix) => {
    const keys = [];
    let cursor;
    do {
      const page = await list({ prefix, limit: 1000, cursor });
      keys.push(...page.blobs.map((b) => b.pathname));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return keys;
  };
  const read = async (key) => {
    const found = await get(key, { access: "private" });
    if (!found || found.statusCode !== 200) return null;
    return {
      bytes: Buffer.from(await new Response(found.stream).arrayBuffer()),
      contentType: found.blob?.contentType ?? "application/octet-stream",
    };
  };
  return {
    name: "vercel-blob (private)",
    list: all,
    async getBytes(key) {
      return (await read(key))?.bytes ?? null;
    },
    async putBytes(key, bytes, contentType = "application/octet-stream") {
      await put(key, new Blob([new Uint8Array(bytes)], { type: contentType }), {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType,
      });
    },
    async del(key) {
      await del(key);
    },
  };
}

const driver = onVercel ? await vercelDriver() : fsDriver(DATA);

const parse = async (key) => {
  const bytes = await driver.getBytes(key);
  if (!bytes) return null;
  try {
    return JSON.parse(bytes.toString("utf8"));
  } catch {
    return null;
  }
};

/* -------------------------------------------------------------------- list */

async function listStore() {
  const orders = (await driver.list("orders/")).filter((k) => k.endsWith("/order.json"));
  const leads = (await driver.list("leads/"));
  const media = (await driver.list("media/"));
  const proofs = (await driver.list("orders/")).filter((k) => k.includes("/proof-"));
  say(`driver:  ${driver.name}`);
  say(`orders:  ${orders.length}`);
  say(`leads:   ${leads.length}`);
  say(`proofs:  ${proofs.length}`);
  say(`media:   ${media.length}`);
}

/* ------------------------------------------------------------------ backup */

async function backup() {
  const out = path.resolve(flag("out", path.join(process.cwd(), ".backups", new Date().toISOString().slice(0, 10))));
  fs.mkdirSync(out, { recursive: true });
  const keys = await driver.list("");
  const manifest = { createdAt: new Date().toISOString(), driver: driver.name, keys: [] };
  say(`Backing up ${keys.length} keys from ${driver.name} → ${out}`);
  for (const key of keys) {
    const file = path.join(out, "blobs", key);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const bytes = await driver.getBytes(key);
    if (!bytes) {
      say(`  skip (unreadable): ${key}`);
      continue;
    }
    fs.writeFileSync(file, bytes);
    manifest.keys.push({ key, size: bytes.length });
  }
  fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2));
  say(`Done: ${manifest.keys.length} keys, manifest at ${path.join(out, "manifest.json")}`);
  say("Store this OFF the Vercel account (external drive or another provider) — a backup beside the original is not a backup.");
}

/* ----------------------------------------------------------------- restore */

async function restore() {
  const from = path.resolve(flag("from", ""));
  const manifestPath = path.join(from, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    console.error(`No manifest.json in ${from || "(missing --from)"}`);
    process.exit(2);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  say(`Restoring ${manifest.keys.length} keys from ${manifest.createdAt} → ${driver.name}`);
  if (!has("yes")) {
    say("Dry run. Add --yes to actually write. This overwrites keys with the same name.");
    process.exit(0);
  }
  let n = 0;
  for (const entry of manifest.keys) {
    const file = path.join(from, "blobs", entry.key);
    if (!fs.existsSync(file)) {
      say(`  missing in backup: ${entry.key}`);
      continue;
    }
    await driver.putBytes(entry.key, fs.readFileSync(file));
    n += 1;
  }
  say(`Restored ${n} keys.`);
}

/* --------------------------------------------------------- delete customer */

async function deleteCustomer() {
  const email = (flag("email", "") ?? "").trim().toLowerCase();
  const phone = (flag("phone", "") ?? "").replace(/\D/g, "");
  if (!email && !phone) {
    console.error("Pass --email (and optionally --phone).");
    process.exit(2);
  }

  const orderKeys = (await driver.list("orders/")).filter((k) => k.endsWith("/order.json"));
  const leadKeys = (await driver.list("leads/"));
  const matches = [];

  for (const key of orderKeys) {
    const order = await parse(key);
    if (!order) continue;
    const sameEmail = email && String(order.customer?.email ?? "").toLowerCase() === email;
    const samePhone = phone && String(order.customer?.phone ?? "").replace(/\D/g, "") === phone;
    if (sameEmail || samePhone) {
      const id = key.split("/")[1];
      const proofKeys = (await driver.list(`orders/${id}/`)).filter((k) => k !== key);
      matches.push({ kind: "order", key, extra: proofKeys, label: `${order.reference} ${order.customer?.name ?? ""}` });
    }
  }

  for (const key of leadKeys) {
    const lead = await parse(key);
    if (!lead) continue;
    const sameEmail = email && String(lead.email ?? "").toLowerCase() === email;
    const samePhone = phone && String(lead.phone ?? "").replace(/\D/g, "") === phone;
    if (sameEmail || samePhone) matches.push({ kind: "lead", key, extra: [], label: `${lead.id} ${lead.name ?? ""}` });
  }

  if (!matches.length) {
    say("No matching orders or leads.");
    return;
  }

  say(`Matched ${matches.length} record(s):`);
  for (const m of matches) say(`  ${m.kind.padEnd(5)} ${m.label}  (${m.key}${m.extra.length ? ` + ${m.extra.length} proof(s)` : ""})`);

  if (!has("yes")) {
    say("\nDry run. Re-run with --yes to delete these records and their payment proofs.");
    return;
  }

  for (const m of matches) {
    for (const k of m.extra) await driver.del(k);
    await driver.del(m.key);
  }
  say(`Deleted ${matches.length} record(s) and any proofs. Analytics counters (pseudonymous) are untouched.`);
  say("Keep a dated note of the request for your POPIA records.");
}

/* -------------------------------------------------------------------- main */

switch (cmd) {
  case "list":
    await listStore();
    break;
  case "backup":
    await backup();
    break;
  case "restore":
    await restore();
    break;
  case "delete-customer":
    await deleteCustomer();
    break;
  default:
    console.error("Usage: node scripts/store-admin.mjs <list|backup|restore|delete-customer> [options]");
    process.exit(2);
}
