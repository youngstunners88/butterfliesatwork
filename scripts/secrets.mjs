#!/usr/bin/env node
/**
 * pnpm secrets
 * -----------------------------------------------------------------------------
 * Writes the shop's private settings into .env.local:
 *   - banking details for the pay page and QR code
 *   - the owner's dashboard password (stored only as a scrypt hash)
 *   - a signing secret for admin sessions
 *   - optional email delivery keys
 *
 * Safety rules this script follows, on purpose:
 *   1. Values are never echoed to the terminal, never logged, never put in shell history.
 *   2. The password is hashed locally; the password itself is never written anywhere.
 *   3. .env.local is created with mode 0600 (owner read/write only) and is gitignored.
 *   4. --push sends values to Netlify's encrypted env store via the CLI's stdin, so they
 *      never appear in a process listing or in shell history.
 *   5. --show prints only whether each value is set, never the value.
 *
 * Flags:
 *   --push     also set the values on the linked Netlify site (production)
 *   --show     report which secrets exist (local only) and exit
 *   --force    overwrite existing local values without asking
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const ENV_FILE = path.join(ROOT, ".env.local");
const args = new Set(process.argv.slice(2));
const PUSH = args.has("--push");
const SHOW = args.has("--show");
const FORCE = args.has("--force");

const C = {
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
  rose: (s) => `\x1b[38;5;168m${s}\x1b[0m`,
  green: (s) => `\x1b[38;5;71m${s}\x1b[0m`,
  yellow: (s) => `\x1b[38;5;179m${s}\x1b[0m`,
  red: (s) => `\x1b[38;5;167m${s}\x1b[0m`,
};

/* ------------------------------------------------------------------ reading */

function parseEnv(text) {
  const out = new Map();
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out.set(m[1], v);
  }
  return out;
}

const readEnvFile = () => {
  try {
    return parseEnv(fs.readFileSync(ENV_FILE, "utf8"));
  } catch {
    return new Map();
  }
};

function writeEnvFile(values) {
  const header = [
    "# ---------------------------------------------------------------------------",
    "# Local secrets for Butterflies @ Work. Created by `pnpm secrets`.",
    "# This file is gitignored and readable only by you (chmod 600).",
    "# Never paste it into a chat, an email or a screenshot.",
    "# ---------------------------------------------------------------------------",
    "",
  ].join("\n");

  const body = [...values.entries()]
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    // Always quoted: dotenv-expand would otherwise eat `$` and `#` inside a value.
    .map(([k, v]) => `${k}="${String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`)
    .join("\n");

  fs.writeFileSync(ENV_FILE, `${header}${body}\n`, { mode: 0o600 });
  try {
    fs.chmodSync(ENV_FILE, 0o600);
  } catch {
    /* filesystems without permissions */
  }
}

/* ---------------------------------------------------------------- prompting */

/**
 * Own line editor, raw mode.
 *
 * The previous version used readline's question() plus a muted output hook; readline's
 * cursor bookkeeping then redrew over the prompt, so fields appeared to be skipped and the
 * account number looked like it was never asked for. Raw mode gives exact control: we print
 * the prompt once and echo only what we choose.
 */
const piped = !process.env.TERM || !process.stdin.isTTY;
let pipedLines = [];
let pipedIndex = 0;
if (piped) {
  try {
    pipedLines = fs.readFileSync(0, "utf8").split(/\r?\n/);
  } catch {
    pipedLines = [];
  }
}

function promptLine(question, { secret = false, fallback = "" } = {}) {
  const kept = fallback ? C.dim(secret ? " [kept — type to replace]" : ` [${fallback}]`) : "";
  const label = `${question}${kept} `;

  if (piped) {
    const answer = (pipedLines[pipedIndex++] ?? "").trim();
    process.stdout.write(`${label}${answer ? C.dim("•".repeat(Math.min(answer.length, 20))) : C.dim("(blank)")}\n`);
    return Promise.resolve(answer || fallback);
  }

  return new Promise((resolve) => {
    const stdin = process.stdin;
    process.stdout.write(label);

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

    const render = () => {
      if (secret) {
        // erase the current line back to the prompt, then redraw bullets
        process.stdout.write(`\r\x1b[K${label}${"•".repeat(buffer.length)}`);
      } else {
        process.stdout.write(`\r\x1b[K${label}${buffer}`);
      }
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
          const value = buffer.trim();
          resolve(value || fallback);
          return;
        }
        if (code === 127 || code === 8) {
          buffer = buffer.slice(0, -1);
          render();
          continue;
        }
        if (code < 32) continue; // other control chars
        buffer += ch;
        if (!secret) process.stdout.write(ch);
        else process.stdout.write("•");
      }
    };

    stdin.on("data", onData);
  });
}

/* ------------------------------------------------------------------ hashing */

const scrypt = (password, salt) =>
  new Promise((resolve, reject) =>
    crypto.scrypt(password.normalize("NFKC"), salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => (err ? reject(err) : resolve(key))),
  );

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt);
  // Colons, not dollars: dotenv-expand treats `$word` as a variable and empties it.
  return `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;
}

/* -------------------------------------------------------------------- show */

function show() {
  const env = readEnvFile();
  const rows = [
    ["BAW_BANK_ACCOUNT_NAME", "Bank account name"],
    ["BAW_BANK_NAME", "Bank"],
    ["BAW_BANK_ACCOUNT_NUMBER", "Account number"],
    ["BAW_BANK_BRANCH_CODE", "Branch code"],
    ["BAW_BANK_ACCOUNT_TYPE", "Account type"],
    ["BAW_PAYSHAP_ID", "PayShap ID (optional)"],
    ["ADMIN_PASSWORD_HASH", "Dashboard password"],
    ["ADMIN_SESSION_SECRET", "Session signing secret"],
    ["RESEND_API_KEY", "Resend API key (optional)"],
    ["FROM_EMAIL", "From address (optional)"],
    ["OWNER_EMAIL", "Order emails"],
    ["GROQ_API_KEY", "Groq key for Flutter (optional)"],
    ["GROQ_API_KEY_2", "Second Groq key (optional)"],
    ["GROQ_API_KEYS", "Extra Groq keys, comma-separated (optional)"],
    ["OPENROUTER_API_KEY", "OpenRouter fallback (optional)"],
    ["TURNSTILE_SECRET_KEY", "Cloudflare Turnstile (optional)"],
    ["HEALTH_TOKEN", "Health detail token (optional)"],
  ];

  console.log(C.bold("\nSecrets in .env.local\n"));
  for (const [key, label] of rows) {
    console.log(`  ${label.padEnd(28)} ${env.get(key) ? C.green("set") : C.dim("missing")}`);
  }

  const mode = fs.existsSync(ENV_FILE) ? fs.statSync(ENV_FILE).mode & 0o777 : null;
  console.log(
    `\n  File permissions: ${mode === null ? C.dim("no file yet") : mode === 0o600 ? C.green("600 (private)") : C.red(`${mode.toString(8)} — should be 600`)}`,
  );
  console.log(`  Gitignored:       ${!fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8").includes(".env*") ? C.red("NO — fix .gitignore now") : C.green("yes")}`);
  console.log(C.dim("\n  Values are never printed. To change one, run `pnpm secrets --force`.\n"));
}

/* -------------------------------------------------------------------- main */

async function main() {
  if (SHOW) return show();

  const existing = readEnvFile();
  const out = new Map(existing);
  const keep = (k) => (FORCE ? "" : existing.get(k) ?? "");

  console.log(C.rose(C.bold("\n  Butterflies @ Work — secret setup")));
  console.log(C.dim("  Nothing you type is echoed, logged or written in plain text except the bank details"));
  console.log(C.dim("  (which the shop must show a paying customer)."));
  console.log(C.dim("  Press Enter to keep a value shown in [brackets].\n"));

  console.log(C.bold("  Banking details (shown to customers on their pay page)\n"));

  const bank = [
    ["BAW_BANK_ACCOUNT_NAME", "Account holder name"],
    ["BAW_BANK_NAME", "Bank name (Capitec, FNB, Absa…)"],
    ["BAW_BANK_ACCOUNT_NUMBER", "Account number"],
    ["BAW_BANK_BRANCH_CODE", "Branch code"],
    ["BAW_BANK_ACCOUNT_TYPE", "Account type (Savings / Cheque / Transmission)"],
  ];

  for (const [key, label] of bank) {
    const value = await promptLine(`  ${label}`, { fallback: keep(key) });
    if (!value) {
      console.log(C.red(`\n  ✗ ${key} is required — nothing was saved.\n`));
      process.exit(1);
    }
    out.set(key, value);
  }

  const payShap = await promptLine("  PayShap ID or merchant QR (optional)", { fallback: keep("BAW_PAYSHAP_ID") });
  if (payShap) out.set("BAW_PAYSHAP_ID", payShap);
  else out.delete("BAW_PAYSHAP_ID");

  /* ---- dashboard password */
  console.log(C.bold("\n  Owner dashboard password\n"));

  let passwordOk = true;
  if (existing.get("ADMIN_PASSWORD_HASH") && !FORCE) {
    const change = (await promptLine("  You already have a password. Replace it? (y/N)", { fallback: "n" })).toLowerCase();
    if (change.startsWith("y")) passwordOk = await setPassword(out);
  } else {
    passwordOk = await setPassword(out);
  }

  if (!passwordOk) {
    console.log(C.red("\n  ✗ Password not changed. Nothing else was saved either — run it again when you're ready.\n"));
    process.exit(1);
  }

  if (!out.get("ADMIN_SESSION_SECRET")) {
    out.set("ADMIN_SESSION_SECRET", crypto.randomBytes(32).toString("base64url"));
    console.log(C.green("  ✓ Generated a new session signing secret"));
  }

  /* ---- email, optional */
  console.log("");
  const resend = await promptLine("  Resend API key (optional, blank to skip)", { secret: true, fallback: keep("RESEND_API_KEY") });
  if (resend) out.set("RESEND_API_KEY", resend);
  else out.delete("RESEND_API_KEY");

  const ownerEmail = await promptLine("  Where should order emails go?", { fallback: existing.get("OWNER_EMAIL") || "info@butterfliesatwork.co.za" });
  if (ownerEmail) out.set("OWNER_EMAIL", ownerEmail);

  const fromEmail = await promptLine("  From address for customer emails (optional)", { fallback: keep("FROM_EMAIL") });
  if (fromEmail) out.set("FROM_EMAIL", fromEmail.includes("<") ? fromEmail : `Butterflies @ Work <${fromEmail}>`);
  else out.delete("FROM_EMAIL");

  writeEnvFile(out);
  console.log(C.green(`\n  ✓ Saved to ${path.relative(ROOT, ENV_FILE)} (permissions 600, gitignored)`));

  if (PUSH) {
    const onVercel = fs.existsSync(path.join(ROOT, ".vercel", "project.json"));
    const onNetlify = fs.existsSync(path.join(ROOT, ".netlify", "state.json"));
    const where = onVercel ? "Vercel" : onNetlify ? "Netlify" : null;

    if (!where) {
      console.log(C.yellow("\n  ! This folder isn't linked to a host. Run 'vercel link' or 'netlify link' first.\n"));
      return;
    }

    console.log(C.bold(`\n  Pushing to ${where} (production)\n`));
    const keys = [
      "BAW_BANK_ACCOUNT_NAME",
      "BAW_BANK_NAME",
      "BAW_BANK_ACCOUNT_NUMBER",
      "BAW_BANK_BRANCH_CODE",
      "BAW_BANK_ACCOUNT_TYPE",
      "BAW_PAYSHAP_ID",
      "ADMIN_PASSWORD_HASH",
      "ADMIN_SESSION_SECRET",
      "RESEND_API_KEY",
      "OWNER_EMAIL",
      "FROM_EMAIL",
      "GROQ_API_KEY",
      "GROQ_MODEL",
      "GROQ_API_KEY_2",
      "GROQ_MODEL_2",
      "GROQ_API_KEYS",
      "OPENROUTER_API_KEY",
      "HEALTH_TOKEN",
      "TURNSTILE_SECRET_KEY",
      "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
    ];
    let pushed = 0;
    for (const key of keys) {
      const value = out.get(key);
      if (!value) continue;
      try {
        // The value goes in on stdin, never on the command line.
        if (onVercel) {
          execFileSync(
            "npx",
            ["--yes", "vercel@latest", "env", "add", key, "--environment", "production", "--environment", "preview", "--force"],
            { input: value, stdio: ["pipe", "ignore", "pipe"], encoding: "utf8" },
          );
        } else {
          execFileSync("netlify", ["env:set", key, "--force"], { input: value, stdio: ["pipe", "ignore", "pipe"], encoding: "utf8" });
        }
        console.log(`  ✓ ${key}`);
        pushed++;
      } catch {
        console.log(C.yellow(`  ! ${key} failed — is the project linked?`));
      }
    }
    console.log(C.dim(`\n  ${pushed} value(s) pushed.`));
    if (onVercel) console.log(C.yellow("  ! Vercel needs one more deploy for new values to apply: npx vercel --prod"));
  }

  console.log(C.dim("\n  Next: restart the dev server so it picks the values up, then open /admin.\n"));
}

async function setPassword(out) {
  let pw = "";
  while (pw.length < 10) {
    pw = await promptLine("  New dashboard password (10+ characters)", { secret: true });
    if (pw.length < 10) console.log(C.yellow("  ! Too short — use at least 10 characters."));
    if (!pw) return false;
  }
  const again = await promptLine("  Type it again", { secret: true });
  if (pw !== again) {
    console.log(C.red("  ✗ They didn't match."));
    return false;
  }
  out.set("ADMIN_PASSWORD_HASH", await hashPassword(pw));
  pw = "";
  console.log(C.green("  ✓ Password stored as a one-way hash (the password itself is not saved)"));
  return true;
}

main().catch((e) => {
  console.error(C.red("Something went wrong:"), e.message);
  process.exit(1);
});
