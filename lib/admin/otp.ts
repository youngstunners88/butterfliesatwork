import "server-only";
import crypto from "node:crypto";
import { store } from "@/lib/orders/store";
import { sendEmail } from "@/lib/forms/email";

/**
 * Email one-time codes for the owner sign-in.
 *
 * Why email rather than an authenticator app: the owner already has her inbox on her phone, so
 * there is nothing to install and nothing to lose. The code is a real second factor as long as
 * the mailbox is protected — it proves control of `info@butterfliesatwork.co.za` on top of the
 * password.
 *
 * Rules that make a 6-digit code safe here:
 *   - 10 minute expiry, single use, and it is deleted the moment it is used
 *   - only the HMAC of the code is stored, never the digits
 *   - 5 wrong tries destroys the challenge, so 1-in-a-million becomes 1-in-200k with a lockout
 *   - issuing a new code replaces the old one (no parallel valid codes)
 *   - issuing and guessing are both rate-limited per IP by the caller
 */
const KEY = "security/otp.json";
const TTL_MS = 10 * 60 * 1000;
const MAX_TRIES = 5;

type Challenge = {
  id: string;
  hash: string;
  expiresAt: number;
  tries: number;
  createdAt: string;
};

const secret = () => process.env.ADMIN_SESSION_SECRET ?? "insecure-dev-secret";

const hash = (id: string, code: string) =>
  crypto.createHmac("sha256", secret()).update(`${id}:${code}`).digest("hex");

export const recipient = () => process.env.OWNER_EMAIL?.trim() || "info@butterfliesatwork.co.za";

/** Mask an address for on-screen hints: j***@example.com */
export function maskEmail(address: string) {
  const [name, domain] = address.split("@");
  if (!domain) return address;
  return `${name.slice(0, 1)}${"*".repeat(Math.max(2, name.length - 1))}@${domain}`;
}

export async function issueOtp(): Promise<{ id: string; code: string }> {
  const id = crypto.randomBytes(18).toString("base64url");
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  const record: Challenge = {
    id,
    hash: hash(id, code),
    expiresAt: Date.now() + TTL_MS,
    tries: 0,
    createdAt: new Date().toISOString(),
  };
  await (await store()).set(KEY, JSON.stringify(record));
  return { id, code };
}

async function read(): Promise<Challenge | null> {
  try {
    const raw = await (await store()).get(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Challenge;
    if (!parsed?.id || !parsed?.hash) return null;
    return parsed;
  } catch {
    return null;
  }
}

export type OtpResult = "ok" | "bad" | "expired" | "locked";

export async function consumeOtp(id: string, code: string): Promise<OtpResult> {
  const record = await read();
  if (!record || record.id !== id) return "expired";
  if (Date.now() > record.expiresAt) {
    await (await store()).del(KEY).catch(() => {});
    return "expired";
  }
  if (record.tries >= MAX_TRIES) return "locked";

  const expected = Buffer.from(record.hash, "hex");
  const actual = Buffer.from(hash(id, code.trim()), "hex");
  const matched = expected.length === actual.length && crypto.timingSafeEqual(expected, actual);

  if (!matched) {
    record.tries += 1;
    await (await store()).set(KEY, JSON.stringify(record)).catch(() => {});
    return record.tries >= MAX_TRIES ? "locked" : "bad";
  }

  // Single use: burn it before the session is created.
  await (await store()).del(KEY).catch(() => {});
  return "ok";
}

export async function sendOtpEmail(code: string): Promise<boolean> {
  const to = recipient();
  const minutes = Math.round(TTL_MS / 60000);
  return sendEmail({
    to,
    subject: "Your Butterflies @ Work sign-in code",
    html: `
      <div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:480px">
        <p style="margin:0 0 8px;font-size:15px;color:#444">Your Butterflies @ Work sign-in code</p>
        <p style="margin:0 0 16px;font-size:32px;letter-spacing:0.28em;font-weight:700">${code}</p>
        <p style="margin:0 0 8px;font-size:14px;color:#444">It expires in ${minutes} minutes and works once.</p>
        <p style="margin:0;font-size:13px;color:#888">If you did not try to sign in, someone has your password. Change it as soon as you can.</p>
      </div>`,
  });
}
