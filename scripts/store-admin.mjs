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
 *   node scripts/store-admin.mjs restore --from .backups/2026-12-02 --data /tmp/baw-restore --yes
 *   node scripts/store-admin.mjs delete-customer --email someone@example.com          # dry run
 *   node scripts/store-admin.mjs delete-customer --email someone@example.com --yes
 *
 * Without cloud credentials, list, backup and delete default to .data.
 * Restore always requires an explicit destination.
 * Remote writes use --target vercel-blob. Remote restore also requires --confirm-remote-restore.
 */
import { createHash, randomUUID } from "node:crypto";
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
const remoteTarget = flag("target");
const say = (s) => console.log(s);

function selectTarget() {
  for (const name of ["data", "target", "from", "out"]) {
    if (has(name) && !flag(name)) throw new Error(`--${name} requires a value`);
  }
  if (remoteTarget && remoteTarget !== "vercel-blob") throw new Error("Use --target vercel-blob for remote access");
  if (remoteTarget && has("data")) throw new Error("Choose one of --data and --target");
  if (cmd === "restore" && remoteTarget && has("yes") && !has("confirm-remote-restore")) {
    throw new Error("Remote restore requires --yes and --confirm-remote-restore");
  }
  if (!remoteTarget && !has("data")) {
    if (cmd === "restore") throw new Error("Restore requires an explicit --data directory or --target vercel-blob");
    if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) {
      throw new Error("Blob configuration is present. Choose an explicit --data directory or --target vercel-blob");
    }
  }
}

function validKey(key) {
  return typeof key === "string" && key.split("/").every(
    (part) => part && part !== "." && part !== ".." && !/[\\:\x00-\x1f\x7f]/.test(part),
  );
}

// Check every component, including the root's ancestors and the final leaf.
function checkedPath(root, key, { required = false, directory = false } = {}) {
  if (!validKey(key)) throw new Error("Unsafe storage path");
  const file = path.join(root, key);
  const base = path.parse(file).root;
  let current = base;
  for (const part of file.slice(base.length).split(path.sep)) {
    current = path.join(current, part);
    const stat = fs.lstatSync(current, { throwIfNoEntry: false });
    if (!stat && !required) break;
    if (!stat) throw new Error("Missing file");
    if (stat.isSymbolicLink() || !(current === file && !directory ? stat.isFile() : stat.isDirectory())) {
      throw new Error("Expected a regular path without symlinks");
    }
  }
  return file;
}

function contains(root, other) {
  const relative = path.relative(root, other);
  return !relative || (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

function writeFile(file, bytes) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const temporary = path.join(path.dirname(file), `.backup-${randomUUID()}`);
  try {
    fs.writeFileSync(temporary, bytes, { mode: 0o600, flag: "wx" });
    fs.renameSync(temporary, file);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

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
        } catch (error) {
          if (error.code === "ENOENT" && dir === root) return;
          throw error;
        }
        for (const e of entries) {
          if (dir === root && e.name === ".locks") continue;
          const full = path.join(dir, e.name);
          if (e.isDirectory()) walk(full);
          else if (e.isFile()) out.push(path.relative(root, full).split(path.sep).join("/"));
        }
      };
      walk(root);
      return out.filter((k) => k.startsWith(prefix));
    },
    async getBytes(key) {
      return fs.readFileSync(checkedPath(root, key, { required: true }));
    },
    async putBytes(key, bytes) {
      writeFile(checkedPath(root, key), bytes);
    },
    async del(key) {
      fs.rmSync(checkedPath(root, key), { force: true });
    },
  };
}

async function vercelDriver() {
  const { list, get, put, del } = await import("@vercel/blob");
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  const storeId = token ? /^vercel_blob_rw_([a-z0-9]+)_/i.exec(token)?.[1] : process.env.BLOB_STORE_ID;
  if (!storeId || !/^(?:store_)?[a-z0-9]+$/i.test(storeId)) {
    throw new Error("Remote targeting requires a Blob credential that identifies the store");
  }
  const auth = token ? { token } : { storeId };
  const all = async (prefix) => {
    const keys = [];
    let cursor;
    do {
      const page = await list({ ...auth, prefix, limit: 1000, cursor });
      keys.push(...page.blobs.map((b) => b.pathname));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return keys;
  };
  const read = async (key) => {
    const found = await get(key, { ...auth, access: "private", useCache: false });
    if (!found || found.statusCode !== 200) return null;
    return {
      bytes: Buffer.from(await new Response(found.stream).arrayBuffer()),
      contentType: found.blob?.contentType ?? "application/octet-stream",
    };
  };
  return {
    name: `vercel-blob (private, store ${storeId})`,
    list: all,
    read,
    async getBytes(key) {
      return (await read(key))?.bytes ?? null;
    },
    async putBytes(key, bytes, contentType = "application/octet-stream") {
      await put(key, new Blob([new Uint8Array(bytes)], { type: contentType }), {
        ...auth,
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType,
      });
    },
    async del(key) {
      await del(key, auth);
    },
  };
}

let driver;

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
  if (!remoteTarget && (contains(DATA, out) || contains(out, DATA))) {
    throw new Error("Backup and data directories must be separate");
  }
  if (!remoteTarget) {
    checkedPath(path.dirname(DATA), path.basename(DATA), { required: true, directory: true });
  }
  const manifestPath = checkedPath(out, "manifest.json");
  if (fs.existsSync(manifestPath)) throw new Error("Choose a fresh backup directory");
  const keys = (await driver.list("")).filter(key => key !== "security/sessions.json");
  const manifest = { version: 1, createdAt: new Date().toISOString(), driver: driver.name, keys: [] };
  say(`Backing up ${keys.length} keys from ${driver.name} → ${out}`);
  for (const [i, key] of keys.entries()) {
    if (!validKey(key)) throw new Error(`Unsafe storage path at entry ${i + 1}`);
    try {
      const record = remoteTarget ? await driver.read(key) : { bytes: await driver.getBytes(key) };
      if (!record) throw new Error("Missing entry");
      const { bytes, contentType } = record;
      writeFile(checkedPath(path.join(out, "blobs"), key), bytes);
      manifest.keys.push({ key, size: bytes.length, sha256: digest(bytes), contentType });
    } catch {
      throw new Error(`Could not back up entry ${i + 1}. The archive is incomplete.`);
    }
  }
  writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  say(`Done: ${manifest.keys.length} keys, manifest at ${manifestPath}`);
  say("Store the archive securely off the hosting account.");
}

/* ----------------------------------------------------------------- restore */

function readArchiveEntry(root, entry) {
  const bytes = fs.readFileSync(checkedPath(root, entry.key, { required: true }));
  if (bytes.length !== entry.size) throw new Error("Size mismatch");
  if (entry.sha256 && digest(bytes) !== entry.sha256) throw new Error("Checksum mismatch");
  return bytes;
}

async function restore() {
  if (!flag("from")) throw new Error("Restore requires --from");
  const from = path.resolve(flag("from"));
  if (!remoteTarget && (contains(DATA, from) || contains(from, DATA))) {
    throw new Error("Archive and destination directories must be separate");
  }
  say(`Restore source: ${from} → ${driver.name}`);
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(checkedPath(from, "manifest.json", { required: true }), "utf8"));
  } catch (error) {
    throw new Error(error instanceof SyntaxError ? "Invalid manifest JSON" : `Cannot read manifest: ${error.code ?? error.message}`);
  }
  if (!manifest || !Array.isArray(manifest.keys) || !Number.isFinite(Date.parse(manifest.createdAt))
    || (manifest.version !== undefined && manifest.version !== 1)) {
    throw new Error("Invalid backup manifest");
  }
  const archive = path.join(from, "blobs");
  const visited = new Set();
  const parents = new Set();
  for (const [i, entry] of manifest.keys.entries()) {
    try {
      if (!entry || entry.key === "security/sessions.json" || !validKey(entry.key) || !Number.isSafeInteger(entry.size) || entry.size < 0
        || ((manifest.version === 1 || entry.sha256 !== undefined)
          && (typeof entry.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(entry.sha256)))
        || (entry.contentType !== undefined && (typeof entry.contentType !== "string"
          || !/^[\x20-\x7e]{1,150}$/.test(entry.contentType)))) {
        throw new Error("Invalid key, size, checksum or content type");
      }
      if (visited.has(entry.key) || parents.has(entry.key)) throw new Error("Duplicate or conflicting key");
      for (let parent = path.posix.dirname(entry.key); parent !== "."; parent = path.posix.dirname(parent)) {
        if (visited.has(parent)) throw new Error("Conflicting parent key");
        parents.add(parent);
      }
      visited.add(entry.key);
      readArchiveEntry(archive, entry);
      if (!remoteTarget) checkedPath(DATA, entry.key);
    } catch (error) {
      throw new Error(`Archive entry ${i + 1}: ${error.code ?? error.message}`);
    }
  }
  if (manifest.version === undefined) say("Legacy archive: entries without checksums were verified by size only.");
  say(`Validated ${manifest.keys.length} entries.`);
  if (!has("yes")) {
    say(`Dry run. Add --yes${remoteTarget ? " and --confirm-remote-restore" : ""} to overwrite matching keys.`);
    return;
  }
  for (const [i, entry] of manifest.keys.entries()) {
    try {
      await driver.putBytes(entry.key, readArchiveEntry(archive, entry), entry.contentType);
    } catch {
      throw new Error(`Restore stopped at entry ${i + 1}; ${i} earlier entries were restored.`);
    }
  }
  say(`Restored ${manifest.keys.length} keys.`);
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

try {
  selectTarget();
  driver = remoteTarget ? await vercelDriver() : fsDriver(DATA);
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
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
