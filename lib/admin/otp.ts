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
 *   - 10 minute expiry, single use, and it is invalidated when used
 *   - only the HMAC of the code is stored, never the digits
 *   - 5 wrong tries locks the challenge, so 1-in-a-million becomes 1-in-200k with a lockout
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
  used?: boolean;
};

function secret() {
  const value = process.env.ADMIN_SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("Owner session secret is missing");
  return value;
}

const hash = (id: string, code: string) =>
  crypto.createHmac("sha256", secret()).update(`${id}:${code}`).digest("hex");

export const recipient = () => process.env.OWNER_EMAIL?.trim() || "info@butterfliesatwork.co.za";

/** Mask an address for on-screen hints: j***@example.com */
export function maskEmail(address: string) {
  const [name, domain] = address.split("@");
  if (!domain) return address;
  return `${name.slice(0, 1)}${"*".repeat(Math.max(2, name.length - 1))}@${domain}`;
}

async function readChallenge() {
  const stored = await (await store()).readVersion(KEY);
  if (!stored) return null;
  return { record: JSON.parse(stored.value) as Challenge, version: stored.version };
}

export async function issueOtp(previousId?: string) {
  const s = await store();
  const id = crypto.randomBytes(18).toString("base64url");
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  const record: Challenge = { id, hash: hash(id, code), expiresAt: Date.now() + TTL_MS, tries: 0 };

  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await readChallenge();
    if (previousId && (!current || current.record.id !== previousId || current.record.used ||
      current.record.tries >= MAX_TRIES || Date.now() >= current.record.expiresAt)) return null;
    if (await s.compareAndSet(KEY, current?.version ?? null, JSON.stringify(record))) return { id, code };
  }
  return null;
}

export type OtpResult = "ok" | "bad" | "expired" | "locked";

export async function consumeOtp(id: string, code: string): Promise<OtpResult> {
  const s = await store();
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await readChallenge();
    if (!current) return "expired";
    const { record, version } = current;
    if (record.id !== id || record.used || Date.now() >= record.expiresAt) return "expired";
    if (record.tries >= MAX_TRIES) return "locked";

    const expected = Buffer.from(record.hash, "hex");
    const actual = Buffer.from(hash(id, code), "hex");
    const matched = expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
    if (matched) {
      record.used = true;
      record.hash = "";
    } else {
      record.tries += 1;
    }
    if (await s.compareAndSet(KEY, version, JSON.stringify(record))) {
      return matched ? "ok" : record.tries >= MAX_TRIES ? "locked" : "bad";
    }
  }
  return "expired";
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
