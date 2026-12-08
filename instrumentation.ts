/**
 * Server error reporting without an SDK.
 *
 * Next calls onRequestError() for a failed route handler, server action or render. We write
 * one JSON line (Vercel keeps it, and a log drain can alert on it) and, when
 * ERROR_WEBHOOK_URL is set, post a short message to Slack/Discord/a Zapier hook.
 *
 * Deliberately boring: no headers, no cookies, no request body, no customer fields. The
 * error message can still contain something a developer typed, so keep messages generic.
 */
const COOLDOWN_MS = 5 * 60_000;
const MAX_KEYS = 200;
const sent = new Map<string, number>();

type RequestInfo = { path?: string; method?: string };
type ContextInfo = { routerKind?: string; routePath?: string; routeType?: string };

function shape(err: unknown, request: RequestInfo, context: ContextInfo) {
  const e = err as { name?: string; message?: string; digest?: string; stack?: string };
  return {
    event: "request_error",
    at: new Date().toISOString(),
    name: e?.name ?? "Error",
    message: (e?.message ?? String(err)).slice(0, 500),
    digest: typeof e?.digest === "string" ? e.digest : undefined,
    method: (request?.method ?? "").slice(0, 12),
    path: (request?.path ?? "").split("?")[0].slice(0, 200),
    route: (context?.routePath ?? "").slice(0, 200),
    kind: context?.routeType,
    router: context?.routerKind,
  };
}

function shouldSend(key: string): boolean {
  const now = Date.now();
  const last = sent.get(key) ?? 0;
  if (now - last < COOLDOWN_MS) return false;
  if (sent.size > MAX_KEYS) {
    for (const [k, at] of sent) if (now - at > COOLDOWN_MS) sent.delete(k);
    if (sent.size > MAX_KEYS) sent.clear();
  }
  sent.set(key, now);
  return true;
}

export async function onRequestError(err: unknown, request: RequestInfo, context: ContextInfo) {
  const payload = shape(err, request, context);
  console.error(JSON.stringify(payload));

  const url = process.env.ERROR_WEBHOOK_URL;
  if (!url || process.env.NODE_ENV !== "production") return;
  // One alert per distinct failure per route per five minutes, so a loop cannot spam.
  if (!shouldSend(`${payload.name}:${payload.message}:${payload.route}`)) return;

  try {
    await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        text: `[butterflies] ${payload.name} on ${payload.method} ${payload.path}${payload.route ? ` (${payload.route})` : ""}: ${payload.message}${payload.digest ? ` [${payload.digest}]` : ""}`,
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Reporting must never turn one error into two.
  }
}
