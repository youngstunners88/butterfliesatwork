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

const MAX_PAGES = 200;
const MAX_REFS = 100;

export async function recordView(input: { path: string; referrer?: string; ip: string; ua: string }) {
  const date = today();
  const s = await store();
  const raw = await s.get(key(date));
  let doc: {
    views?: number;
    pages?: Record<string, number>;
    refs?: Record<string, number>;
    visitors?: Record<string, number>;
    devices?: Record<string, number>;
  } = {};
  if (raw) {
    try {
      doc = JSON.parse(raw) as typeof doc;
    } catch {
      doc = {}; // a corrupt day file resets instead of breaking every page view
    }
  }

  const pages = doc.pages ?? {};
  const clean = input.path.split("?")[0].replace(/[\u0000-\u001f]/g, "").slice(0, 120) || "/";
  // Only keep a bounded number of distinct paths, so a bot posting random URLs cannot
  // grow one day document without limit.
  if (pages[clean] !== undefined || Object.keys(pages).length < MAX_PAGES) pages[clean] = (pages[clean] ?? 0) + 1;

  const refs = doc.refs ?? {};
  let host = "direct";
  try {
    if (input.referrer && input.referrer.length < 500) {
      const u = new URL(input.referrer);
      if (!u.hostname.includes("butterfliesatwork") && !u.hostname.includes("netlify") && !u.hostname.includes("vercel")) {
        host = u.hostname.replace(/^www\./, "").slice(0, 80);
      }
    }
  } catch {
    /* ignore malformed referrers */
  }
  if (refs[host] !== undefined || Object.keys(refs).length < MAX_REFS) refs[host] = (refs[host] ?? 0) + 1;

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
    keys = (await s.list("analytics/")).filter((k) => /^analytics\/\d{4}-\d{2}-\d{2}(\.json)?$/.test(k));
  } catch {
    keys = [];
  }
  const byDate = new Map<string, string>();
  for (const k of keys) {
    const d = k.replace("analytics/", "").replace(/\.json$/, "");
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) byDate.set(d, k);
  }
  const dates = [...byDate.keys()].sort().slice(-days);

  const out: DayStats[] = [];
  const pageTotals: Record<string, number> = {};
  const refTotals: Record<string, number> = {};
  let mobile = 0;
  let desktop = 0;

  for (const date of dates) {
    const raw = await s.get(byDate.get(date) ?? `analytics/${date}`);
    if (!raw) continue;
    let d: {
      views?: number;
      pages?: Record<string, number>;
      refs?: Record<string, number>;
      visitors?: Record<string, number>;
      devices?: { mobile?: number; desktop?: number };
    };
    try {
      d = JSON.parse(raw) as typeof d;
    } catch {
      continue;
    }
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
