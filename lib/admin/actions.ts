"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  adminReady,
  clearOtpChallenge,
  createSession,
  destroySession,
  getOtpChallenge,
  isSignedIn,
  setOtpChallenge,
  verifyAdminPassword,
} from "@/lib/auth";
import { saveCredentials } from "@/lib/admin/credentials";
import { hashPassword } from "@/lib/auth";
import { consumeOtp, issueOtp, sendOtpEmail } from "@/lib/admin/otp";
import { passwordProblem } from "@/lib/admin/password-policy";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { advanceOrder, deleteOrder, getOrder, updateOrder } from "@/lib/orders";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/orders/types";

export type LoginState = { ok: false; message?: string } | null;

/** A short delay makes guessing at the single owner password boring. */
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function signIn(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const password = String(fd.get("password") ?? "").slice(0, 200);
  if (!(await adminReady())) return { ok: false, message: "Owner sign-in is unavailable right now." };
  if (!password) return { ok: false, message: "Enter your password." };

  // A single shared password is the whole security boundary: throttle guessing hard,
  // per IP, and again over a longer window.
  const ip = await clientIp();
  const burst = await rateLimit("login", ip, 5, 15 * 60, true);
  const daily = await rateLimit("login-hour", ip, 20, 60 * 60, true);
  // Cross-IP backstop: even if an attacker rotates spoofed/source IPs, the whole site gets
  // a bounded number of guesses per window. Generous enough that one owner is never locked
  // out by a burst, but it caps distributed brute force (security audit #1/#5).
  const global = await rateLimit("login-global", "all", 200, 60 * 60, true);
  if (!burst.ok || !daily.ok || !global.ok) {
    const mins = Math.max(1, Math.ceil(Math.max(burst.retryAfter, daily.retryAfter, global.retryAfter) / 60));
    return { ok: false, message: `Too many attempts. Try again in about ${mins} minute${mins === 1 ? "" : "s"}.` };
  }

  const ok = await verifyAdminPassword(password);
  if (!ok) {
    await sleep(600);
    return { ok: false, message: "That password doesn't match. Try again." };
  }

  // Break-glass: set ADMIN_REQUIRE_EMAIL_CODE=off to sign in with the password alone when the
  // mailbox or the blob store is down. Not a setting the dashboard can turn on by itself.
  if ((process.env.ADMIN_REQUIRE_EMAIL_CODE ?? "on").toLowerCase() === "off") {
    await createSession();
    redirect("/admin");
  }

  // Second factor: a 6-digit code mailed to the owner. Proves control of the inbox, so a
  // stolen password alone cannot open the dashboard.
  const challenge = await issueOtp();
  if (!challenge) return { ok: false, message: "Sign-in is busy. Wait a moment and try again." };
  const { id, code } = challenge;
  const sent = await sendOtpEmail(code);
  if (!sent) {
    return { ok: false, message: "We couldn't email your code just now. Wait a minute and try again." };
  }
  await setOtpChallenge(id);
  redirect("/owner-login?code=1");
}

/** Step two of sign-in: the code that arrived by email. */
export async function verifySignInCode(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const ip = await clientIp();
  const burst = await rateLimit("otp-verify", ip, 10, 15 * 60, true);
  const global = await rateLimit("otp-verify-global", "all", 120, 60 * 60, true);
  if (!burst.ok || !global.ok) {
    const mins = Math.max(1, Math.ceil(Math.max(burst.retryAfter, global.retryAfter) / 60));
    return { ok: false, message: `Too many attempts. Try again in about ${mins} minute${mins === 1 ? "" : "s"}.` };
  }

  const id = await getOtpChallenge();
  if (!id) return { ok: false, message: "That sign-in expired. Enter your password again." };

  const code = String(fd.get("code") ?? "").trim().replace(/^(\d{3}) (\d{3})$/, "$1$2");
  if (!/^\d{6}$/.test(code)) return { ok: false, message: "Enter the 6 digits from the email." };

  const result = await consumeOtp(id, code);
  if (result === "ok") {
    await clearOtpChallenge();
    await createSession();
    redirect("/admin");
  }
  if (result === "locked") {
    await clearOtpChallenge();
    return { ok: false, message: "Too many wrong codes. Start again with your password." };
  }
  if (result === "expired") {
    await clearOtpChallenge();
    return { ok: false, message: "That code expired. Start again with your password." };
  }
  await sleep(400);
  return { ok: false, message: "That code didn't match. Check the email and try again." };
}

/** Send a fresh code without restarting, for when the email is slow or the code expired. */
export async function resendSignInCode(): Promise<LoginState> {
  const previous = await getOtpChallenge();
  if (!previous) return { ok: false, message: "That sign-in expired. Enter your password again." };
  const ip = await clientIp();
  const limited = await rateLimit("otp-send", ip, 5, 15 * 60, true);
  if (!limited.ok) {
    const mins = Math.max(1, Math.ceil(limited.retryAfter / 60));
    return { ok: false, message: `Too many codes requested. Try again in about ${mins} minute${mins === 1 ? "" : "s"}.` };
  }
  const challenge = await issueOtp(previous);
  if (!challenge) return { ok: false, message: "That sign-in expired. Enter your password again." };
  const { id, code } = challenge;
  await setOtpChallenge(id);
  const sent = await sendOtpEmail(code);
  if (!sent) return { ok: false, message: "We couldn't email your code just now. Try again in a minute." };
  return { ok: false, message: "New code sent. It expires in 10 minutes." };
}

export async function signOut() {
  await destroySession();
  await clearOtpChallenge();
  redirect("/owner-login");
}

async function requireAdmin() {
  if (!(await isSignedIn())) redirect("/admin");
}

export async function changeStatus(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "") as OrderStatus;
  if (!ORDER_STATUSES.includes(status)) return;
  const note = String(fd.get("note") ?? "").slice(0, 500);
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

  const ip = await clientIp();
  const limited = await rateLimit("password-change", ip, 5, 15 * 60, true);
  if (!limited.ok) {
    const mins = Math.max(1, Math.ceil(limited.retryAfter / 60));
    return { ok: false, message: `Too many attempts. Try again in about ${mins} minute${mins === 1 ? "" : "s"}.` };
  }

  if (!current) return { ok: false, message: "Enter your current password." };
  if (!(await verifyAdminPassword(current))) {
    await sleep(600);
    return { ok: false, message: "That current password doesn't match." };
  }

  const problem = passwordProblem(next);
  if (problem) return { ok: false, message: problem };
  if (next !== confirm) return { ok: false, message: "The two new passwords don't match." };
  if (next === current) return { ok: false, message: "That's the same password you already have. Choose a new one." };

  await saveCredentials({ passwordHash: await hashPassword(next) });
  // Changing the password bumps the credential epoch, which invalidates every existing
  // session cookie — including this one. Send the owner back to sign in again.
  await destroySession();
  redirect("/owner-login?changed=1");
}

/** Abandon a pending code and go back to the password step. */
export async function cancelSignIn() {
  await clearOtpChallenge();
  redirect("/owner-login");
}
