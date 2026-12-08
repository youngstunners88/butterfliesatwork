import "server-only";
import { store } from "@/lib/orders/store";

/**
 * Owner credentials that can be rotated from the dashboard.
 *
 * The password hash ships in `ADMIN_PASSWORD_HASH`, but the owner must be able to change it
 * without a developer, a CLI or a redeploy. So the effective credential is:
 *
 *   security/admin.json  (private blob, written from /admin/security)  →  else  ADMIN_PASSWORD_HASH
 *
 * Deleting that key instantly falls back to the deployed password — the "break glass" path
 * if a rotation ever goes wrong.
 *
 * Also stores the TOTP secret when the owner enrols from the dashboard, so two-factor can be
 * switched on without editing env vars.
 */
const KEY = "security/admin.json";

export type AdminCredentials = {
  passwordHash?: string;
  /** Bumped on every change; part of the session fingerprint, so old cookies die. */
  epoch: number;
  updatedAt: string;
  totpSecret?: string;
};

const EMPTY: AdminCredentials = { epoch: 0, updatedAt: new Date(0).toISOString() };

let memo: { at: number; value: AdminCredentials } | null = null;
const TTL_MS = 3000;

export async function readCredentials(): Promise<AdminCredentials> {
  if (memo && Date.now() - memo.at < TTL_MS) return memo.value;
  try {
    const s = await store();
    const raw = await s.get(KEY);
    if (!raw) {
      memo = { at: Date.now(), value: EMPTY };
      return EMPTY;
    }
    const parsed = JSON.parse(raw) as Partial<AdminCredentials>;
    const value: AdminCredentials = {
      passwordHash: typeof parsed.passwordHash === "string" ? parsed.passwordHash : undefined,
      epoch: Number.isInteger(parsed.epoch) ? Number(parsed.epoch) : 0,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : EMPTY.updatedAt,
      totpSecret: typeof parsed.totpSecret === "string" ? parsed.totpSecret : undefined,
    };
    memo = { at: Date.now(), value };
    return value;
  } catch {
    // A store outage must never lock the owner out: fall back to the deployed credential.
    return EMPTY;
  }
}

export function forgetCredentials() {
  memo = null;
}

/** The hash to verify against: dashboard override first, deployed env var second. */
export async function effectivePasswordHash(): Promise<string | undefined> {
  const creds = await readCredentials();
  return creds.passwordHash ?? process.env.ADMIN_PASSWORD_HASH;
}

/** The 2FA secret to verify against: dashboard override first, deployed env var second. */
export async function effectiveTotpSecret(): Promise<string> {
  const creds = await readCredentials();
  const raw = creds.totpSecret ?? process.env.ADMIN_TOTP_SECRET ?? "";
  return raw.replace(/[\s-]/g, "").toUpperCase();
}

export async function saveCredentials(patch: Partial<AdminCredentials>): Promise<AdminCredentials> {
  const current = await readCredentials();
  const next: AdminCredentials = {
    ...current,
    ...patch,
    epoch: current.epoch + 1,
    updatedAt: new Date().toISOString(),
  };
  const s = await store();
  await s.set(KEY, JSON.stringify(next));
  memo = { at: Date.now(), value: next };
  return next;
}

/** True when either the dashboard or the deployment has a usable TOTP secret. */
export async function totpActive(): Promise<boolean> {
  return (await effectiveTotpSecret()).length >= 16;
}
