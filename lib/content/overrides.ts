import "server-only";
import { store } from "@/lib/orders/store";

/**
 * Owner content overrides.
 *
 * The JSON files in `content/` are the shipped defaults (baked in at build). Anything the
 * owner changes in /admin is saved here as a whole document under the same key, and the
 * content layer prefers it. That means an edit goes live without a deploy, and a broken
 * override can always be reverted by deleting one key.
 *
 * Keys:  settings | home | about | custom-orders | testimonials | nails
 *        product/<slug> | gallery/<id>
 */
const PREFIX = "content/";

/**
 * Cached for a few seconds per server process, not per React render.
 *
 * React's cache() only works inside a render and made this module unsafe to call from route
 * handlers or metadata. A short TTL gives the same benefit (one blob read for a burst of
 * requests) with no React dependency and no chance of hanging a cold render.
 */
let memo: { at: number; value: Record<string, unknown> } | null = null;
const TTL_MS = 5000;

export const readAllOverrides = async (): Promise<Record<string, unknown>> => {
  if (memo && Date.now() - memo.at < TTL_MS) return memo.value;
  try {
    const s = await store();
    const raw = await s.get(`${PREFIX}overrides.json`);
    let value: Record<string, unknown> = {};
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") value = parsed as Record<string, unknown>;
    }
    memo = { at: Date.now(), value };
    return value;
  } catch (e) {
    // Blobs is not available in the Netlify *build* environment. Falling back to the shipped
    // JSON is always the safe answer: the site renders its defaults instead of failing.
    console.warn("[content] overrides unavailable, using shipped content:", (e as Error).message);
    return {};
  }
};

export async function writeOverride(key: string, value: unknown) {
  const s = await store();
  const all = await readAllOverrides();
  all[key] = value;
  await s.set(`${PREFIX}overrides.json`, JSON.stringify(all));
}

export async function deleteOverride(key: string) {
  const s = await store();
  const all = await readAllOverrides();
  delete all[key];
  await s.set(`${PREFIX}overrides.json`, JSON.stringify(all));
}

/** Uploaded product photos live next to the overrides. */
export const putMedia = async (key: string, bytes: Uint8Array, contentType: string) => {
  await (await store()).putFile(`media/${key}`, bytes, contentType);
};

export const getMedia = async (key: string) => {
  try {
    return (await store()).getFile(`media/${key}`);
  } catch {
    return null;
  }
};
