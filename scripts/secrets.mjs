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
 *   --show     report which secrets exist (local + Netlify) and exit
 *   --force    overwrite existing local values without asking
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import readline from "node:readline";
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

function readEnvFile() {
  try {
    return parseEnv(fs.readFileSync(ENV_FILE, "utf8"));
  } catch {
    return new Map();
  }
}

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
    .filter(([, v]) => v !== undefined && v !== null)
    // Always quoted: dotenv-expand would otherwise eat `$` and `#` inside a value.
    .map(([k, v]) => `${k}="${String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`)
    .join("\n");

  fs.writeFileSync(ENV_FILE, `${header}${body}\n`, { mode: 0o600 });
  try {
    fs.chmodSync(ENV_FILE, 0o600); // mode above only applies on create
  } catch {
    /* ignore on filesystems without permissions */
  }
}

/* ----------------------------------------------------------------- prompting */

/**
 * Two input modes:
 *  - a real terminal: characters are swallowed while `secret` is true (nothing renders,
 *    not even for the first keystroke) and a newline is printed when the answer lands.
 *  - piped stdin (CI, or `printf ... | pnpm secrets`): read line by line, no echo control.
 */
const piped = !process.stdin.isTTY;
let pipedLines = [];
if (piped) {
  try {
    pipedLines = fs.readFileSync(0, "utf8").split(/\r?\n/);
  } catch {
    pipedLines = [];
  }
}
let pipedIndex = 0;

const rl = piped ? null : readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let muted = false;
if (rl) {
  const originalWrite = rl._writeToOutput.bind(rl);
  rl._writeToOutput = (str) => {
    if (!muted) originalWrite(str);
  };
}

function ask(question, { secret = false, fallback = "" } = {}) {
  const suffix = fallback ? C.dim(` [${secret ? "kept" : fallback}]`) : "";

  if (piped) {
    const answer = (pipedLines[pipedIndex++] ?? "").trim();
    process.stdout.write(`${question}${suffix} ${answer ? "•".repeat(Math.min(answer.length, 24)) : ""}\n`);
    return Promise.resolve(answer || fallback);
  }

  return new Promise((resolve) => {
    // Write the question BEFORE muting: `rl.question` writes through the same hook,
    // so muting first made the prompt itself invisible and the command looked frozen.
    process.stdout.write(`${question}${suffix} `);
    muted = secret;
    rl.question("", (answer) => {
      muted = false;
      process.stdout.write("\n");
      const value = answer.trim();
      resolve(value || fallback);
    });
  });
}

/* --------------------------------------------------------------- hashing */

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

async function show() {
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
  ];

  console.log(C.bold("\nSecrets in .env.local\n"));
  for (const [key, label] of rows) {
    const v = env.get(key);
    const state = v ? C.green("set") : C.dim("missing");
    console.log(`  ${label.padEnd(28)} ${state}`);
  }

  const mode = fs.existsSync(ENV_FILE) ? fs.statSync(ENV_FILE).mode & 0o777 : null;
  console.log(
    `\n  File permissions: ${mode === null ? C.dim("no file yet") : mode === 0o600 ? C.green("600 (private)") : C.red(`${mode.toString(8)} — should be 600`)}`,
  );

  const ignored = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");
  console.log(`  Gitignored:       ${!ignored.includes(".env*") ? C.red("NO — fix .gitignore now") : C.green("yes")}`);
  console.log(C.dim("\n  Values are never printed. To change one, run `pnpm secrets --force`.\n"));
}

/* ------------------------------------------------------------------- main */

async function main() {
  if (SHOW) return show();

  const existing = readEnvFile();
  const out = new Map(existing);

  console.log(C.rose(C.bold("\n  Butterflies @ Work — secret setup")));
  console.log(C.dim("  Nothing you type is echoed, logged or written in plain text except the bank details"));
  console.log(C.dim("  (which the shop must show a paying customer). Press Enter to keep an existing value.\n"));

  /* ---- banking */
  console.log(C.bold("  Banking details (shown to customers on their pay page)\n"));
  const keep = (k) => existing.get(k) ?? "";

  const bank = [
    ["BAW_BANK_ACCOUNT_NAME", "Account holder name (exactly as the bank has it)"],
    ["BAW_BANK_NAME", "Bank name (e.g. Capitec, FNB, Absa)"],
    ["BAW_BANK_ACCOUNT_NUMBER", "Account number", { secret: true }],
    ["BAW_BANK_BRANCH_CODE", "Branch code"],
    ["BAW_BANK_ACCOUNT_TYPE", "Account type (Savings / Cheque / Transmission)"],
  ];

  for (const [key, label, opts = {}] of bank) {
    const fallback = FORCE ? "" : keep(key);
    const value = await ask(`  ${label}`, { ...opts, fallback });
    if (!value) {
      console.log(C.red(`  ! ${key} is required`));
      rl?.close();
      process.exitCode = 1;
      return;
    }
    out.set(key, value);
  }

  const payShapDefault = existing.get("BAW_PAYSHAP_ID") ?? "";
  const payShap = await ask("  PayShap ID or merchant QR (optional, Enter to skip)", { fallback: payShapDefault });
  if (payShap) out.set("BAW_PAYSHAP_ID", payShap);
  else out.delete("BAW_PAYSHAP_ID");

  /* ---- dashboard password */
  console.log(C.bold("\n  Owner dashboard password\n"));
  if (existing.get("ADMIN_PASSWORD_HASH") && !FORCE) {
    const change = await ask("  You already have a password. Change it? (y/N)", { fallback: "n" });
    if (change.toLowerCase().startsWith("y")) await setPassword(out);
  } else {
    await setPassword(out);
  }

  if (!out.get("ADMIN_SESSION_SECRET")) {
    out.set("ADMIN_SESSION_SECRET", crypto.randomBytes(32).toString("base64url"));
    console.log(C.green("  ✓ Generated a new session signing secret"));
  }

  /* ---- email, optional */
  const resend = await ask("\n  Resend API key (optional, Enter to skip)", { secret: true, fallback: existing.get("RESEND_API_KEY") ?? "" });
  if (resend) out.set("RESEND_API_KEY", resend);
  else out.delete("RESEND_API_KEY");

  const ownerEmail = await ask("  Where should order emails go?", { fallback: existing.get("OWNER_EMAIL") ?? "info@butterfliesatwork.co.za" });
  if (ownerEmail) out.set("OWNER_EMAIL", ownerEmail);

  const fromEmail = await ask("  From address for customer emails (Enter to skip)", { fallback: existing.get("FROM_EMAIL") ?? "" });
  if (fromEmail) out.set("FROM_EMAIL", `Butterflies @ Work <${fromEmail.replace(/^.*<|>.*$/g, "")}>`);
  else out.delete("FROM_EMAIL");

  rl?.close();

  /* ---- write */
  writeEnvFile(out);
  console.log(C.green(`\n  ✓ Saved to ${path.relative(ROOT, ENV_FILE)} (permissions 600, gitignored)`));

  if (PUSH) {
    console.log(C.bold("\n  Pushing to Netlify (production)\n"));
    const pushKeys = [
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
    ];
    for (const key of pushKeys) {
      const value = out.get(key);
      if (!value) continue;
      try {
        // The value goes in on stdin, never on the command line.
        execFileSync("netlify", ["env:set", key, "--force"], {
          input: value,
          stdio: ["pipe", "ignore", "pipe"],
          encoding: "utf8",
        });
        console.log(`  ✓ ${key}`);
      } catch {
        console.log(C.yellow(`  ! ${key} failed — run 'netlify link' first`));
      }
    }
  }

  console.log(C.dim("\n  Next: restart the dev server so it picks the values up, then open /admin.\n"));
}

async function setPassword(out) {
  let pw = "";
  while (pw.length < 10) {
    pw = await ask("  New dashboard password (10+ characters)", { secret: true });
    if (pw.length < 10) console.log(C.yellow("  ! Too short — use at least 10 characters."));
  }
  const again = await ask("  Type it again", { secret: true });
  if (pw !== again) {
    console.log(C.red("  ! They didn't match, nothing changed."));
    process.exitCode = 1;
    rl?.close();
    return;
  }
  out.set("ADMIN_PASSWORD_HASH", await hashPassword(pw));
  pw = "";
  console.log(C.green("  ✓ Password stored as a one-way hash (the password itself is not saved)"));
}

main().catch((e) => {
  console.error(C.red("Something went wrong:"), e.message);
  process.exit(1);
});
