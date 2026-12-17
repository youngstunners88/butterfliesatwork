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
 *   4. A shared bucket when no trusted hosting platform supplies an address.
 * `x-real-ip` is never trusted: it is client-spoofable on every host we run on.
 *
 * The value is only ever used as a rate-limit bucket key, never shown or stored raw.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const vercel = process.env.VERCEL === "1";
  const netlify = process.env.NETLIFY === "true" || !!process.env.NETLIFY_BLOBS_CONTEXT;
  const platform = vercel ? h.get("x-vercel-forwarded-for")
    : netlify ? h.get("x-nf-client-connection-ip") : null;
  const cloudflare = process.env.TRUST_CLOUDFLARE === "1" ? h.get("cf-connecting-ip") : null;
  const raw = cloudflare ?? platform ?? "";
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

/** Browser writes must come from the same host. Origin-less CLI writes are separately authenticated. */
export function sameOrigin(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site === "cross-site" || site === "same-site") return false;
  const origin = request.headers.get("origin");
  if (!origin) return !site || site === "same-origin";
  try {
    const parsed = new URL(origin);
    const target = new URL(request.url);
    const host = (request.headers.get("host") ?? target.host).toLowerCase();
    const protocol = process.env.VERCEL === "1" || process.env.NETLIFY === "true" ? "https:" : target.protocol;
    return parsed.host === host && parsed.protocol === protocol;
  } catch {
    return false;
  }
}
