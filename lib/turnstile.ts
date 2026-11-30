import "server-only";

/**
 * Cloudflare Turnstile (optional).
 *
 * Enabled only when TURNSTILE_SECRET_KEY is set, so the site keeps working exactly as it
 * does today until the owner adds the keys. The matching NEXT_PUBLIC_TURNSTILE_SITE_KEY
 * renders the widget. Verification fails closed: a configured site will not accept a form
 * post without a valid token.
 */
export const turnstileEnabled = () => Boolean(process.env.TURNSTILE_SECRET_KEY);

export async function verifyTurnstile(token: FormDataEntryValue | null, ip: string): Promise<boolean> {
  if (!turnstileEnabled()) return true;
  if (typeof token !== "string" || token.length < 10 || token.length > 4096) return false;

  try {
    const body = new URLSearchParams({
      secret: process.env.TURNSTILE_SECRET_KEY as string,
      response: token,
    });
    // Only send a real address; "unknown" would make Cloudflare reject the check.
    if (/^[0-9a-f:.]+$/i.test(ip) && ip !== "unknown") body.set("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.error("[turnstile] siteverify", res.status);
      return false;
    }
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (e) {
    console.error("[turnstile] verify failed", (e as Error).message);
    return false;
  }
}
