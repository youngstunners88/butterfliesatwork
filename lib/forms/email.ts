import "server-only";
import { headerSafe } from "@/lib/request";

/**
 * Email delivery via Resend's REST API (no SDK needed).
 * Env: RESEND_API_KEY, FROM_EMAIL (a sender on a domain verified in Resend), OWNER_EMAIL (optional override of settings.email).
 * Without a key: in development the email is logged and treated as sent; in production it fails so the
 * customer is told to use WhatsApp instead of silently losing the request.
 */
export async function sendEmail({ to, subject, html, replyTo }: { to: string; subject: string; html: string; replyTo?: string }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.FROM_EMAIL?.trim() || "Butterflies @ Work <onboarding@resend.dev>";
  const recipient = String(to).trim().slice(0, 320);
  if (!recipient) return false;

  if (!key) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`\n[email:dev] To: ${recipient}\nSubject: ${subject}\n${html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}\n`);
      return true;
    }
    console.error("[email] RESEND_API_KEY missing in production");
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [recipient],
        subject: headerSafe(subject, 200),
        html,
        // Never let a newline in a customer-supplied address add a second header.
        ...(replyTo && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(replyTo.trim())
          ? { reply_to: replyTo.trim().slice(0, 320) }
          : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("[email] Resend error", res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error("[email] network error", (e as Error).message);
    return false;
  }
}
