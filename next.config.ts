import type { NextConfig } from "next";

// Keep tracing inside this project: a stray lockfile in a parent folder otherwise makes
// Next treat the whole home directory as the workspace root.
const projectRoot = process.cwd();

const security = [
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
  // Trace Sharp's native files in both the flat Vercel install and the pnpm
  // virtual store. Avoid tracing through sharp's symlinked dependency directory.
  outputFileTracingIncludes: {
    "/pay/*": [
      "./node_modules/@img/{sharp-linux-x64,sharp-libvips-linux-x64,colour}/**/*",
      "./node_modules/.pnpm/@img+{sharp-linux-x64,sharp-libvips-linux-x64,colour}@*/node_modules/@img/**/*",
    ],
  },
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
      { source: "/custom", destination: "/custom-orders", statusCode: 301 },
      { source: "/about", destination: "/about-contact", statusCode: 301 },
      { source: "/beaded-crafts", destination: "/shop", permanent: true },
      { source: "/beaded-crafts/:slug", destination: "/shop/:slug", permanent: true },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: security },
      // Never let a CDN or a shared browser cache hand one customer's pay page to another.
      { source: "/office", headers: privateHeaders },
      { source: "/track", headers: privateHeaders },
      { source: "/api/outbox", headers: privateHeaders },
      { source: "/api/keystatic/:path*", headers: privateHeaders },
      { source: "/api/health", headers: privateHeaders },
      { source: "/admin/:path*", headers: privateHeaders },
      { source: "/api/admin/:path*", headers: privateHeaders },
      { source: "/keystatic/:path*", headers: privateHeaders },
      { source: "/pay/:path*", headers: [...privateHeaders, { key: "Referrer-Policy", value: "no-referrer" }] },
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
