import { makeRouteHandler } from "@keystatic/next/route-handler";
import { keystaticEnabled } from "@/lib/utils";
import config from "../../../../keystatic.config";

const handler = makeRouteHandler({ config });
const disabled = () => new Response("Editor not connected", { status: 404 });

export const GET = keystaticEnabled ? handler.GET : disabled;
export const POST = keystaticEnabled ? handler.POST : disabled;
