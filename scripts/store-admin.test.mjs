import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { promisify } from "node:util";

const runFile = promisify(execFile);
const cli = fileURLToPath(new URL("./store-admin.mjs", import.meta.url));

test("backup and restore preflight files before changing an isolated destination", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "baw-recovery-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const source = path.join(root, "source");
  const archive = path.join(root, "archive");
  const destination = path.join(root, "destination");
  const order = "orders/BAW-FIXTURE/order.json";
  const proof = "orders/BAW-FIXTURE/proof-fixture.pdf";
  const at = "2026-12-14T10:00:00.000Z";
  const pdfBytes = Buffer.from("%PDF-1.4\n% Synthetic recovery fixture\n%%EOF\n");
  const orderBytes = Buffer.from(JSON.stringify({
    id: "BAW-FIXTURE",
    reference: "BAW-FIXTURE",
    createdAt: at,
    updatedAt: at,
    status: "awaiting_payment",
    items: [{ slug: "fixture-charm", name: "Synthetic charm", price: 25, quantity: 1 }],
    customer: {
      name: "Synthetic Customer", email: "customer@example.test", phone: "0110000000",
      address: "10 Fixture Street", city: "Johannesburg", province: "Gauteng", postalCode: "2000",
    },
    subtotal: 25,
    courier: null,
    payment: {
      method: "eft",
      proof: {
        storedKey: proof, filename: "proof-fixture.pdf", contentType: "application/pdf",
        bytes: pdfBytes.length, uploadedAt: at,
      },
    },
    timeline: [{ at, status: "awaiting_payment", note: "Proof of payment uploaded" }],
  }));
  for (const [key, bytes] of [[order, orderBytes], [proof, pdfBytes]]) {
    fs.mkdirSync(path.dirname(path.join(source, key)), { recursive: true });
    fs.writeFileSync(path.join(source, key), bytes);
  }

  const run = async (...args) => {
    try {
      const { stdout, stderr } = await runFile(process.execPath, [cli, ...args], {
        cwd: root,
        env: { ...process.env, BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_synthetic_fake" },
      });
      return { status: 0, message: stdout + stderr };
    } catch (error) {
      if (typeof error.code !== "number") throw error;
      return { status: error.code, message: error.stdout + error.stderr };
    }
  };
  const ok = (result, expected) => {
    assert.equal(result.status, 0, result.message);
    assert.match(result.message, expected);
  };
  const fails = (result, expected) => {
    assert.equal(result.status, 2, result.message);
    assert.match(result.message, expected);
  };
  fails(await run("backup", "--out", archive), /Blob configuration is present/);
  assert.equal(fs.existsSync(archive), false);
  ok(await run("backup", "--data", source, "--out", archive), /2 keys from filesystem/);
  const restoreArgs = ["restore", "--from", archive, "--data", destination];
  ok(await run(...restoreArgs), /filesystem.*[\s\S]*Dry run/);
  assert.equal(fs.existsSync(destination), false);
  fails(await run("restore", "--from", archive, "--yes"), /explicit/);
  fails(await run(...restoreArgs, "--target", "vercel-blob"), /Choose one/);
  fails(await run("restore", "--from", archive, "--target", "vercel-blob", "--yes"), /confirm-remote-restore/);
  ok(await run("restore", "--from", archive, "--target", "vercel-blob"), /store synthetic[\s\S]*Dry run/);
  ok(await run(...restoreArgs, "--yes"), /Restored 2 keys/);
  assert.deepEqual(fs.readFileSync(path.join(destination, order)), orderBytes);
  assert.deepEqual(fs.readFileSync(path.join(destination, proof)), pdfBytes);

  const manifestPath = path.join(archive, "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath));
  const existingOrder = Buffer.from("existing destination");
  fs.writeFileSync(path.join(destination, order), existingOrder);
  const proveUnchanged = async (pattern) => {
    fails(await run(...restoreArgs, "--yes"), pattern);
    assert.deepEqual(fs.readFileSync(path.join(destination, order)), existingOrder);
  };
  for (const [key, pattern] of [["../escape", /Invalid key/], [order, /Duplicate/], [proof + "/child", /Conflicting parent/]]) {
    fs.writeFileSync(manifestPath, JSON.stringify({ ...manifest, keys: [...manifest.keys, { ...manifest.keys[0], key }] }));
    await proveUnchanged(pattern);
  }
  fs.writeFileSync(manifestPath, "{");
  await proveUnchanged(/Invalid manifest JSON/);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  const archiveProof = path.join(archive, "blobs", proof);
  fs.writeFileSync(archiveProof, Buffer.alloc(pdfBytes.length));
  await proveUnchanged(/Checksum mismatch/);
  fs.unlinkSync(archiveProof);
  await proveUnchanged(/Missing file/);
  fs.symlinkSync(path.join(source, proof), archiveProof);
  await proveUnchanged(/without symlinks/);
  fs.unlinkSync(archiveProof);
  fs.writeFileSync(archiveProof, pdfBytes);
  fs.unlinkSync(path.join(destination, proof));
  fs.symlinkSync(path.join(source, proof), path.join(destination, proof));
  await proveUnchanged(/without symlinks/);
  assert.deepEqual(fs.readFileSync(path.join(source, proof)), pdfBytes);
});
