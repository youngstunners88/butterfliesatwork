#!/usr/bin/env node
/**
 * Gauntlet: run every suite against a fresh local build, round after round.
 *
 *   node scripts/gauntlet.mjs --rounds 2
 *   node scripts/gauntlet.mjs --rounds 3 --include-extreme
 *   node scripts/gauntlet.mjs --quick            # skip the heavy profile
 *
 * Each round:
 *   1. fresh server on its own port (rate-limit memory and sessions reset)
 *   2. TOTP alternates off/on, so both login paths are exercised
 *   3. HTTP red team, browser red team, heavy load
 * The last round can escalate to the extreme profile.
 *
 * The static gate and the build run once at the start. Exit 1 if any round has a blocker.
 */
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : d;
};
const has = (n) => args.includes(`--${n}`);

const ROUNDS = Math.max(1, Number(flag("rounds", 2)));
const BASE_PORT = Number(flag("port-base", 3200));
const QUICK = has("quick");
const EXTREME = has("include-extreme");
const SKIP_BUILD = has("skip-build");
const ROOT = process.cwd();
const STAMP = new Date().toISOString().replace(/[:.]/g, "-");
const DIR = path.join(ROOT, ".security", `gauntlet-${STAMP}`);

const PASSWORD = `gauntlet-${crypto.randomBytes(6).toString("hex")}`;
const PASSWORD_HASH = await new Promise((resolve, reject) => {
  const salt = crypto.randomBytes(16);
  crypto.scrypt(PASSWORD, salt, 64, { N: 16384, r: 8, p: 1 }, (e, key) =>
    e ? reject(e) : resolve(`scrypt:${salt.toString("hex")}:${key.toString("hex")}`),
  );
});
const SESSION_SECRET = crypto.randomBytes(32).toString("base64url");
const TOTP_SECRET = crypto.randomBytes(20).toString("hex").toUpperCase().replace(/[^A-Z2-7]/g, "A").slice(0, 32);

fs.mkdirSync(DIR, { recursive: true });
const report = { startedAt: new Date().toISOString(), passwordLength: PASSWORD.length, rounds: [] };

function run(cmd, cmdArgs, env, logName) {
  return new Promise((resolve) => {
    const child = spawn(cmd, cmdArgs, { cwd: ROOT, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("close", (code) => {
      const log = path.join(DIR, `${logName}.log`);
      fs.writeFileSync(log, out);
      resolve({ code: code ?? 1, tail: out.trim().split("\n").slice(-4).join(" | "), log });
    });
  });
}

async function waitFor(port, timeoutMs = 45_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(1500) });
      if (r.status === 200) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

async function startServer(port, totpOn, logName) {
  fs.rmSync(path.join(ROOT, ".data", "rl"), { recursive: true, force: true });
  const env = {
    ...process.env,
    PORT: String(port),
    ADMIN_PASSWORD_HASH: PASSWORD_HASH,
    ADMIN_SESSION_SECRET: SESSION_SECRET,
    ADMIN_TOTP_SECRET: totpOn ? TOTP_SECRET : "",
    ADMIN_SESSION_EPOCH: "0",
    RESEND_API_KEY: "",
    GROQ_API_KEY: "",
    GROQ_API_KEY_2: "",
    GROQ_API_KEYS: "",
    OPENROUTER_API_KEY: "",
    AI_GATEWAY_API_KEY: "",
    BLOB_READ_WRITE_TOKEN: "",
    BLOB_STORE_ID: "",
    NEXT_PUBLIC_CANONICAL_HOST: "",
  };
  const log = fs.openSync(path.join(DIR, `${logName}.log`), "w");
  const child = spawn("pnpm", ["start"], { cwd: ROOT, env, detached: true, stdio: ["ignore", log, log] });
  const ok = await waitFor(port);
  if (!ok) {
    stopServer(child);
    throw new Error(`server on ${port} did not become healthy`);
  }
  return child;
}

function stopServer(child) {
  if (!child) return;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    try { child.kill("SIGTERM"); } catch {}
  }
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline && child.exitCode === null) {
    try { process.kill(-child.pid, 0); } catch { return; }
    // busy-wait briefly; the process usually exits in <1s
    const end = Date.now() + 100;
    while (Date.now() < end) {}
  }
  try { process.kill(-child.pid, "SIGKILL"); } catch {}
}

const line = (s) => console.log(s);
line(`\n\x1b[1mGauntlet\x1b[0m  ${ROUNDS} round(s)${QUICK ? ", no heavy" : ""}${EXTREME ? ", escalating to extreme" : ""}`);
line(`\x1b[2mlogs: ${DIR}\x1b[0m\n`);

if (!SKIP_BUILD) {
  line("→ build");
  const b = await run("pnpm", ["build"], {}, "build");
  if (b.code !== 0) {
    line(`\x1b[31mbuild failed\x1b[0m ${b.log}`);
    process.exit(1);
  }
}

line("→ static gate");
const gate = await run("node", ["scripts/security-audit.mjs"], {}, "gate");

let failures = 0;

for (let i = 1; i <= ROUNDS; i += 1) {
  const port = BASE_PORT + i;
  const totpOn = i % 2 === 0;
  const round = { round: i, port, totp: totpOn, steps: [] };
  line(`\n\x1b[1mRound ${i}/${ROUNDS}\x1b[0m  \x1b[2mport ${port}, TOTP ${totpOn ? "on" : "off"}\x1b[0m`);

  let server;
  try {
    server = await startServer(port, totpOn, `round-${i}-server`);
  } catch (e) {
    line(`  \x1b[31mserver failed:\x1b[0m ${e.message}`);
    failures += 1;
    round.steps.push({ name: "server", code: 1, tail: e.message });
    report.rounds.push(round);
    continue;
  }

  const target = `http://127.0.0.1:${port}`;
  const steps = [
    { name: "http", cmd: "node", args: ["scripts/redteam.mjs", "--target", target] },
    {
      name: "browser",
      cmd: "node",
      args: ["scripts/redteam-browser.mjs", "--base", target],
      env: { RT_ADMIN_PASSWORD: PASSWORD, RT_TOTP_SECRET: totpOn ? TOTP_SECRET : "" },
    },
  ];
  if (!QUICK) {
    steps.push({ name: "heavy", cmd: "node", args: ["scripts/redteam-heavy.mjs", "--target", target, "--profile", "hard", "--duration", "8"] });
  }

  for (const step of steps) {
    process.stdout.write(`  ${step.name.padEnd(8)} `);
    const r = await run(step.cmd, step.args, step.env ?? {}, `round-${i}-${step.name}`);
    const ok = r.code === 0;
    if (!ok) failures += 1;
    line(ok ? "\x1b[32m✓\x1b[0m" : `\x1b[31m✗\x1b[0m  ${r.tail}`);
    round.steps.push({ name: step.name, code: r.code, tail: r.tail, log: path.relative(ROOT, r.log) });
  }

  stopServer(server);
  await new Promise((r) => setTimeout(r, 800));
  report.rounds.push(round);
}

if (EXTREME) {
  const port = BASE_PORT + ROUNDS + 1;
  line(`\n\x1b[1mExtreme\x1b[0m  \x1b[2mport ${port}\x1b[0m`);
  let server;
  try {
    server = await startServer(port, false, "extreme-server");
    const r = await run(
      "node",
      ["scripts/redteam-heavy.mjs", "--target", `http://127.0.0.1:${port}`, "--profile", "extreme"],
      {},
      "extreme-heavy",
    );
    const ok = r.code === 0;
    if (!ok) failures += 1;
    line(ok ? "  \x1b[32m✓ extreme\x1b[0m" : `  \x1b[31m✗ extreme\x1b[0m  ${r.tail}`);
    report.extreme = { code: r.code, tail: r.tail };
    stopServer(server);
  } catch (e) {
    failures += 1;
    line(`  \x1b[31mextreme failed:\x1b[0m ${e.message}`);
    report.extreme = { code: 1, tail: e.message };
    stopServer(server);
  }
}

report.finishedAt = new Date().toISOString();
report.failures = failures;
report.gate = { code: gate.code, tail: gate.tail };
fs.writeFileSync(path.join(DIR, "report.json"), JSON.stringify(report, null, 2));

line(`\n\x1b[1mSummary\x1b[0m`);
line(`  static gate: ${gate.code === 0 ? "\x1b[32mpass\x1b[0m" : "\x1b[31mfail\x1b[0m"}`);
for (const r of report.rounds) {
  const bad = r.steps.filter((s) => s.code !== 0).map((s) => s.name);
  line(`  round ${r.round} (TOTP ${r.totp ? "on" : "off"}): ${bad.length ? `\x1b[31m${bad.join(", ")} failed\x1b[0m` : "\x1b[32mall pass\x1b[0m"}`);
}
if (report.extreme) line(`  extreme: ${report.extreme.code === 0 ? "\x1b[32mpass\x1b[0m" : "\x1b[31mfail\x1b[0m"}`);
line(`  report: ${path.relative(ROOT, path.join(DIR, "report.json"))}`);
line(failures ? `\n\x1b[31m${failures} failing step(s).\x1b[0m\n` : `\n\x1b[32mGauntlet complete: no failing steps.\x1b[0m\n`);
process.exit(failures ? 1 : 0);
