"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSession, destroySession, isSignedIn, verifyAdminPassword } from "@/lib/auth";
import { effectiveTotpSecret, saveCredentials, totpActive } from "@/lib/admin/credentials";
import { hashPassword } from "@/lib/auth";
import { passwordProblem } from "@/lib/admin/password-policy";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { verifyTotp } from "@/lib/totp";
import { advanceOrder, deleteOrder, getOrder, updateOrder } from "@/lib/orders";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/orders/types";

export type LoginState = { ok: false; message?: string } | null;

/** A short delay makes guessing at the single owner password boring. */
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function signIn(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const password = String(fd.get("password") ?? "").slice(0, 200);
  if (!password) return { ok: false, message: "Enter your password." };

  // A single shared password is the whole security boundary: throttle guessing hard,
  // per IP, and again over a longer window.
  const ip = await clientIp();
  const burst = await rateLimit("login", ip, 5, 15 * 60);
  const daily = await rateLimit("login-hour", ip, 20, 60 * 60);
  // Cross-IP backstop: even if an attacker rotates spoofed/source IPs, the whole site gets
  // a bounded number of guesses per window. Generous enough that one owner is never locked
  // out by a burst, but it caps distributed brute force (security audit #1/#5).
  const global = await rateLimit("login-global", "all", 200, 60 * 60);
  if (!burst.ok || !daily.ok || !global.ok) {
    const mins = Math.max(1, Math.ceil(Math.max(burst.retryAfter, daily.retryAfter, global.retryAfter) / 60));
    return { ok: false, message: `Too many attempts. Try again in about ${mins} minute${mins === 1 ? "" : "s"}.` };
  }

  const ok = await verifyAdminPassword(password);
  if (!ok) {
    await sleep(600);
    return { ok: false, message: "That password doesn't match. Try again." };
  }

  // Second factor, only when the owner has enrolled. The same IP/global limits above
  // bound code guessing, so a stolen password is not enough on its own.
  if (await totpActive()) {
    const code = String(fd.get("code") ?? "").trim();
    if (!verifyTotp(await effectiveTotpSecret(), code)) {
      await sleep(600);
      return { ok: false, message: "That sign-in code didn't match. Open your authenticator app and try the current 6 digits." };
    }
  }

  await createSession();
  redirect("/admin");
}

export async function signOut() {
  await destroySession();
  redirect("/admin");
}

async function requireAdmin() {
  if (!(await isSignedIn())) redirect("/admin");
}

export async function changeStatus(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "") as OrderStatus;
  if (!ORDER_STATUSES.includes(status)) return;
  const note = String(fd.get("note") ?? "");
  await advanceOrder(id, status, note || `Set to ${status} by the owner`);
  revalidatePath("/admin");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath(`/pay/${id}`);
}

export async function quoteCourier(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const raw = String(fd.get("courier") ?? "").trim();
  const value = raw === "" ? null : Number(raw);
  if (value !== null && (!Number.isFinite(value) || value < 0)) return;
  await updateOrder(id, { courier: value });
  revalidatePath("/admin");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath(`/pay/${id}`);
}

export async function saveNote(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const note = String(fd.get("note") ?? "").slice(0, 500);
  const order = await getOrder(id);
  if (!order) return;
  await updateOrder(id, { customer: { ...order.customer, notes: note } });
  revalidatePath(`/admin/orders/${id}`);
}

/** For spam and test orders. Requires the confirm field so a stray click can't wipe a real order. */
export async function removeOrder(fd: FormData) {
  await requireAdmin();
  if (String(fd.get("confirm") ?? "") !== "delete") return;
  const id = String(fd.get("id") ?? "");
  await deleteOrder(id);
  revalidatePath("/admin");
  redirect("/admin");
}

/* ------------------------------------------------------------- security page */

export type SecurityState = { ok: boolean; message: string } | null;

export async function changePassword(_prev: SecurityState, fd: FormData): Promise<SecurityState> {
  if (!(await isSignedIn())) return { ok: false, message: "Your session ended. Sign in again." };

  const current = String(fd.get("current") ?? "").slice(0, 200);
  const next = String(fd.get("next") ?? "").slice(0, 200);
  const confirm = String(fd.get("confirm") ?? "").slice(0, 200);
  const code = String(fd.get("code") ?? "").trim();

  const ip = await clientIp();
  const limited = await rateLimit("password-change", ip, 5, 15 * 60);
  if (!limited.ok) {
    const mins = Math.max(1, Math.ceil(limited.retryAfter / 60));
    return { ok: false, message: `Too many attempts. Try again in about ${mins} minute${mins === 1 ? "" : "s"}.` };
  }

  if (!current) return { ok: false, message: "Enter your current password." };
  if (!(await verifyAdminPassword(current))) {
    await sleep(600);
    return { ok: false, message: "That current password doesn't match." };
  }

  if (await totpActive()) {
    if (!verifyTotp(await effectiveTotpSecret(), code)) {
      await sleep(600);
      return { ok: false, message: "That authenticator code is wrong or has expired. Enter the current 6 digits." };
    }
  }

  const problem = passwordProblem(next);
  if (problem) return { ok: false, message: problem };
  if (next !== confirm) return { ok: false, message: "The two new passwords don't match." };
  if (next === current) return { ok: false, message: "That's the same password you already have. Choose a new one." };

  await saveCredentials({ passwordHash: await hashPassword(next) });
  // Changing the password bumps the credential epoch, which invalidates every existing
  // session cookie — including this one. Send the owner back to sign in again.
  await destroySession();
  redirect("/admin?changed=1");
}

export async function enrolTotp(_prev: SecurityState, fd: FormData): Promise<SecurityState> {
  if (!(await isSignedIn())) return { ok: false, message: "Your session ended. Sign in again." };
  const secret = String(fd.get("secret") ?? "").replace(/[\s-]/g, "").toUpperCase();
  const code = String(fd.get("code") ?? "").trim();
  const password = String(fd.get("password") ?? "").slice(0, 200);

  const ip = await clientIp();
  const limited = await rateLimit("totp-enrol", ip, 5, 15 * 60);
  if (!limited.ok) return { ok: false, message: "Too many attempts. Wait a few minutes and try again." };

  if (!(await verifyAdminPassword(password))) {
    await sleep(600);
    return { ok: false, message: "That password doesn't match." };
  }
  if (secret.length < 16) return { ok: false, message: "That enrolment key looks incomplete. Reload this page and try again." };
  if (!verifyTotp(secret, code)) {
    await sleep(600);
    return { ok: false, message: "That code didn't match. Codes change every 30 seconds — try the current one." };
  }

  await saveCredentials({ totpSecret: secret });
  await destroySession();
  redirect("/admin?twofactor=1");
}
