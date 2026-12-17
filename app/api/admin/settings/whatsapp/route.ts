import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { sameOrigin } from "@/lib/request";
import { getSettings } from "@/lib/content";
import { settingsSchema } from "@/lib/content/schema";
import { writeOverride } from "@/lib/content/overrides";

/**
 * Owner CLI endpoint for the public WhatsApp number.
 *
 * The CLI signs the request with ADMIN_SESSION_SECRET (never sent over the wire), so this
 * cannot be called by a browser or a stranger. It updates the same content override the
 * Settings page writes, then revalidates the public pages immediately.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function normalise(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 10) digits = `27${digits.slice(1)}`;
  return /^[1-9]\d{9,14}$/.test(digits) ? digits : null;
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response("Forbidden", { status: 403 });
  const secret = process.env.ADMIN_SESSION_SECRET ?? "";
  if (secret.length < 32) return NextResponse.json({ ok: false, error: "Admin session secret is not configured." }, { status: 503 });

  const timestamp = request.headers.get("x-baw-timestamp") ?? "";
  const signature = request.headers.get("x-baw-signature") ?? "";
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > 5 * 60_000) {
    return NextResponse.json({ ok: false, error: "Expired request." }, { status: 401 });
  }

  const body = await request.text();
  if (body.length > 500) return NextResponse.json({ ok: false, error: "Request too large." }, { status: 413 });

  const expected = crypto.createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("base64url");
  if (!signature || !safeEqual(signature, expected)) {
    return NextResponse.json({ ok: false, error: "Invalid signature." }, { status: 401 });
  }

  let input: { whatsapp?: unknown };
  try {
    input = JSON.parse(body) as { whatsapp?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }

  const whatsapp = typeof input.whatsapp === "string" ? normalise(input.whatsapp) : null;
  if (!whatsapp) {
    return NextResponse.json({ ok: false, error: "Not a valid phone number." }, { status: 400 });
  }

  const current = await getSettings();
  const parsed = settingsSchema.safeParse({ ...current, whatsapp });
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Settings validation failed." }, { status: 400 });
  }

  await writeOverride("settings", parsed.data);
  revalidatePath("/", "layout");
  revalidatePath("/admin/content/settings");
  return NextResponse.json({ ok: true });
}
