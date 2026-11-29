import "server-only";
import fs from "node:fs/promises";
import path from "node:path";

/**
 * Order storage.
 *
 * Netlify (production): Netlify Blobs - cloud, survives deploys, no database account.
 * Local dev: plain JSON files under .data/ so the dashboard works offline.
 *
 * Everything below speaks this tiny interface, so swapping in Postgres later is one file.
 */
export type StoreDriver = {
  /** Returns null when the key doesn't exist. */
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  del(key: string): Promise<void>;
  /** Key names only, no values. */
  list(prefix: string): Promise<string[]>;
  /** Existence check. Reading a missing key hangs in this runtime, so always ask first. */
  has(key: string): Promise<boolean>;
  /** Binary blobs (proof-of-payment images). */
  putFile(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  getFile(key: string): Promise<{ bytes: Uint8Array; contentType: string } | null>;
};

const STORE_NAME = "baw-orders";
const DATA_DIR = path.join(process.cwd(), ".data");

/**
 * Are we inside a Netlify function?
 *
 * `NETLIFY=true` is NOT reliably set for functions, so we also look for the Blobs context and
 * the Lambda markers Netlify's runtime sets. Getting this wrong is expensive: the filesystem
 * driver writes to a read-only layer in a function, which turns every checkout into a 500.
 */
export const onNetlify = Boolean(
  process.env.NETLIFY_BLOBS_CONTEXT ||
    process.env.NETLIFY_BLOBS_SITE_ID ||
    process.env.SITE_ID ||
    process.env.NETLIFY === "true" ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.LAMBDA_TASK_ROOT,
);

/* ------------------------------------------------------------------ blobs */

async function blobs(): Promise<StoreDriver> {
  const { getStore } = await import("@netlify/blobs");
  const store = getStore({ name: STORE_NAME });
  /** Belt and braces: nothing may hang a request, whatever the API does. */
  const guard = <T>(p: Promise<T>, ms = 6000): Promise<T> =>
    Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`blobs timeout after ${ms}ms`)), ms))]);

  return {
    async has(key) {
      const page = await guard(store.list({ prefix: key }));
      return page.blobs.some((b) => b.key === key);
    },
    async get(key) {
      // IMPORTANT: a read of a key that does not exist never resolves in this runtime - it
      // hangs until the function times out. Ask first, then read.
      const exists = await guard(store.list({ prefix: key }));
      if (!exists.blobs.some((b) => b.key === key)) return null;
      const hit = await guard(store.getWithMetadata(key, { type: "text" }));
      return hit?.data ?? null;
    },
    async set(key, value) {
      await guard(store.set(key, value));
    },
    async del(key) {
      await guard(store.delete(key));
    },
    async list(prefix) {
      const out: string[] = [];
      const pages = await guard(
        (async () => {
          const acc: { blobs: { key: string }[] }[] = [];
          for await (const page of store.list({ prefix, paginate: true })) acc.push(page);
          return acc;
        })(),
      );
      for (const page of pages) out.push(...page.blobs.map((b) => b.key));
      return out;
    },
    async putFile(key, bytes, contentType) {
      await guard(store.set(key, new Blob([new Uint8Array(bytes)], { type: contentType })));
    },
    async getFile(key) {
      const exists = await guard(store.list({ prefix: key }));
      if (!exists.blobs.some((b) => b.key === key)) return null;
      const hit = await guard(store.getWithMetadata(key, { type: "arrayBuffer" }));
      if (!hit) return null;
      return {
        bytes: new Uint8Array(hit.data),
        contentType: (hit.metadata?.contentType as string | undefined) ?? "application/octet-stream",
      };
    },
  };
}

/* -------------------------------------------------------------- filesystem */

/** Keys look like "orders/BAW-.../order.json"; map them onto real nested files. */
function fsPath(key: string) {
  const safe = key.split("/").filter((s) => s && s !== "." && s !== "..").join(path.sep);
  return path.join(DATA_DIR, safe);
}

async function files(): Promise<StoreDriver> {
  return {
    async has(key) {
      try {
        await fs.access(fsPath(key));
        return true;
      } catch {
        return false;
      }
    },
    async get(key) {
      try {
        return await fs.readFile(fsPath(key), "utf8");
      } catch {
        return null;
      }
    },
    async set(key, value) {
      const p = fsPath(key);
      await fs.mkdir(path.dirname(p), { recursive: true });
      await fs.writeFile(p, value, "utf8");
    },
    async del(key) {
      await fs.rm(fsPath(key), { force: true });
    },
    async list(prefix) {
      const out: string[] = [];
      async function walk(dir: string) {
        let entries;
        try {
          entries = await fs.readdir(dir, { withFileTypes: true });
        } catch {
          return;
        }
        for (const e of entries) {
          const full = path.join(dir, e.name);
          if (e.isDirectory()) await walk(full);
          else out.push(full.slice(DATA_DIR.length + 1).split(path.sep).join("/"));
        }
      }
      await walk(DATA_DIR);
      return out.filter((k) => k.startsWith(prefix));
    },
    async putFile(key, bytes) {
      const p = fsPath(key);
      await fs.mkdir(path.dirname(p), { recursive: true });
      await fs.writeFile(p, bytes);
    },
    async getFile(key) {
      try {
        const bytes = await fs.readFile(fsPath(key));
        return { bytes: new Uint8Array(bytes), contentType: guessType(key) };
      } catch {
        return null;
      }
    },
  };
}

function guessType(key: string) {
  const ext = path.extname(key).toLowerCase();
  return (
    { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".pdf": "application/pdf" }[ext] ??
    "application/octet-stream"
  );
}

let driver: Promise<StoreDriver> | null = null;
export function store(): Promise<StoreDriver> {
  // If building the driver fails, clear the memo so the next request can retry instead of
  // inheriting a permanently rejected promise for the life of the instance.
  driver ??= (onNetlify ? blobs() : files()).catch((e) => {
    driver = null;
    throw e;
  });
  return driver;
}
