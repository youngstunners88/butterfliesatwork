import { NextResponse } from "next/server";
import { submitBooking, submitContact, submitOrder } from "@/lib/forms/actions";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, sameOrigin } from "@/lib/request";

/**
 * Offline outbox replay endpoint.
 *
 * components/OutboxProvider POSTs enquiries that were submitted with no connection. We reuse
 * the exact same server actions the online forms use, so validation, rate limiting, lead
 * saving and email are identical — no second code path to drift. A successful action calls
 * redirect(), which throws NEXT_REDIRECT; we catch that and report success.
 *
 * Only the three no-payment enquiry kinds are accepted. Checkout is never replayed here.
 */
export const dynamic = "force-dynamic";

const ACTIONS = { order: submitOrder, booking: submitBooking, contact: submitContact } as const;
type Kind = keyof typeof ACTIONS;

const isRedirect = (e: unknown) =>
  typeof e === "object" && e !== null && "digest" in e && String((e as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT");

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ ok: false, drop: true }, { status: 403 });

  const ip = await clientIp();
  const limit = await rateLimit("outbox", ip, 12, 10 * 60);
  if (!limit.ok) return NextResponse.json({ ok: false, retry: true, message: "Too many replays" }, { status: 429 });

  let body: { kind?: string; fields?: Record<string, string> };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, drop: true }, { status: 400 });
  }

  const kind = body.kind as Kind;
  if (!kind || !(kind in ACTIONS) || !body.fields || typeof body.fields !== "object") {
    return NextResponse.json({ ok: false, drop: true }, { status: 400 });
  }

  const fd = new FormData();
  for (const [k, v] of Object.entries(body.fields)) {
    if (typeof v === "string" && k !== "company" && k !== "cf-turnstile-response") fd.set(k, v);
  }

  try {
    const result = await ACTIONS[kind](null, fd);
    // Success redirects (caught below). Anything returned here is a business/validation error.
    const drop = Boolean(result && "errors" in result && result.errors);
    return NextResponse.json({ ok: false, drop, message: result?.message }, { status: 200 });
  } catch (e) {
    if (isRedirect(e)) return NextResponse.json({ ok: true }, { status: 200 });
    console.error("[outbox] replay failed", (e as Error)?.message);
    return NextResponse.json({ ok: false, retry: true }, { status: 502 });
  }
}
