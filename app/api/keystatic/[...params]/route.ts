import { makeRouteHandler } from "@keystatic/next/route-handler";
import { sameOrigin } from "@/lib/request";
import { keystaticEnabled } from "@/lib/utils";
import config from "../../../../keystatic.config";

// PUBLIC by design, but only when Keystatic is configured: it authenticates through the
// owner's GitHub App install. Without the connection every verb is a bare 404.
const handler = makeRouteHandler({ config });
const disabled = () => new Response("Not found", { status: 404 });

export const GET = keystaticEnabled ? handler.GET : disabled;
export const POST: typeof handler.POST = async (request) => {
  if (!keystaticEnabled) return disabled();
  if (!sameOrigin(request)) return new Response("Forbidden", { status: 403 });
  return handler.POST(request);
};
