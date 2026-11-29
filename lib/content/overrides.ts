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

/** Everything is one blob read per request, not one per document. */
export const readAllOverrides = async (): Promise<Record<string, unknown>> => {
  const s = await store();
  const raw = await s.get(`${PREFIX}overrides.json`);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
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

export const getMedia = async (key: string) => (await store()).getFile(`media/${key}`);
