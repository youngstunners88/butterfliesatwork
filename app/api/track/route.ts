import { headers } from "next/headers";
import { recordView } from "@/lib/analytics";

/** Beacon endpoint for the pageview tracker. Fire-and-forget, never throws at the client. */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { path?: string; referrer?: string };
    const h = await headers();
    const ip = h.get("x-nf-client-connection-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const ua = h.get("user-agent") ?? "";
    const path = typeof body.path === "string" ? body.path.slice(0, 200) : "/";
    // don't count the owner's own dashboard or API noise
    if (path.startsWith("/admin") || path.startsWith("/api") || path.startsWith("/keystatic")) {
      return new Response(null, { status: 204 });
    }
    await recordView({ path, referrer: body.referrer, ip, ua });
  } catch (e) {
    console.error("[analytics] track failed", (e as Error).message);
  }
  return new Response(null, { status: 204 });
}
