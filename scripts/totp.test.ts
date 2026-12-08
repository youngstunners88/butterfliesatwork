import assert from "node:assert/strict";
import test from "node:test";
import { base32Decode, base32Encode, totp, totpUri, verifyTotp } from "../lib/totp-core.ts";

// RFC 6238 appendix B uses the ASCII secret "12345678901234567890".
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890"));

test("base32 round-trips arbitrary bytes", () => {
  const bytes = Buffer.from([0, 1, 2, 250, 251, 252, 253, 254, 255]);
  assert.deepEqual(base32Decode(base32Encode(bytes)), bytes);
});

test("matches the RFC 6238 vector at T=59s (6 digits)", () => {
  assert.equal(totp(RFC_SECRET, 59_000), "287082");
});

test("respects the 30-second step", () => {
  assert.notEqual(totp(RFC_SECRET, 59_000), totp(RFC_SECRET, 60_000));
});

test("accepts one step of drift and rejects two", () => {
  const at = 1_700_000_000_000;
  const code = totp(RFC_SECRET, at);
  assert.equal(verifyTotp(RFC_SECRET, code, at), true);
  assert.equal(verifyTotp(RFC_SECRET, code, at + 30_000), true);
  assert.equal(verifyTotp(RFC_SECRET, code, at + 61_000), false);
});

test("rejects malformed codes without throwing", () => {
  assert.equal(verifyTotp(RFC_SECRET, ""), false);
  assert.equal(verifyTotp(RFC_SECRET, "12345"), false);
  assert.equal(verifyTotp(RFC_SECRET, "abcdef"), false);
});

test("otpauth URI carries the standard parameters", () => {
  const uri = new URL(totpUri(RFC_SECRET, "owner@example.com"));
  assert.equal(uri.protocol, "otpauth:");
  assert.equal(uri.searchParams.get("secret"), RFC_SECRET);
  assert.equal(uri.searchParams.get("digits"), "6");
  assert.equal(uri.searchParams.get("period"), "30");
  assert.equal(uri.searchParams.get("algorithm"), "SHA1");
});
