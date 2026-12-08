import crypto from "node:crypto";

/**
 * RFC 6238 TOTP, no dependencies.
 *
 * Kept separate from lib/totp.ts so it can be unit-tested in plain Node (the server-only
 * package throws outside a React server bundle). Nothing here reads env or touches I/O.
 */
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(bytes: Uint8Array): string {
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

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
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

/** Six digits, 30-second step, SHA-1 — what every authenticator app expects by default. */
export function totp(secret: string, at: number = Date.now(), step = 30, digits = 6): string {
  const key = base32Decode(secret);
  if (key.length === 0) throw new Error("Empty TOTP secret");
  const counter = Math.floor(at / 1000 / step);
  const message = Buffer.alloc(8);
  message.writeUInt32BE(Math.floor(counter / 2 ** 32), 0);
  message.writeUInt32BE(counter % 2 ** 32, 4);
  const hmac = crypto.createHmac("sha1", key).update(message).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3];
  return String(binary % 10 ** digits).padStart(digits, "0");
}

/**
 * Accept the current step and one either side (clock drift, or a code typed just as it
 * rolls over). Comparison is constant-time so a wrong digit cannot be timed out.
 */
export function verifyTotp(secret: string, code: string, at: number = Date.now(), window = 1): boolean {
  const clean = String(code).replace(/[\s-]/g, "");
  if (!/^\d{6}$/.test(clean) || !secret) return false;
  const supplied = Buffer.from(clean);
  let ok = false;
  for (let offset = -window; offset <= window; offset += 1) {
    const candidate = Buffer.from(totp(secret, at + offset * 30_000));
    if (candidate.length === supplied.length && crypto.timingSafeEqual(candidate, supplied)) ok = true;
  }
  return ok;
}

export function totpUri(secret: string, account: string, issuer = "Butterflies @ Work"): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: "SHA1",
    digits: "6",
    period: "30",
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

export function newTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20)); // 160 bits, the RFC recommendation
}
