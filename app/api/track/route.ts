import { recordView } from "@/lib/analytics";
import { memoryRateLimit } from "@/lib/rate-limit";
import { cleanIp, sameOrigin } from "@/lib/request";

const BOT = /bot|crawler|spider|crawl|slurp|bingpreview|semrush|ahrefs|headless|lighthouse|pagespeed/i;

/**
 * Beacon endpoint for the pageview tracker. Fire-and-forget, never throws at the client.
 *
 * Guards: same-site payload shape, a per-IP in-process budget (cheap), bounded strings,
 * and no obvious crawler traffic polluting the shop's own numbers.
 */
export async function POST(request: Request) {
  try {
    // Browsers send Origin on a beacon; a third-party page must not be able to inflate
    // the shop's own numbers. Non-browser clients (no Origin) still work for uptime tests.
    if (!sameOrigin(request) || request.headers.get("sec-fetch-site") === "cross-site") {
      return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
    }
    const h = request.headers;
    const ip = cleanIp(h.get("cf-connecting-ip") ?? h.get("x-vercel-forwarded-for") ?? h.get("x-nf-client-connection-ip") ?? h.get("x-real-ip") ?? h.get("x-forwarded-for") ?? "");
    const ua = (h.get("user-agent") ?? "").slice(0, 300);
    if (BOT.test(ua)) return new Response(null, { status: 204 });

    const limit = memoryRateLimit("track", ip, 120, 60);
    if (!limit.ok) return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

    const type = h.get("content-type") ?? "";
    if (!type.includes("application/json")) return new Response(null, { status: 204 });

    const body = (await request.json()) as { path?: unknown; referrer?: unknown };
    const path = typeof body.path === "string" ? body.path : "/";
    const referrer = typeof body.referrer === "string" ? body.referrer.slice(0, 500) : "";

    // Never count the owner's own dashboard or API noise.
    if (
      !path.startsWith("/") ||
      path.startsWith("/admin") ||
      path === "/office" ||
      path === "/track" ||
      path.startsWith("/api") ||
      path.startsWith("/keystatic") ||
      path.startsWith("/pay/") ||
      path.startsWith("/checkout") ||
      path.startsWith("/cart")
    ) {
      return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
    }

    await recordView({ path: path.slice(0, 200), referrer, ip, ua });
  } catch (e) {
    console.error("[analytics] track failed", (e as Error).message);
  }
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
