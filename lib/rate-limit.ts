import "server-only";
import crypto from "node:crypto";
import { store } from "@/lib/orders/store";

/**
 * A small, durable rate limiter.
 *
 * Two layers:
 *   - an in-process map catches bursts immediately (no storage round-trip);
 *   - a blob-backed counter survives cold starts and spreads across serverless instances.
 *
 * The storage layer is best-effort: if it is slow or unavailable, the in-process check still
 * protects the instance and the request is allowed rather than failing a customer's form.
 * Keys are hashed so an IP address or email never appears in a storage key.
 */
export type LimitResult = { ok: boolean; retryAfter: number; remaining: number };

type Entry = { count: number; reset: number };

const memory = new Map<string, Entry>();
const MEMORY_MAX = 5000;

function hash(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 28);
}

function memoryHit(key: string, limit: number, windowMs: number, now: number): LimitResult {
  const entry = memory.get(key);
  if (!entry || entry.reset <= now) {
    memory.set(key, { count: 1, reset: now + windowMs });
    if (memory.size > MEMORY_MAX) {
      // Drop the oldest-expiring tenth instead of letting the map grow forever.
      const sorted = [...memory.entries()].sort((a, b) => a[1].reset - b[1].reset).slice(0, Math.ceil(MEMORY_MAX / 10));
      for (const [k] of sorted) memory.delete(k);
    }
    return { ok: true, retryAfter: 0, remaining: limit - 1 };
  }
  if (entry.count >= limit) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((entry.reset - now) / 1000)), remaining: 0 };
  }
  entry.count += 1;
  return { ok: true, retryAfter: 0, remaining: Math.max(0, limit - entry.count) };
}

async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      p,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error("rate-limit storage timeout")), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * @param scope  a short, fixed name (e.g. "login", "assistant", "order")
 * @param key    the identity being limited (IP, IP+email…); hashed before storage
 * @param limit  requests allowed inside the window
 * @param windowSec window length in seconds
 */
export async function rateLimit(scope: string, key: string, limit: number, windowSec: number, strict = false): Promise<LimitResult> {
  const now = Date.now();
  const windowMs = windowSec * 1000;
  const memKey = `${scope}:${hash(key)}`;

  // 1. In-process burst guard.
  const local = memoryHit(memKey, limit, windowMs, now);
  if (!local.ok) return local;

  // 2. Durable counter. A failure here must never block a real customer.
  try {
    const s = await store();
    // One small document per scope per day: bounded storage, no blob-per-IP sprawl.
    const day = new Date(now).toISOString().slice(0, 10);
    const storeKey = `rl/${scope}/${day}`;
    for (let attempt = 0; attempt < 5; attempt++) {
      const current = await withTimeout(s.readVersion(storeKey), 1500);
      const raw = current?.value;
      const doc: Record<string, Entry> = (() => {
        if (!raw) return {};
        try {
          const parsed = JSON.parse(raw);
          return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, Entry>) : {};
        } catch {
          return {};
        }
      })();

      const hashKey = hash(key);
      let entry = doc[hashKey];
      if (!entry || !Number.isFinite(entry.count) || !Number.isFinite(entry.reset) || entry.reset <= now) {
        entry = { count: 0, reset: now + windowMs };
      }
      if (entry.count >= limit) {
        return { ok: false, retryAfter: Math.max(1, Math.ceil((entry.reset - now) / 1000)), remaining: 0 };
      }
      entry.count += 1;
      doc[hashKey] = entry;

      // Prune expired counters and cap the document so one busy day cannot grow forever.
      const keys = Object.keys(doc);
      if (keys.length > 500) {
        for (const k of keys) if (!doc[k] || doc[k].reset <= now) delete doc[k];
        const left = Object.keys(doc);
        if (left.length > 1000) {
          left
            .sort((a, b) => (doc[a]?.reset ?? 0) - (doc[b]?.reset ?? 0))
            .slice(0, left.length - 1000)
            .forEach((k) => delete doc[k]);
        }
      }

      if (await withTimeout(s.compareAndSet(storeKey, current?.version ?? null, JSON.stringify(doc)), 1500)) {
        return { ok: true, retryAfter: 0, remaining: Math.max(0, limit - entry.count) };
      }
    }
    throw new Error("Rate counter changed concurrently");
  } catch {
    return strict ? { ok: false, retryAfter: 60, remaining: 0 } : local;
  }
}

/** Pure in-process limiter for very hot, low-value endpoints (pageview beacon). */
export function memoryRateLimit(scope: string, key: string, limit: number, windowSec: number): LimitResult {
  return memoryHit(`${scope}:${hash(key)}`, limit, windowSec * 1000, Date.now());
}
