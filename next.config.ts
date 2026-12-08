import type { NextConfig } from "next";

// Keep tracing inside this project: a stray lockfile in a parent folder otherwise makes
// Next treat the whole home directory as the workspace root.
const projectRoot = process.cwd();

const isProd = process.env.NODE_ENV === "production";
// `next start` is also NODE_ENV=production on localhost. Only upgrade requests when the
// public URL is actually https (or the platform is a known https host), otherwise local QA
// would try to load https://localhost.
// Preview deployments get Vercel's toolbar (vercel.live). Production does not.
const vercelLive = process.env.VERCEL_ENV === "preview";
const vercelLiveOrigins = vercelLive ? " https://vercel.live" : "";

const secureDeployment =
  (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https://") ||
  process.env.VERCEL === "1" ||
  process.env.NETLIFY === "true" ||
  process.env.CF_PAGES === "1";

/**
 * Security headers.
 *
 * `script-src` keeps 'unsafe-inline' because Next.js hydrates with inline bootstrap scripts
 * and the site's one tiny head script; everything else is locked to self. Turnstile is the
 * only third-party script allowed, and only its own frame/connect origins are opened.
 * `upgrade-insecure-requests` is production-only so localhost http still works.
 */
const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self' https://wa.me https://api.whatsapp.com",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com${vercelLiveOrigins}${isProd ? "" : " 'unsafe-eval'"}`,
  // React attaches listeners in JS; nothing in this app needs an inline on* handler.
  // Blocking them removes a whole class of "stored XSS via an attribute" payloads.
  "script-src-attr 'none'",
  `connect-src 'self' https://challenges.cloudflare.com${vercelLiveOrigins}`,
  `frame-src 'self' https://challenges.cloudflare.com${vercelLiveOrigins}`,
  "media-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
  ...(secureDeployment ? ["upgrade-insecure-requests"] : []),
].join("; ");

const security = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  // Legacy plugins (Flash/PDF) have no business fetching cross-domain policy files.
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "Origin-Agent-Cluster", value: "?1" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=(), interest-cohort=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const privateHeaders = [
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
  { key: "Cache-Control", value: "private, no-store, max-age=0" },
  { key: "CDN-Cache-Control", value: "no-store" },
  { key: "Vary", value: "Cookie" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  outputFileTracingRoot: projectRoot,
  turbopack: { root: projectRoot },
  compress: true,
  // Proof-of-payment screenshots and owner product uploads are validated in code; the
  // framework's default 1 MB body cap would reject a normal phone screenshot.
  experimental: {
    serverActions: { bodySizeLimit: "10mb" },
  },
  // AVIF first (roughly half the bytes of JPEG for the owner's photos), WebP fallback.
  // q60 is used only for each page's first (LCP) photo: half the bytes, visually the same at these sizes.
  images: { formats: ["image/avif", "image/webp"], qualities: [60, 75] },
  async rewrites() {
    // public/ would shadow a route at .well-known/security.txt, so serve it from a route and
    // rewrite the well-known path. The body is built from NEXT_PUBLIC_SITE_URL.
    return [{ source: "/.well-known/security.txt", destination: "/security.txt" }];
  },
  async redirects() {
    // The brief-era catalogue lives at /beaded-crafts; /shop is the canonical route now.
    // Permanent redirects stop Google indexing two copies of every piece.
    return [
      { source: "/beaded-crafts", destination: "/shop", permanent: true },
      { source: "/beaded-crafts/:slug", destination: "/shop/:slug", permanent: true },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: security },
      // Never let a CDN or a shared browser cache hand one customer's pay page to another.
      { source: "/admin/:path*", headers: privateHeaders },
      { source: "/api/admin/:path*", headers: privateHeaders },
      { source: "/keystatic/:path*", headers: privateHeaders },
      { source: "/pay/:path*", headers: privateHeaders },
      { source: "/checkout", headers: privateHeaders },
      { source: "/cart", headers: privateHeaders },
      { source: "/api/track", headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }] },
      // Long-lived, content-addressed build assets.
      {
        source: "/_next/static/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
          { key: "CDN-Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      // Owner photos are not fingerprinted, so a day is a safer ceiling than a year.
      {
        source: "/images/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
          { key: "CDN-Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
        ],
      },
    ];
  },
};

export default nextConfig;
