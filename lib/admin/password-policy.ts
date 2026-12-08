/**
 * Password rules for the owner account.
 *
 * The owner is the only account, so the policy has to be strong enough that a guessed
 * password alone is not enough (that is why TOTP sits in front of it) while still being
 * something a person can type on a phone. Length beats complexity: 14+ characters, not a
 * known-weak string, and not a single repeated character.
 *
 * Kept out of lib/admin/actions.ts because that file is a "use server" module where every
 * export must be async.
 */
const WEAK_PASSWORDS = new Set([
  "butterflies",
  "butterfliesatwork",
  "butterflies@work",
  "password",
  "password123",
  "passwordpassword",
  "letmein",
  "letmein123",
  "admin",
  "admin123",
  "administrator",
  "qwertyuiop",
  "qwerty123456",
  "123456789012",
  "1234567890123",
  "iloveyou",
  "welcome123456",
]);

/** Returns a human-readable reason, or null when the password is acceptable. */
export function passwordProblem(next: string): string | null {
  if (next.length < 14) return "Use at least 14 characters — a short phrase you can remember beats a short scramble.";
  if (next.length > 200) return "That's too long. Keep it under 200 characters.";
  if (WEAK_PASSWORDS.has(next.trim().toLowerCase())) return "That password is too easy to guess. Pick something only you would know.";
  if (/^(.)\1+$/.test(next)) return "That's one character repeated. Pick something with more variety.";
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(next)).length;
  if (classes < 2) return "Mix it up a little — letters plus numbers, or letters plus a symbol.";
  return null;
}
