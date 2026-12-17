import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { effectivePasswordHash, readCredentials } from "@/lib/admin/credentials";

/**
 * Admin sessions.
 *
 * There is no user table: the owner has one password. We store only a scrypt hash of it
 * (ADMIN_PASSWORD_HASH) plus a signing secret (ADMIN_SESSION_SECRET), both set by
 * `pnpm secrets` - never committed, never rendered into a page.
 *
 * The cookie holds "expiry.fingerprint.signature". The signature is HMAC-SHA256 over
 * expiry+fingerprint, so it cannot be forged or extended without the secret. The fingerprint
 * is derived from the password hash, the signing secret and an optional epoch, so changing
 * the password (or bumping ADMIN_SESSION_EPOCH) invalidates every existing session — the
 * only cheap way to revoke a stolen cookie on a single-owner site.
 */

// __Host- forbids a parent domain from setting/overwriting the cookie and requires
// Secure + Path=/, which is exactly what a single-owner session wants. Dev stays plain
// so http://localhost still works.
const COOKIE = process.env.NODE_ENV === "production" ? "__Host-baw_admin" : "baw_admin";
const MAX_AGE_S = 60 * 60 * 12; // 12 hours, then log in again

const scrypt = (password: string, salt: Buffer, len = 64) =>
  new Promise<Buffer>((resolve, reject) =>
    crypto.scrypt(password.normalize("NFKC"), salt, len, { N: 16384, r: 8, p: 1 }, (err, key) => (err ? reject(err) : resolve(key))),
  );

/** Returns "scrypt:<saltHex>:<hashHex>" - a one-way value that is safe to put in an env var.
 *  Colons, not dollar signs: dotenv-expand treats `$word` as a variable and silently empties it. */
export async function hashPassword(password: string) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt);
  return `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string | undefined) {
  if (!stored) return false;
  // "scrypt:salt:hash" is current; "scrypt$salt$hash" is the older shape, still accepted.
  const parts = stored.includes("$") ? stored.split("$") : stored.split(":");
  const [scheme, saltHex, hashHex] = parts;
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  if (expected.length === 0) return false;
  const actual = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

/** Async form: the owner may have rotated the password from the dashboard. */
export async function adminReady() {
  const hash = await effectivePasswordHash().catch(() => undefined);
  return Boolean(hash) && (process.env.ADMIN_SESSION_SECRET ?? "").length >= 32;
}

/** Verify a sign-in attempt against the effective credential (dashboard override or env). */
export async function verifyAdminPassword(password: string) {
  return verifyPassword(password, await effectivePasswordHash().catch(() => undefined));
}

/** Short, non-reversible token binding a session to this deployment's credentials. */
async function fingerprint() {
  const creds = await readCredentials();
  const hash = creds.passwordHash ?? process.env.ADMIN_PASSWORD_HASH ?? "";
  return crypto
    .createHash("sha256")
    .update(`${hash}|${process.env.ADMIN_SESSION_SECRET ?? ""}|${process.env.ADMIN_SESSION_EPOCH ?? "0"}|${creds.epoch}`)
    .digest("base64url")
    .slice(0, 22);
}

function sign(payload: string) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) return "";
  return crypto.createHmac("sha256", secret).update(payload).digest("base64url");
}

export async function createSession() {
  const expires = String(Date.now() + MAX_AGE_S * 1000);
  const payload = `${expires}.${await fingerprint()}`;
  const jar = await cookies();
  jar.set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_S,
    priority: "high",
  });
}

export async function destroySession() {
  // Must mirror createSession: a `__Host-` cookie can only be replaced or cleared by a
  // Set-Cookie that also carries Secure and Path=/. Next's plain delete() omits Secure, so
  // browsers reject it and the session survives — which is exactly what "Sign out" did.
  const jar = await cookies();
  jar.set(COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
    priority: "high",
  });
}

/** True only for a cookie this server signed and that hasn't expired. */
export async function isSignedIn() {
  if (!(await adminReady())) return false;
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return false;
  const [expires, print, signature] = raw.split(".");
  if (!/^\d{13}$/.test(expires ?? "") || !/^[\w-]{22}$/.test(print ?? "") || !/^[\w-]{43}$/.test(signature ?? "")) return false;
  const expected = sign(`${expires}.${print}`);
  if (expected.length !== signature.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return false;
  // A password change, a rotated secret or a bumped epoch revokes every old cookie.
  const current = await fingerprint();
  if (print.length !== current.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(print), Buffer.from(current))) return false;
  return Number(expires) > Date.now();
}

/* ------------------------------------------------- email one-time codes */

const OTP_COOKIE = process.env.NODE_ENV === "production" ? "__Host-baw_otp" : "baw_otp";
const OTP_TTL_S = 10 * 60;

/** Remember which pending challenge belongs to this browser. Signed, so it cannot be swapped. */
export async function setOtpChallenge(id: string) {
  const jar = await cookies();
  jar.set(OTP_COOKIE, `${id}.${sign(`otp:${id}:${await fingerprint()}`)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: OTP_TTL_S,
    priority: "high",
  });
}

export async function getOtpChallenge(): Promise<string | null> {
  if (!(await adminReady())) return null;
  const raw = (await cookies()).get(OTP_COOKIE)?.value;
  if (!raw) return null;
  const dot = raw.lastIndexOf(".");
  if (dot < 1) return null;
  const id = raw.slice(0, dot);
  const signature = raw.slice(dot + 1);
  if (!/^[\w-]{24}$/.test(id) || !/^[\w-]{43}$/.test(signature)) return null;
  const expected = sign(`otp:${id}:${await fingerprint()}`);
  if (expected.length !== signature.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return null;
  return id;
}

export async function clearOtpChallenge() {
  const jar = await cookies();
  jar.set(OTP_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
    priority: "high",
  });
}
