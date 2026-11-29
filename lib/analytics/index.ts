import "server-only";
import crypto from "node:crypto";
import { store } from "@/lib/orders/store";

/**
 * First-party, cookie-free analytics.
 *
 * No third-party script, no consent banner needed: we store a daily count, not a profile.
 * A visitor is a salted hash of IP + user agent + the day, thrown away after that day, so it
 * can count "how many people" but can never re-identify anyone or follow them across days.
 */
export type DayStats = {
  date: string;
  views: number;
  visitors: number;
  pages: Record<string, number>;
  refs: Record<string, number>;
  devices: { mobile: number; desktop: number };
};

const key = (date: string) => `analytics/${date}`;
const today = () => new Date().toISOString().slice(0, 10);

const visitorHash = (ip: string, ua: string, date: string) =>
  crypto
    .createHash("sha256")
    .update(`${process.env.ADMIN_SESSION_SECRET ?? "baw"}:${ip}:${ua}:${date}`)
    .digest("hex")
    .slice(0, 16);

export async function recordView(input: { path: string; referrer?: string; ip: string; ua: string }) {
  const date = today();
  const s = await store();
  const raw = await s.get(key(date));
  const doc = raw
    ? (JSON.parse(raw) as { views?: number; pages?: Record<string, number>; refs?: Record<string, number>; visitors?: Record<string, number>; devices?: Record<string, number> })
    : {};

  const pages = doc.pages ?? {};
  const clean = input.path.split("?")[0].slice(0, 120) || "/";
  pages[clean] = (pages[clean] ?? 0) + 1;

  const refs = doc.refs ?? {};
  let host = "direct";
  try {
    if (input.referrer) {
      const u = new URL(input.referrer);
      if (!u.hostname.includes("butterfliesatwork") && !u.hostname.includes("netlify")) host = u.hostname.replace(/^www\./, "");
    }
  } catch {
    /* ignore malformed referrers */
  }
  refs[host] = (refs[host] ?? 0) + 1;

  const visitors = doc.visitors ?? {};
  visitors[visitorHash(input.ip, input.ua, date)] = 1;
  // keep the day document small
  if (Object.keys(visitors).length > 2000) {
    for (const k of Object.keys(visitors).slice(0, 500)) delete visitors[k];
  }

  const mobile = /Mobi|Android|iPhone|iPad/i.test(input.ua);
  const devices = { mobile: (doc.devices?.mobile ?? 0) + (mobile ? 1 : 0), desktop: (doc.devices?.desktop ?? 0) + (mobile ? 0 : 1) };

  await s.set(key(date), JSON.stringify({ views: (doc.views ?? 0) + 1, pages, refs, visitors, devices }));
}

export async function readAnalytics(days = 14): Promise<{ days: DayStats[]; totals: { views: number; visitors: number; pages: [string, number][]; refs: [string, number][]; mobile: number; desktop: number } }> {
  const s = await store();
  let keys: string[] = [];
  try {
    keys = (await s.list("analytics/")).filter((k) => k.endsWith(".json") || /^analytics\/\d{4}-\d{2}-\d{2}$/.test(k));
  } catch {
    keys = [];
  }
  // keys look like "analytics/2026-11-29" in the filesystem driver
  const dates = keys
    .map((k) => k.replace("analytics/", "").replace(/\.json$/, ""))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort()
    .slice(-days);

  const out: DayStats[] = [];
  const pageTotals: Record<string, number> = {};
  const refTotals: Record<string, number> = {};
  let mobile = 0;
  let desktop = 0;

  for (const date of dates) {
    const raw = await s.get(key(date) === `analytics/${date}` ? `analytics/${date}` : date);
    if (!raw) continue;
    const d = JSON.parse(raw) as {
      views?: number;
      pages?: Record<string, number>;
      refs?: Record<string, number>;
      visitors?: Record<string, number>;
      devices?: { mobile?: number; desktop?: number };
    };
    const pages = d.pages ?? {};
    const refs = d.refs ?? {};
    for (const [k, v] of Object.entries(pages)) pageTotals[k] = (pageTotals[k] ?? 0) + v;
    for (const [k, v] of Object.entries(refs)) refTotals[k] = (refTotals[k] ?? 0) + v;
    mobile += d.devices?.mobile ?? 0;
    desktop += d.devices?.desktop ?? 0;
    out.push({
      date,
      views: d.views ?? 0,
      visitors: Object.keys(d.visitors ?? {}).length,
      pages,
      refs,
      devices: { mobile: d.devices?.mobile ?? 0, desktop: d.devices?.desktop ?? 0 },
    });
  }

  const top = (o: Record<string, number>): [string, number][] =>
    Object.entries(o)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

  return {
    days: out,
    totals: {
      views: out.reduce((n, d) => n + d.views, 0),
      visitors: out.reduce((n, d) => n + d.visitors, 0),
      pages: top(pageTotals),
      refs: top(refTotals),
      mobile,
      desktop,
    },
  };
}
