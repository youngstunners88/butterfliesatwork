import "server-only";

/**
 * Email delivery via Resend's REST API (no SDK needed).
 * Env: RESEND_API_KEY, FROM_EMAIL (a sender on a domain verified in Resend), OWNER_EMAIL (optional override of settings.email).
 * Without a key: in development the email is logged and treated as sent; in production it fails so the
 * customer is told to use WhatsApp instead of silently losing the request.
 */
export async function sendEmail({ to, subject, html, replyTo }: { to: string; subject: string; html: string; replyTo?: string }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.FROM_EMAIL ?? "Butterflies @ Work <onboarding@resend.dev>";
  const recipient = process.env.OWNER_EMAIL && to.endsWith("@example.com") ? process.env.OWNER_EMAIL : to;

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
      body: JSON.stringify({ from, to: [recipient], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
    });
    if (!res.ok) console.error("[email] Resend error", res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error("[email] network error", e);
    return false;
  }
}
