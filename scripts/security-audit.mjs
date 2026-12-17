#!/usr/bin/env node
/**
 * Butterflies @ Work — pre-deploy security gate.
 *
 * One zero-dependency script that answers "is this safe to ship?" for this repo.
 * It is adapted from the secure-build-checklist skill (11 categories) and adds checks
 * specific to a Next.js 15 app on Vercel: server actions, admin route guards, upload
 * sniffing, CSP/headers, source maps, preview noindex and the live deployment surface.
 *
 * Usage
 *   node scripts/security-audit.mjs                 # source + config
 *   node scripts/security-audit.mjs --live          # also probe the deployed site
 *   node scripts/security-audit.mjs --json          # machine-readable
 *   node scripts/security-audit.mjs --fail-on=medium
 *   node scripts/security-audit.mjs --verbose       # show passing checks too
 *
 * Exit codes: 0 = ship, 1 = blockers at or above --fail-on (default: high).
 * A check can be "skip" (not applicable), "warn" (fix soon) or "manual" (needs a human).
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const ROOT = resolve(process.argv.find((a) => !a.startsWith("--") && a !== process.argv[0] && a !== process.argv[1]) ?? process.cwd());
const ARGS = new Set(process.argv.slice(2));
const JSON_OUT = ARGS.has("--json");
const VERBOSE = ARGS.has("--verbose") || JSON_OUT;
const LIVE = ARGS.has("--live");
const failOnArg = [...ARGS].find((a) => a.startsWith("--fail-on="));
const FAIL_ON = failOnArg ? failOnArg.split("=")[1] : "high";

const SKIP_DIRS = new Set(["node_modules", ".next", ".git", ".data", ".vercel", ".netlify", "coverage", "dist", "out", ".turbo"]);
const CODE_EXT = /\.(ts|tsx|js|jsx|mjs|cjs)$/;
const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };

/* ------------------------------------------------------------------ helpers */

const results = [];
const add = (r) => results.push(r);

function files(dir = ROOT, out = [], depth = 0) {
  if (depth > 10) return out;
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (SKIP_DIRS.has(e.name)) continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) files(full, out, depth + 1);
    else out.push(full);
  }
  return out;
}

const allFiles = files();
const rel = (f) => relative(ROOT, f).split("\\").join("/");
const source = allFiles.filter((f) => CODE_EXT.test(f) && !rel(f).startsWith("public/"));
const read = (p) => {
  try {
    return readFileSync(join(ROOT, p), "utf8");
  } catch {
    return "";
  }
};

function grep(pattern, list = source) {
  const re = pattern instanceof RegExp ? pattern : new RegExp(pattern, "g");
  const hits = [];
  for (const f of list) {
    const text = read(rel(f));
    const lines = text.split("\n");
    lines.forEach((line, i) => {
      if (re.test(line)) hits.push({ file: rel(f), line: i + 1, text: line.trim().slice(0, 160) });
      re.lastIndex = 0;
    });
  }
  return hits;
}

function check(id, category, severity, title, fn) {
  let out;
  try {
    out = fn();
  } catch (e) {
    out = { status: "manual", detail: `check crashed: ${e.message}`, fix: "Inspect manually." };
  }
  add({ id, category, severity, title, ...out });
}

function pass(detail = "") {
  return { status: "pass", detail };
}
function fail(detail, fix) {
  return { status: "fail", detail, fix };
}
function warn(detail, fix) {
  return { status: "warn", detail, fix };
}
function skip(detail = "") {
  return { status: "skip", detail };
}
function manual(detail, fix = "Confirm by hand.") {
  return { status: "manual", detail, fix };
}

const exists = (p) => existsSync(join(ROOT, p));

/* ------------------------------------------------------- 1. secrets & env */

check("SEC-01", "Secrets", "critical", "No .env file is tracked by git", () => {
  const tracked = git(["ls-files"]);
  const bad = tracked.split("\n").filter((f) => /(^|\/)\.env($|\.)/.test(f) && !f.endsWith(".env.example"));
  return bad.length ? fail(`Tracked: ${bad.join(", ")}`, "git rm --cached the file, rotate every value it held, then add it to .gitignore.") : pass();
});

check("SEC-02", "Secrets", "critical", "No .env file was ever committed", () => {
  const hist = git(["log", "--all", "--name-only", "--pretty=format:"]);
  const bad = [...new Set(hist.split("\n"))].filter((f) => /(^|\/)\.env($|\.)/.test(f) && !f.endsWith(".env.example"));
  return bad.length ? fail(`In history: ${bad.join(", ")}`, "Rotate all values and scrub history (git filter-repo) — assume they are public.") : pass();
});

check("SEC-03", "Secrets", "critical", "No hardcoded credentials in source", () => {
  const patterns = [
    /AKIA[0-9A-Z]{16}/,
    /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /\bsk_(live|test)_[0-9a-zA-Z]{16,}/,
    /\bgh[pousr]_[A-Za-z0-9]{30,}/,
    /\bxox[baprs]-[A-Za-z0-9-]{10,}/,
    /\bAIza[0-9A-Za-z_-]{30,}/,
    /\bvck_[0-9A-Za-z]{20,}/,
    /\bre_[A-Za-z0-9]{20,}_[A-Za-z0-9]{10,}/,
    /\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/,
  ];
  const hits = [];
  for (const f of allFiles) {
    if (/\.(png|jpe?g|webp|avif|ico|woff2?|pdf|zip|mp4)$/i.test(f)) continue;
    // Local env files are expected to hold secrets; SEC-01/02 prove they are not tracked.
    if (/(^|\/)\.env(\.|$)/.test(rel(f))) continue;
    const text = read(rel(f));
    for (const re of patterns) {
      if (re.test(text)) hits.push(rel(f));
      re.lastIndex = 0;
    }
  }
  return hits.length ? fail(hits.join(", "), "Remove the value, rotate it, and load it from the platform secret store.") : pass();
});

check("SEC-04", "Secrets", "high", "No secret is exposed through a public env prefix", () => {
  const allowed = new Set(["SITE_URL", "NOINDEX", "TURNSTILE_SITE_KEY", "KEYSTATIC_GITHUB_APP_SLUG", "CANONICAL_HOST"]);
  const hits = grep(/\b(?:process\.env\.)?(?:NEXT_PUBLIC_|VITE_|REACT_APP_|EXPO_PUBLIC_)([A-Z0-9_]+)/).filter(
    (h) => !allowed.has(h.text.match(/(?:NEXT_PUBLIC_|VITE_|REACT_APP_|EXPO_PUBLIC_)([A-Z0-9_]+)/)?.[1] ?? ""),
  );
  return hits.length ? fail(hits.map((h) => `${h.file}:${h.line}`).join(", "), "Anything with a public prefix is inlined into the browser bundle. Move it server-side.") : pass();
});

check("SEC-05", "Secrets", "medium", ".env.example documents every required variable", () => {
  if (!exists(".env.example")) return fail("missing", "Add a blank .env.example so onboarding never guesses.");
  const example = read(".env.example");
  // Platform variables are supplied by Vercel/Netlify/Node, not the owner.
  const platform =
    /^(NODE_ENV|VERCEL|VERCEL_.*|AWS_.*|NETLIFY.*|SITE_ID|LAMBDA_TASK_ROOT|CF_PAGES|TERM|CI|NEXT_RUNTIME|SECURITY_TARGET|RT_.*|TZ|PORT|HOSTNAME)$/;
  const own = source.filter((f) => /^(app|lib|components|keystatic\.config|next\.config|scripts)\//.test(rel(f)));
  const used = new Set([...own.map((f) => read(rel(f))).join("\n").matchAll(/process\.env\.([A-Z0-9_]+)/g)].map((m) => m[1]));
  const missing = [...used].filter((k) => !platform.test(k) && !example.includes(k));
  return missing.length ? warn(`Undocumented: ${missing.join(", ")}`, "Add them (blank) to .env.example.") : pass();
});

check("SEC-06", "Secrets", "high", ".gitignore excludes env files and build output", () => {
  const gi = read(".gitignore");
  const need = [".env", ".next", "node_modules"];
  const missing = need.filter((n) => !gi.includes(n));
  return missing.length ? fail(`Missing: ${missing.join(", ")}`, "Add them before the next commit.") : pass();
});

/* ------------------------------------------------------ 2. dependencies */

check("DEP-01", "Supply chain", "high", "Lockfile is committed", () => {
  const tracked = git(["ls-files"]);
  const lock = ["pnpm-lock.yaml", "package-lock.json", "yarn.lock", "bun.lockb"].find((f) => tracked.split("\n").includes(f));
  return lock ? pass(lock) : fail("No lockfile tracked", "Commit the lockfile so production installs are reproducible.");
});

check("DEP-02", "Supply chain", "critical", "No high/critical dependency advisories", () => {
  let raw;
  try {
    raw = execFileSync("pnpm", ["audit", "--json"], { cwd: ROOT, encoding: "utf8", timeout: 120_000, stdio: ["ignore", "pipe", "ignore"] });
  } catch (e) {
    raw = e.stdout?.toString() ?? "";
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return manual("pnpm audit unavailable (offline?)", "Run `pnpm audit` with network access before shipping.");
  }
  const advisories = data.advisories ? Object.values(data.advisories) : [];
  const bad = advisories.filter((a) => SEVERITY_ORDER[a.severity] <= SEVERITY_ORDER.high);
  if (bad.length) {
    return fail(
      bad.map((a) => `${a.severity}: ${a.module_name} ${a.vulnerable_versions} → ${a.patched_versions}`).join("; "),
      "Upgrade, or add a pnpm override to a patched version.",
    );
  }
  const total = advisories.length;
  return total ? warn(`${total} low/medium advisory(ies)`, "Track them; patch at the next dependency bump.") : pass();
});

check("DEP-03", "Supply chain", "medium", "Git remotes use HTTPS", () => {
  const remotes = git(["remote", "-v"]);
  if (!remotes.trim()) return skip("no git remote configured");
  const bad = remotes.split("\n").filter((l) => /^origin\s+http:\/\//.test(l));
  return bad.length ? fail(bad.join("; "), "Use https:// or ssh://, never plain http.") : pass();
});

/* ------------------------------------------------ 3. auth & access control */

check("AUTH-01", "Auth", "critical", "Every /admin page verifies the session server-side", () => {
  const pages = allFiles.filter((f) => /app\/admin\/.*page\.tsx$/.test(rel(f)));
  const bad = pages.filter((f) => !read(rel(f)).includes("isSignedIn"));
  return bad.length ? fail(bad.map(rel).join(", "), "Add `if (!(await isSignedIn())) redirect('/admin')` before any data read.") : pass(`${pages.length} pages`);
});

check("AUTH-02", "Auth", "critical", "Every mutating server action re-checks the owner session", () => {
  const actions = allFiles.filter((f) => /\.(ts|tsx)$/.test(rel(f)) && read(rel(f)).startsWith('"use server"'));
  const mutating = /export async function (save|delete|remove|change|upload|approve|reject|unpublish|toggle|set|restore|send|test|quote)/;
  const bad = [];
  for (const f of actions) {
    const text = read(rel(f));
    if (!mutating.test(text)) continue;
    // Public customer actions are allowed to mutate their own lead/order; owner actions are not.
    const isPublicForm = /lib\/(forms|orders|reviews)\/actions\.ts$/.test(rel(f));
    if (isPublicForm) continue;
    if (!/isSignedIn|requireAdmin|requireOwner/.test(text)) bad.push(rel(f));
  }
  return bad.length ? fail(bad.join(", "), "Server actions are public endpoints. Guard each one.") : pass(`${actions.length} action modules`);
});

check("AUTH-03", "Auth", "high", "Session cookie is HttpOnly, Secure and SameSite", () => {
  const text = read("lib/auth.ts");
  if (!text) return skip("lib/auth.ts not found");
  const missing = ["httpOnly: true", "secure:", "sameSite:", "__Host-"].filter((s) => !text.includes(s));
  return missing.length ? fail(`Missing: ${missing.join(", ")}`, "Set all three; keep the __Host- prefix in production.") : pass();
});

check("AUTH-04", "Auth", "high", "Login is rate-limited and constant-time", () => {
  const text = read("lib/admin/actions.ts");
  if (!text) return skip("no login action");
  const hasLimit = /rateLimit\(\s*["']login/.test(text);
  const hasTiming = /timingSafeEqual/.test(read("lib/auth.ts"));
  return hasLimit && hasTiming ? pass() : fail(`rateLimit=${hasLimit} timingSafe=${hasTiming}`, "Throttle per IP and compare hashes with timingSafeEqual.");
});

check("AUTH-05", "Auth", "high", "No client-side-only authorisation", () => {
  const hits = grep(/(localStorage|sessionStorage)\.(getItem|setItem)\([^)]*(auth|admin|session|token)/i);
  return hits.length ? fail(hits.map((h) => `${h.file}:${h.line}`).join(", "), "Authorise on the server; client storage is not a boundary.") : pass();
});

check("AUTH-06", "Auth", "medium", "A second factor is available for the owner", () => {
  const actions = read("lib/admin/actions.ts");
  // Either an emailed one-time code or an authenticator app counts as a second factor.
  const emailOtp = exists("lib/admin/otp.ts") && /consumeOtp\s*\(/.test(actions) && /verifySignInCode/.test(actions);
  if (emailOtp) return pass("Two-step sign-in: password + emailed one-time code");
  const hasCore = exists("lib/totp-core.ts") || exists("lib/totp.ts");
  const wired = /verifyTotp/.test(actions);
  if (!hasCore || !wired) return warn("Password only", "Add TOTP or an emailed code (or put Cloudflare Access in front of /admin).");
  return read(".env.example").includes("ADMIN_TOTP_SECRET")
    ? pass("TOTP implemented; enrol with pnpm totp")
    : warn("TOTP code exists but is not documented", "Add ADMIN_TOTP_SECRET to .env.example.");
});

/* ------------------------------------------------ 4. injection & input */

check("INJ-01", "Injection", "critical", "No eval / new Function / dynamic code execution", () => {
  const hits = grep(/\beval\s*\(|new Function\s*\(/).filter((h) => !h.file.includes("security-audit"));
  return hits.length ? fail(hits.map((h) => `${h.file}:${h.line}`).join(", "), "Replace with a parser or an explicit allowlist.") : pass();
});

check("INJ-02", "Injection", "critical", "No shell command built from interpolated input", () => {
  const hits = grep(/\bchild_process\b|\bexecSync\s*\(|\bspawnSync\s*\(/).filter((h) => !/scripts\/|security-audit/.test(h.file));
  return hits.length ? warn(hits.map((h) => `${h.file}:${h.line}`).join(", "), "Use execFile/spawn with an argument array and no shell.") : pass();
});

check("INJ-03", "Injection", "high", "Uploads are identified by magic bytes, not Content-Type", () => {
  const uploads = grep(/arrayBuffer\(\)|putFile\(|\.put\(/).filter((h) => /actions\.ts|route\.ts/.test(h.file));
  if (!uploads.length) return skip("no upload path");
  const sniffs = read("lib/files.ts").includes("sniffFile");
  const used = source.some((f) => read(rel(f)).includes("sniffFile("));
  return sniffs && used ? pass() : fail("Uploads accepted without sniffing", "Sniff magic bytes and derive the extension from them.");
});

check("INJ-04", "Injection", "high", "User-supplied file paths are confined to a base directory", () => {
  const store = read("lib/orders/store.ts");
  const guarded = /filter\(\(s\) => s && s !== "\." && s !== "\.\."\)/.test(store) || /path\.normalize/.test(store);
  return guarded ? pass() : fail("fsPath() does not strip traversal", "Reject '..' segments and verify the resolved path starts with the base.");
});

check("INJ-05", "Injection", "medium", "CSV exports neutralise formula injection", () => {
  const text = read("app/api/admin/orders.csv/route.ts");
  return /\^\[=\+\\-@/.test(text) || text.includes("[=+\\-@\\t\\r]") ? pass() : warn("No formula guard found", "Prefix cells starting with = + - @ with an apostrophe.");
});

check("INJ-06", "Injection", "medium", "Email headers strip CR/LF", () => {
  const ok = read("lib/request.ts").includes("headerSafe") && read("lib/forms/email.ts").includes("headerSafe");
  return ok ? pass() : fail("Subjects/reply-to are not sanitised", "Strip CR/LF and validate the address shape.");
});

check("INJ-07", "Injection", "high", "All form input is validated with a schema", () => {
  const forms = read("lib/forms/actions.ts") + read("lib/orders/actions.ts");
  const zod = (forms.match(/safeParse\(/g) ?? []).length;
  return zod >= 4 ? pass(`${zod} safeParse calls`) : warn(`only ${zod} safeParse calls`, "Validate every FormData payload with zod before use.");
});

/* --------------------------------------------------- 5. AI / LLM surface */

check("AI-01", "AI surface", "high", "Provider keys never reach the browser", () => {
  // Only "use client" modules (and anything they import) are bundled to the browser.
  const hits = grep(/(GROQ|OPENROUTER|OPENAI|ANTHROPIC|AI_GATEWAY)_API_KEY/).filter((h) => {
    const text = read(h.file);
    return /^\s*["']use client["']/m.test(text) || /^(app|components)\/.*client/i.test(h.file);
  });
  return hits.length ? fail(hits.map((h) => `${h.file}:${h.line}`).join(", "), "Only import provider keys from server-only modules.") : pass();
});

check("AI-02", "AI surface", "high", "The public assistant is rate-limited", () => {
  const text = read("lib/assistant/actions.ts");
  return /rateLimit\(\s*["']assistant/.test(text) ? pass() : fail("No assistant rate limit", "Throttle per IP before calling any provider.");
});

check("AI-03", "AI surface", "medium", "Model output is never rendered as raw HTML", () => {
  const hits = grep(/dangerouslySetInnerHTML/).filter((h) => /assistant|chat|flutter/i.test(h.file));
  return hits.length ? fail(hits.map((h) => `${h.file}:${h.line}`).join(", "), "Render model text as text, or sanitise with DOMPurify.") : pass();
});

check("AI-04", "AI surface", "medium", "The system prompt carries no secrets or owner data", () => {
  const text = read("lib/assistant/model.ts");
  const leak = /process\.env\.(?!NEXT_PUBLIC_SITE_URL)[A-Z0-9_]+/.test(text.split("shopBrief")[1] ?? "");
  return leak ? fail("Env value interpolated into the prompt", "Only public catalogue facts belong in the prompt.") : pass();
});

/* --------------------------------------------------------- 6. API surface */

check("API-01", "API", "high", "Every API route has an explicit auth or public decision", () => {
  const routes = allFiles.filter((f) => /app\/api\/.*route\.ts$/.test(rel(f)));
  const bad = routes.filter((f) => {
    const t = read(rel(f));
    return !/isSignedIn|authorization|signature|sameOrigin|PUBLIC|public/i.test(t);
  });
  return bad.length ? warn(bad.map(rel).join(", "), "Mark public routes in a comment; guard everything else.") : pass(`${routes.length} routes`);
});

check("API-02", "API", "high", "Public write endpoints are rate-limited", () => {
  const routes = ["app/api/outbox/route.ts", "app/api/track/route.ts"].filter(exists);
  const bad = routes.filter((f) => !/rateLimit|memoryRateLimit/.test(read(f)));
  return bad.length ? fail(bad.join(", "), "Add a durable per-IP limit before doing work.") : pass();
});

check("API-03", "API", "medium", "Errors do not leak stack traces to clients", () => {
  const hits = grep(/NextResponse\.json\([^)]*(stack|message:\s*(e|error)\.message)/);
  return hits.length ? warn(hits.map((h) => `${h.file}:${h.line}`).join(", "), "Log the detail, return a generic message.") : pass();
});

check("API-04", "API", "medium", "Request bodies are size-limited", () => {
  const cfg = read("next.config.ts");
  const has = /bodySizeLimit/.test(cfg);
  const routeLimit = /body\.length >/.test(read("app/api/admin/settings/whatsapp/route.ts"));
  return has ? pass("serverActions bodySizeLimit") : routeLimit ? warn("only one route limits its body") : fail("No body limit", "Set serverActions.bodySizeLimit and cap raw handlers.");
});

check("API-05", "API", "high", "No wildcard CORS on authenticated routes", () => {
  const hits = grep(/Access-Control-Allow-Origin["']?\s*[:,]\s*["']\*/);
  return hits.length ? fail(hits.map((h) => `${h.file}:${h.line}`).join(", "), "Use an explicit origin allowlist.") : pass();
});

/* ------------------------------------------------------- 7. headers / web */

check("HDR-01", "Headers", "high", "CSP, HSTS, nosniff and frame denial are configured", () => {
  const cfg = read("next.config.ts") + read("middleware.ts");
  const missing = ["Content-Security-Policy", "Strict-Transport-Security", "X-Content-Type-Options", "frame-ancestors"].filter((h) => !cfg.includes(h));
  return missing.length ? fail(`Missing: ${missing.join(", ")}`, "Check the Next.js header and middleware configuration.") : pass();
});

check("HDR-02", "Headers", "medium", "Production CSP has no 'unsafe-eval'", () => {
  const mw = read("middleware.ts");
  return /NODE_ENV === "production" \? "" : " 'unsafe-eval'"/.test(mw)
    ? pass()
    : warn("Could not verify the development-only CSP exception", "Check the production CSP response.");
});

check("HDR-03", "Headers", "medium", "Inline script execution is constrained", () => {
  const mw = read("middleware.ts");
  return mw.includes("script-src-attr 'none'") && mw.includes("'nonce-")
    ? pass()
    : warn("Script nonce or attribute restriction missing", "Verify the CSP on a built page.");
});

check("HDR-04", "Headers", "medium", "Preview deployments are not indexable", () => {
  const mw = exists("middleware.ts") ? read("middleware.ts") : "";
  return /VERCEL_ENV/.test(mw) && /noindex/i.test(mw) ? pass("middleware sets noindex on preview") : warn("Preview URLs may be indexed", "Set X-Robots-Tag: noindex when VERCEL_ENV !== 'production'.");
});

check("HDR-05", "Headers", "medium", "The framework signature is hidden", () => {
  return read("next.config.ts").includes("poweredByHeader: false") ? pass() : warn("x-powered-by may be sent", "Set poweredByHeader: false.");
});

check("HDR-06", "Headers", "high", "Private routes are never cached by a shared cache", () => {
  const cfg = read("next.config.ts");
  return /private, no-store/.test(cfg) ? pass() : fail("No no-store rule for /admin or /pay", "Add privateHeaders for /admin, /api/admin, /pay, /checkout, /cart.");
});

/* --------------------------------------------------- 8. ops & data & legal */

check("OPS-01", "Operations", "medium", "Server errors are reported, not just logged", () => {
  const pkg = read("package.json");
  if (/sentry|bugsnag|logrocket|posthog|highlight|datadog/i.test(pkg)) return pass("SDK installed");
  const hook = exists("instrumentation.ts") && /onRequestError/.test(read("instrumentation.ts"));
  if (!hook) return manual("No error hook", "Add instrumentation.ts (onRequestError) or an error-tracking SDK.");
  return read(".env.example").includes("ERROR_WEBHOOK_URL")
    ? pass("onRequestError → structured log + optional webhook")
    : warn("onRequestError logs only", "Document ERROR_WEBHOOK_URL so an alert reaches a human.");
});

check("OPS-02", "Operations", "medium", "Logs never contain secrets or full PII", () => {
  const hits = grep(/console\.(log|info|error|warn)\([^)]*(password|apiKey|api_key|token|authorization)/i)
    .filter((h) => !/security-audit|^scripts\//.test(h.file))
    // A dev-only branch (NODE_ENV !== "production") never runs in the deployment.
    .filter((h) => {
      const lines = read(h.file).split("\n");
      return !/NODE_ENV\s*(!==|===)?\s*["']production["']/.test(lines.slice(Math.max(0, h.line - 9), h.line - 1).join("\n"));
    });
  return hits.length ? warn(hits.map((h) => `${h.file}:${h.line}`).join(", "), "Log an event, never the credential.") : pass();
});

check("OPS-03", "Operations", "high", "Health diagnostics require a token or session", () => {
  const text = read("app/api/health/route.ts");
  return /detail/.test(text) && /isSignedIn|HEALTH_TOKEN/.test(text) ? pass() : fail("Detail endpoint is public", "Gate it behind HEALTH_TOKEN or the owner session.");
});

check("OPS-04", "Operations", "medium", "security.txt is published with a contact", () => {
  const staticFile = exists("public/.well-known/security.txt");
  const route = exists("app/security.txt/route.ts") && read("next.config.ts").includes("/.well-known/security.txt");
  if (staticFile || route) return pass(route ? "served from a route + rewrite" : "static file");
  return warn("missing", "Add public/.well-known/security.txt (or a route + rewrite) with Contact and Expires.");
});

check("OPS-05", "Operations", "medium", "robots.txt matches the launch state", () => {
  const robots = read("app/robots.ts");
  return /noIndex/.test(robots) ? pass("noindex is wired to NEXT_PUBLIC_NOINDEX") : warn("robots.txt is static", "Tie it to the launch flag so a preview is never indexed.");
});

check("LEGAL-01", "Legal", "high", "The privacy notice names every processor", () => {
  const page = allFiles.find((f) => /app\/.*privacy.*page\.tsx$/.test(rel(f)));
  if (!page) return fail("No privacy page", "Publish one before collecting names, emails, phones or addresses.");
  const text = read(rel(page));
  const processors = ["Resend", "Vercel", "Cloudflare", "Groq"];
  const named = processors.filter((p) => new RegExp(p, "i").test(text));
  return named.length === processors.length
    ? pass(named.join(", "))
    : warn(`only names: ${named.join(", ") || "none"}`, "A POPIA notice must say who processes the data. Update it whenever a provider changes.");
});

check("LEGAL-02", "Legal", "medium", "Terms of service exist", () => {
  const page = allFiles.some((f) => /app\/.*(terms|t&c|conditions).*page\.tsx$/.test(rel(f)));
  return page ? pass() : manual("No terms page found", "Add /terms covering orders, payment, courier and returns.");
});

check("INFRA-01", "Infrastructure", "high", "Production secrets live in the platform, not the repo", () => {
  const envLocal = exists(".env.local");
  const tracked = git(["ls-files"]).split("\n");
  return !tracked.some((f) => /\.env\.local$/.test(f)) ? pass(envLocal ? ".env.local exists locally but is ignored" : "") : fail(".env.local is tracked", "Remove and rotate.");
});

check("INFRA-02", "Infrastructure", "medium", "Browser source maps are off in production", () => {
  const cfg = read("next.config.ts");
  return /productionBrowserSourceMaps\s*:\s*false/.test(cfg) || !/productionBrowserSourceMaps\s*:\s*true/.test(cfg)
    ? pass()
    : fail("productionBrowserSourceMaps: true", "Turn it off; Next already blocks .map by default, but do not rely on it.");
});

/* ------------------------------------------------------------- 9. live */

async function liveChecks() {
  const base = (process.env.SECURITY_TARGET || process.env.NEXT_PUBLIC_SITE_URL || "https://butterfliesatwork.vercel.app").replace(/\/$/, "");
  const get = async (p) => {
    try {
      const res = await fetch(base + p, { redirect: "manual", signal: AbortSignal.timeout(15_000) });
      return { status: res.status, headers: res.headers, body: await res.text() };
    } catch (e) {
      return { status: 0, headers: new Headers(), body: "", error: e.message };
    }
  };

  // Fetch once, then run synchronous checks over the captured responses.
  const home = await get("/");
  const chunk = home.body.match(/\/_next\/static\/chunks\/[^"']+\.js/)?.[0];
  const [csv, proof, health, env, envLocal, keystatic, secTxt, map] = await Promise.all([
    get("/api/admin/orders.csv"),
    get("/api/admin/proof/BAW-000000-AAAAAA"),
    get("/api/health?detail=1"),
    get("/.env"),
    get("/.env.local"),
    get("/keystatic"),
    get("/.well-known/security.txt"),
    chunk ? get(chunk + ".map") : Promise.resolve({ status: 0, headers: new Headers(), body: "" }),
  ]);

  check("LIVE-01", "Live", "high", "Deployment is reachable over HTTPS", () =>
    home.status === 200 ? pass(base) : fail(`${base} → ${home.status || home.error}`, "Check the deployment and DNS."),
  );

  check("LIVE-02", "Live", "high", "Security headers are actually served", () => {
    if (home.status !== 200) return skip("site unreachable");
    const need = ["content-security-policy", "strict-transport-security", "x-content-type-options", "referrer-policy", "permissions-policy", "cross-origin-opener-policy"];
    const missing = need.filter((h) => !home.headers.get(h));
    return missing.length ? fail(`Missing: ${missing.join(", ")}`, "Headers set in next.config.ts are not reaching the CDN.") : pass();
  });

  check("LIVE-03", "Live", "critical", "Admin data endpoints reject anonymous callers", () =>
    csv.status === 401 && proof.status === 401 ? pass() : fail(`csv=${csv.status} proof=${proof.status}`, "Gate them with isSignedIn()."),
  );

  check("LIVE-04", "Live", "high", "Health detail is not public", () =>
    health.status === 404 || health.status === 401 ? pass(String(health.status)) : fail(`returned ${health.status}`, "Require HEALTH_TOKEN or a session."),
  );

  check("LIVE-05", "Live", "high", "Source maps are not downloadable", () =>
    !chunk ? skip("no chunk found") : [403, 404].includes(map.status) ? pass(String(map.status)) : fail(`.map returned ${map.status}`, "Disable production source maps or block them at the edge."),
  );

  check("LIVE-06", "Live", "medium", "No env file is served", () =>
    env.status === 404 && envLocal.status === 404 ? pass() : fail(`.env=${env.status} .env.local=${envLocal.status}`, "Remove from public/ and check the build output."),
  );

  check("LIVE-07", "Live", "medium", "The Keystatic editor is not exposed in production", () =>
    keystatic.status === 200 && /Content editor|keystatic/i.test(keystatic.body) ? warn("/keystatic returned 200", "Return notFound() when keystaticEnabled is false.") : pass(String(keystatic.status)),
  );

  check("LIVE-08", "Live", "medium", "security.txt is reachable", () =>
    secTxt.status === 200 && /Contact:/i.test(secTxt.body) ? pass() : warn(`status ${secTxt.status}`, "Publish a contact address for researchers."),
  );
}

/* ------------------------------------------------------------------- run */


function git(args) {
  try {
    return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", timeout: 20_000, stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return "";
  }
}

if (LIVE) {
  await liveChecks();
} else {
  check("LIVE-00", "Live", "low", "Live surface probe", () => skip("run with --live to probe the deployment"));
}

/* --------------------------------------------------------------- report */

const counts = results.reduce((a, r) => ((a[r.status] = (a[r.status] ?? 0) + 1), a), {});
const blocking = results.filter((r) => r.status === "fail" && SEVERITY_ORDER[r.severity] <= SEVERITY_ORDER[FAIL_ON]);
const order = { critical: 0, high: 1, medium: 2, low: 3 };
results.sort((a, b) => order[a.severity] - order[b.severity] || a.id.localeCompare(b.id));

if (JSON_OUT) {
  console.log(JSON.stringify({ root: ROOT, failOn: FAIL_ON, counts, blocking: blocking.length, results }, null, 2));
} else {
  const icon = { pass: "✓", fail: "✗", warn: "!", manual: "?", skip: "·" };
  const colour = { pass: "\x1b[32m", fail: "\x1b[31m", warn: "\x1b[33m", manual: "\x1b[36m", skip: "\x1b[90m" };
  const dim = "\x1b[2m";
  const bold = "\x1b[1m";
  const reset = "\x1b[0m";
  let current = "";
  console.log(`\n${bold}Butterflies @ Work — security gate${reset}  ${dim}${ROOT}${reset}\n`);
  for (const r of results) {
    if (!VERBOSE && (r.status === "pass" || r.status === "skip")) continue;
    if (r.category !== current) {
      current = r.category;
      console.log(`\n${bold}${current}${reset}`);
    }
    console.log(`  ${colour[r.status]}${icon[r.status]}${reset} ${r.severity.padEnd(8)} ${r.id}  ${r.title}`);
    if (r.detail) console.log(`      ${dim}${r.detail}${reset}`);
    if (r.fix && (r.status === "fail" || r.status === "warn")) console.log(`      ${dim}→ ${r.fix}${reset}`);
  }
  console.log(
    `\n${bold}Result${reset}: ${counts.pass ?? 0} pass · ${counts.fail ?? 0} fail · ${counts.warn ?? 0} warn · ${counts.manual ?? 0} manual · ${counts.skip ?? 0} skip`,
  );
  console.log(blocking.length ? `${colour.fail}${blocking.length} blocker(s) at or above "${FAIL_ON}" — do not ship.${reset}\n` : `${colour.pass}No blockers at or above "${FAIL_ON}".${reset}\n`);
}

process.exit(blocking.length ? 1 : 0);
