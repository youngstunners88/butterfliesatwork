import "server-only";

/**
 * Optional second factor for the owner dashboard.
 *
 * Off unless ADMIN_TOTP_SECRET is set, so an existing deployment keeps working exactly as
 * it does today. When it is set, signIn() requires a 6-digit code after the password.
 * Enrol with `pnpm totp`, scan the otpauth:// URL, then paste the secret into Vercel.
 */
export { totpUri, totp, verifyTotp, base32Encode, base32Decode, newTotpSecret } from "./totp-core";

export function totpSecret(): string {
  return (process.env.ADMIN_TOTP_SECRET ?? "").replace(/[\s-]/g, "").toUpperCase();
}

export const totpEnabled = () => totpSecret().length >= 16;
