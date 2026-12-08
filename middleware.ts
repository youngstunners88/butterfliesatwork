import { NextResponse, type NextRequest } from "next/server";

/**
 * Edge guard for the things headers() cannot express per-deployment.
 *
 * 1. Preview / branch deployments must never be indexed. They are public URLs, they often
 *    carry placeholder content, and Google will happily rank them above the real shop.
 *    Vercel sets VERCEL_ENV=preview|production; local dev is preview too.
 * 2. The launch flag (NEXT_PUBLIC_NOINDEX=1) is honoured here as a response header, so a
 *    crawler that ignores robots.txt still gets the instruction.
 * 3. Once NEXT_PUBLIC_CANONICAL_HOST is set (e.g. butterfliesatwork.co.za), aliases such as
 *    www and the *.vercel.app host 308 to the canonical origin. That prevents two "official"
 *    shops and makes the domain move a single environment change. It is inert until set.
 *
 * Deliberately tiny: no auth logic (the pages already check the session server-side) and no
 * rewriting, so a middleware bug can never lock the owner out of /admin.
 */
const isProduction = process.env.VERCEL_ENV ? process.env.VERCEL_ENV === "production" : process.env.NODE_ENV === "production";
const hideFromSearch = !isProduction || process.env.NEXT_PUBLIC_NOINDEX === "1";

const canonical = (process.env.NEXT_PUBLIC_CANONICAL_HOST ?? "")
  .replace(/^https?:\/\//, "")
  .replace(/\/$/, "")
  .toLowerCase();

export function middleware(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").toLowerCase();
  const { pathname, search } = request.nextUrl;

  if (canonical && isProduction && (request.method === "GET" || request.method === "HEAD")) {
    const skip = pathname.startsWith("/api") || pathname.startsWith("/_next") || pathname.startsWith("/.well-known");
    const aliases = new Set([`www.${canonical}`, canonical.replace(/^www\./, "")]);
    const vercelHost = (process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "").toLowerCase();
    if (vercelHost) aliases.add(vercelHost);

    if (!skip && host !== canonical && aliases.has(host)) {
      // Build from the canonical origin, not request.url: the incoming URL may carry a
      // local/dev port that must not leak into the redirect.
      return NextResponse.redirect(new URL(`${pathname}${search}`, `https://${canonical}`), 308);
    }
  }

  const response = NextResponse.next();
  if (hideFromSearch) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  }
  return response;
}

/** Pages and API only — static assets keep their CDN-cached path with no extra hop. */
export const config = {
  matcher: ["/((?!_next/|images/|icons/|fonts/|favicon.ico|apple-icon.png|icon.png).*)"],
};
