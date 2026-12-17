import { NextResponse, type NextRequest } from "next/server";

/**
 * Canonical-host redirects and per-document security policy. Authorization stays
 * in the pages, route handlers and server actions that access private data.
 */
const isProduction = process.env.VERCEL_ENV ? process.env.VERCEL_ENV === "production" : process.env.NODE_ENV === "production";
const hideFromSearch = !isProduction || process.env.NEXT_PUBLIC_NOINDEX === "1";

const canonical = (process.env.NEXT_PUBLIC_CANONICAL_HOST ?? "")
  .replace(/^https?:\/\//, "")
  .replace(/\/$/, "")
  .toLowerCase();

/* --------------------------------------------------------------- admin gate */

/** /admin, its sub-pages, the /office alias and the separate owner sign-in route. */
const isAdminArea = (pathname: string) =>
  pathname === "/admin" ||
  pathname.startsWith("/admin/") ||
  pathname === "/office" ||
  pathname.startsWith("/office/") ||
  pathname === "/owner-login" ||
  pathname.startsWith("/owner-login/");

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Only trust platform-supplied client IP headers. */
function requestIp(request: NextRequest) {
  const h = request.headers;
  const raw =
    process.env.TRUST_CLOUDFLARE === "1"
      ? h.get("cf-connecting-ip")
      : process.env.VERCEL === "1"
        ? h.get("x-vercel-forwarded-for") ?? h.get("x-forwarded-for") ?? h.get("x-real-ip")
        : process.env.NETLIFY === "true" || process.env.NETLIFY_BLOBS_CONTEXT
          ? h.get("x-nf-client-connection-ip")
          : process.env.NODE_ENV !== "production"
            ? h.get("x-forwarded-for") ?? h.get("x-real-ip")
            : null;
  const first = (raw ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  if (!/^[0-9a-fA-F:.]{3,64}$/.test(first)) return "unknown";
  return first.startsWith("::ffff:") ? first.slice(7) : first;
}

/**
 * Basic second gate in front of /admin:
 *   - ADMIN_ALLOWED_IPS: comma-separated exact IPs (owner's fixed IP / office VPN)
 *   - ADMIN_GATE_SECRET: optional shared header checked against x-admin-gate (for scripts/proxy)
 * Pass if either configured check matches. If neither is configured, fail closed in
 * production/preview and remain open in local development.
 */
function adminGateAllowed(request: NextRequest) {
  const secret = process.env.ADMIN_GATE_SECRET ?? "";
  if (secret) {
    const provided = request.headers.get("x-admin-gate") ?? "";
    if (provided && constantTimeEqual(provided, secret)) return true;
  }

  const allowedIps = (process.env.ADMIN_ALLOWED_IPS ?? "")
    .split(",")
    .map((ip) => ip.trim().toLowerCase())
    .filter(Boolean);
  if (allowedIps.length > 0) {
    const ip = requestIp(request);
    if (ip !== "unknown" && allowedIps.includes(ip)) return true;
  }

  if (secret || allowedIps.length > 0) return false;
  return process.env.NODE_ENV !== "production" && process.env.VERCEL_ENV !== "production" && process.env.VERCEL_ENV !== "preview";
}

function hiddenNotFound() {
  return new NextResponse("Not Found", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "private, no-store, max-age=0",
      "CDN-Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function middleware(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").toLowerCase();
  const { pathname, search } = request.nextUrl;

  // Hide the owner surface entirely from callers outside the allowlist/secret gate.
  if (isAdminArea(pathname) && !adminGateAllowed(request)) return hiddenNotFound();

  if (canonical && isProduction && (request.method === "GET" || request.method === "HEAD")) {
    const skip = pathname.startsWith("/api") || pathname.startsWith("/_next") || pathname.startsWith("/.well-known");
    const apex = canonical.replace(/^www\./, "");
    const aliases = new Set([apex, `www.${apex}`]);
    const vercelHost = (process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "").toLowerCase();
    if (vercelHost) aliases.add(vercelHost);

    if (!skip && host !== canonical && aliases.has(host)) {
      // Build from the canonical origin, not request.url: the incoming URL may carry a
      // local/dev port that must not leak into the redirect.
      return NextResponse.redirect(new URL(`${pathname}${search}`, `https://${canonical}`), 308);
    }
  }

  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
  const preview = process.env.VERCEL_ENV === "preview" ? " https://vercel.live" : "";
  const keystatic = pathname === "/keystatic" || pathname.startsWith("/keystatic/");
  const github = keystatic ? " https://api.github.com https://uploads.github.com" : "";
  const https = process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") || process.env.VERCEL === "1" || process.env.NETLIFY === "true";
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self' https://wa.me https://api.whatsapp.com",
    `img-src 'self' data: blob:${keystatic ? " https://avatars.githubusercontent.com https://raw.githubusercontent.com" : ""}`,
    "font-src 'self' data:",
    `style-src 'self' 'nonce-${nonce}'`,
    `script-src 'self' 'nonce-${nonce}' https://challenges.cloudflare.com${preview}${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"}`,
    "script-src-attr 'none'",
    `connect-src 'self' https://challenges.cloudflare.com${preview}${github}`,
    `frame-src 'self' https://challenges.cloudflare.com${preview}`,
    "media-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  if (hideFromSearch) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  }
  return response;
}

/** Pages and API only — static assets keep their CDN-cached path with no extra hop. */
export const config = {
  matcher: ["/((?!_next/|images/|icons/|fonts/|favicon.ico|apple-icon.png|icon.png).*)"],
};
