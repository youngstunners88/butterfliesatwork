import "server-only";
import { headers } from "next/headers";

/**
 * Who is really calling us?
 *
 * Only headers the *platform* sets can be trusted. A client can forge `cf-connecting-ip`,
 * `x-real-ip` and `x-forwarded-for` when it reaches the origin directly (the *.vercel.app /
 * *.netlify.app hostnames stay reachable unless the origin is locked to Cloudflare). So:
 *   1. Vercel   - `x-vercel-forwarded-for` (platform-set, client copy overwritten)
 *   2. Netlify  - `x-nf-client-connection-ip` (platform-set)
 *   3. Cloudflare - `cf-connecting-ip` ONLY when TRUST_CLOUDFLARE=1, i.e. the owner has
 *      locked the origin to Cloudflare so a client-supplied copy can never arrive.
 *   4. `x-forwarded-for` as a last resort for local dev / other hosts.
 * `x-real-ip` is never trusted: it is client-spoofable on every host we run on.
 *
 * The value is only ever used as a rate-limit bucket key, never shown or stored raw.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const platform = h.get("x-vercel-forwarded-for") ?? h.get("x-nf-client-connection-ip");
  const cloudflare = process.env.TRUST_CLOUDFLARE === "1" ? h.get("cf-connecting-ip") : null;
  const raw = platform ?? cloudflare ?? h.get("x-forwarded-for")?.split(",")[0] ?? "";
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
    // Use the host from the request URL (platform-verified), never the client-controllable
    // `x-forwarded-host`, which a cross-site POST could spoof to pass this check.
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}
