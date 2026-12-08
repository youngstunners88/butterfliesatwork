#!/usr/bin/env node
/**
 * Enrol an authenticator app for the owner dashboard.
 *
 *   pnpm totp                 generate a secret + otpauth:// URL
 *   pnpm totp --write         same, and save it to .env.local (mode 600)
 *   pnpm totp --check 123456  verify a code against ADMIN_TOTP_SECRET (reads .env.local)
 *
 * The secret is printed once. Put it in Vercel → Environment Variables as
 * ADMIN_TOTP_SECRET (Production + Preview), redeploy, then the login form asks for a code.
 * Keep a copy in the password manager: losing it means losing dashboard access.
 */
import crypto from "node:crypto";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Encode(bytes) {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(input) {
  const clean = input.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const out = [];
  for (const char of clean) {
    const idx = ALPHABET.indexOf(char);
    if (idx === -1) throw new Error("Invalid base32 secret");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function totp(secret, at = Date.now()) {
  const key = base32Decode(secret);
  const counter = Math.floor(at / 1000 / 30);
  const msg = Buffer.alloc(8);
  msg.writeUInt32BE(Math.floor(counter / 2 ** 32), 0);
  msg.writeUInt32BE(counter % 2 ** 32, 4);
  const h = crypto.createHmac("sha1", key).update(msg).digest();
  const o = h[h.length - 1] & 0x0f;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1e6).padStart(6, "0");
}

function envValue(file, key) {
  try {
    const text = readFileSync(join(process.cwd(), file), "utf8");
    const line = text.split("\n").find((l) => l.startsWith(`${key}=`));
    return line ? line.slice(key.length + 1).replace(/^["']|["']$/g, "").trim() : "";
  } catch {
    return "";
  }
}

const args = process.argv.slice(2);
const write = args.includes("--write");
const checkAt = args.indexOf("--check");

if (checkAt !== -1) {
  const code = (args[checkAt + 1] ?? "").replace(/[\s-]/g, "");
  const secret = process.env.ADMIN_TOTP_SECRET || envValue(".env.local", "ADMIN_TOTP_SECRET");
  if (!secret) {
    console.error("No ADMIN_TOTP_SECRET in the environment or .env.local.");
    process.exit(1);
  }
  if (!/^\d{6}$/.test(code)) {
    console.error("Pass the current 6 digits: pnpm totp --check 123456");
    process.exit(1);
  }
  const now = Date.now();
  const valid = [-1, 0, 1].some((offset) => totp(secret, now + offset * 30_000) === code);
  console.log(valid ? "Code is valid right now." : `Code is not valid. Current code: ${totp(secret)}`);
  process.exit(valid ? 0 : 1);
}

const issuer = "Butterflies @ Work";
const account = args.find((a) => !a.startsWith("--")) ?? "butterfliesatwork.co.za";
const secret = base32Encode(crypto.randomBytes(20));
const uri = `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;

if (write) {
  const file = join(process.cwd(), ".env.local");
  const line = `ADMIN_TOTP_SECRET=${secret}`;
  let text = existsSync(file) ? readFileSync(file, "utf8") : "";
  const had = /^ADMIN_TOTP_SECRET=/m.test(text);
  text = had ? text.replace(/^ADMIN_TOTP_SECRET=.*$/m, line) : `${text.trimEnd()}\n\n# Second factor for the owner dashboard (generated ${new Date().toISOString().slice(0, 10)})\n${line}\n`;
  writeFileSync(file, text, { mode: 0o600 });
  try {
    chmodSync(file, 0o600);
  } catch {}
  console.log(`${had ? "Replaced" : "Wrote"} ADMIN_TOTP_SECRET in .env.local (mode 600).`);
  console.log("If the old secret was already in Vercel, update it there too — and re-scan the new QR.");
}

console.log(`
Second factor for the owner dashboard
─────────────────────────────────────
Secret:  ${secret}

Open this on the phone that has your authenticator app:
  ${uri}

Then:
  1. Add ADMIN_TOTP_SECRET to Vercel → Settings → Environment Variables
     (Production and Preview), and to .env.local for local testing.
  2. Redeploy. The login form now asks for the 6 digits.
  3. Prove it before you rely on it:
       pnpm totp --check <current code>
  4. Keep the secret in your password manager. If you lose the phone and the secret,
     you lose dashboard access (set the env var to empty to turn the factor off).

Current code for a quick test: ${totp(secret)}
`);
