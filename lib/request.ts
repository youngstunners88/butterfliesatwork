import "server-only";
import { headers } from "next/headers";

/**
 * Who is really calling us?
 *
 * Every proxy in front of the site adds its own header, and `x-forwarded-for` is the one a
 * client can forge. We therefore trust, in order:
 *   1. Cloudflare  - `cf-connecting-ip` (Cloudflare strips any client-supplied copy)
 *   2. Vercel      - `x-vercel-forwarded-for` (set by the platform, not the browser)
 *   3. Netlify     - `x-nf-client-connection-ip`
 *   4. `x-real-ip` / `x-forwarded-for` as a last resort (local dev, other hosts)
 *
 * The value is only ever used as a rate-limit bucket key, never shown or stored raw.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const direct =
    h.get("cf-connecting-ip") ??
    h.get("x-vercel-forwarded-for") ??
    h.get("x-nf-client-connection-ip") ??
    h.get("x-real-ip");
  const raw = direct ?? h.get("x-forwarded-for")?.split(",")[0] ?? "";
  return cleanIp(raw);
}

export function cleanIp(value: string): string {
  const first = value.split(",")[0]?.trim() ?? "";
  // IPv4 / IPv6 characters only; anything else becomes a shared bucket rather than a
  // storage-key injection or an unbounded dictionary key.
  if (!/^[0-9a-fA-F:.]{3,64}$/.test(first)) return "unknown";
  return first.toLowerCase();
}

/** Strip CR/LF so a name or subject can never inject extra mail headers. */
export function headerSafe(value: string, max = 200): string {
  return value.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Reject cross-site POSTs to our own JSON endpoints (server actions already check this). */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  // Non-browser clients (curl, uptime checks) send no Origin. Browser CSRF always does.
  if (!origin) return true;
  try {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
