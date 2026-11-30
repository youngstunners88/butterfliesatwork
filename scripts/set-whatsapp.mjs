#!/usr/bin/env node
/**
 * pnpm whatsapp:set
 * -----------------------------------------------------------------------------
 * Stores the public WhatsApp number in the live content override and revalidates the site.
 *
 * Safety:
 *   - the number is typed with echo off, so it never enters shell history or process args;
 *   - the request is signed with ADMIN_SESSION_SECRET (the secret is never sent);
 *   - only a valid phone number can be written, and the same schema the Settings page uses
 *     validates it;
 *   - no value is printed back.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.cwd();
const envPath = path.join(ROOT, ".env.local");

function parseEnv(file) {
  const out = {};
  try {
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
      if (!m) continue;
      out[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
    }
  } catch {
    /* no local file */
  }
  return out;
}

const env = parseEnv(envPath);
const secret = env.ADMIN_SESSION_SECRET ?? "";
const site = (process.env.SITE_URL || env.NEXT_PUBLIC_SITE_URL || "https://butterfliesatwork.vercel.app").replace(/\/$/, "");

if (secret.length < 32) {
  console.error("\nADMIN_SESSION_SECRET is missing or too short in .env.local.");
  console.error("Run `pnpm secrets` first, then try again.\n");
  process.exit(1);
}

function normalise(raw) {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 10) digits = `27${digits.slice(1)}`;
  return /^[1-9]\d{9,14}$/.test(digits) ? digits : null;
}

function promptHidden(question) {
  if (!process.stdin.isTTY) {
    const value = fs.readFileSync(0, "utf8").split(/\r?\n/)[0] ?? "";
    process.stdout.write(`${question}${value ? "•".repeat(Math.min(value.length, 20)) : "(blank)"}\n`);
    return Promise.resolve(value.trim());
  }

  return new Promise((resolve) => {
    const stdin = process.stdin;
    process.stdout.write(question);
    let buffer = "";
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    const cleanup = () => {
      stdin.removeListener("data", onData);
      stdin.setRawMode(Boolean(wasRaw));
      stdin.pause();
    };

    const onData = (chunk) => {
      for (const ch of chunk) {
        const code = ch.codePointAt(0);
        if (code === 3) {
          cleanup();
          process.stdout.write("\n");
          process.exit(130);
        }
        if (ch === "\r" || ch === "\n" || code === 4) {
          cleanup();
          process.stdout.write("\n");
          resolve(buffer.trim());
          return;
        }
        if (code === 127 || code === 8) {
          buffer = buffer.slice(0, -1);
          process.stdout.write("\b \b");
          continue;
        }
        if (code < 32) continue;
        buffer += ch;
        process.stdout.write("•");
      }
    };

    stdin.on("data", onData);
  });
}

const raw = await promptHidden("WhatsApp number (hidden, spaces/+ allowed): ");
const whatsapp = normalise(raw);
if (!whatsapp) {
  console.error("\nThat does not look like a phone number. Use 27821234567 or 0821234567.\n");
  process.exit(1);
}

const timestamp = String(Date.now());
const body = JSON.stringify({ whatsapp });
const signature = crypto.createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("base64url");

try {
  const res = await fetch(`${site}/api/admin/settings/whatsapp`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-baw-timestamp": timestamp,
      "x-baw-signature": signature,
    },
    body,
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error(`\nCould not save: ${data.error ?? `HTTP ${res.status}`}`);
    if (res.status === 401) {
      console.error("The local ADMIN_SESSION_SECRET does not match production. Re-run `pnpm secrets --push` or copy the production value.\n");
    } else {
      console.error("");
    }
    process.exit(1);
  }
  const masked = `${whatsapp.slice(0, 2)}${"•".repeat(Math.max(0, whatsapp.length - 4))}${whatsapp.slice(-2)}`;
  console.log(`\nSaved ${masked}. Every WhatsApp button now uses it, with page-specific messages.\n`);
} catch (e) {
  console.error(`\nCould not reach ${site}: ${e.message}\n`);
  process.exit(1);
}
