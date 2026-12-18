import "server-only";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

/**
 * Storage for orders, owner edits and analytics.
 *
 * Three drivers, picked at runtime:
 *   Vercel  - @vercel/blob, a private store (BLOB_READ_WRITE_TOKEN / BLOB_STORE_ID present)
 *   Netlify - @netlify/blobs (legacy host; kept so the old deployment keeps working)
 *   Files   - .data/ for local development
 *
 * Everything below speaks one tiny interface, so the rest of the app never knows where it lives.
 */
export type StoreDriver = {
  /** Returns null when the key doesn't exist. */
  get(key: string): Promise<string | null>;
  readVersion(key: string): Promise<{ value: string; version: string } | null>;
  compareAndSet(key: string, version: string | null, value: string): Promise<boolean>;
  set(key: string, value: string): Promise<void>;
  del(key: string): Promise<void>;
  /** Key names only, no values. */
  list(prefix: string): Promise<string[]>;
  /** Existence check. Reading a missing key can hang on some runtimes, so always ask first. */
  has(key: string): Promise<boolean>;
  /** Binary blobs (proof-of-payment images, uploaded product photos). */
  putFile(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  getFile(key: string): Promise<{ bytes: Uint8Array; contentType: string } | null>;
};

const STORE_NAME = "baw-orders";
const DATA_DIR = process.env.BAW_LOCAL_DATA_DIR?.trim() || path.join(process.cwd(), ".data");

const relativeStore = path.relative(path.join(process.cwd(), "public"), DATA_DIR);
if (!path.isAbsolute(DATA_DIR) || !(relativeStore === ".." || relativeStore.startsWith(`..${path.sep}`))) {
  throw new Error("BAW_LOCAL_DATA_DIR must be an absolute private path outside public/");
}

/* --------------------------------------------------------------- selection */

export const onVercel = Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);

/** Netlify sets `NETLIFY=true` in builds but not reliably in functions, so look for all markers. */
export const onNetlify = Boolean(
  !onVercel &&
    (process.env.NETLIFY_BLOBS_CONTEXT ||
      process.env.NETLIFY_BLOBS_SITE_ID ||
      process.env.SITE_ID ||
      process.env.NETLIFY === "true" ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.LAMBDA_TASK_ROOT),
);

/* ------------------------------------------------------------------ vercel */

async function vercel(): Promise<StoreDriver> {
  const { put, del, list, get, BlobPreconditionFailedError } = await import("@vercel/blob");

  const guard = <T>(p: Promise<T>, ms = 10000): Promise<T> =>
    Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`blob timeout after ${ms}ms`)), ms))]);

  const streamText = async (stream: ReadableStream<Uint8Array>) => new Response(stream).text();

  async function readVersion(key: string) {
    // Blob can send a weak ETag for compressed JSON. Conditional writes need the strong
    // version of these exact bytes. A signal also keeps Next from memoizing a retry's read.
    const found = await get(key, {
      access: "private",
      useCache: false,
      headers: { "accept-encoding": "identity" },
      abortSignal: AbortSignal.timeout(10_000),
    });
    if (!found || found.statusCode !== 200) return null;
    const version = found.blob.etag;
    if (!version || version.startsWith("W/")) throw new Error("Missing strong blob version");
    return { value: await streamText(found.stream), version };
  }

  return {
    async has(key) {
      const { blobs } = await guard(list({ prefix: key, limit: 1 }));
      return blobs.some((b) => b.pathname === key);
    },
    readVersion,
    async compareAndSet(key, version, value) {
      try {
        await guard(put(key, value, {
          access: "private",
          addRandomSuffix: false,
          ...(version === null ? { allowOverwrite: false } : { ifMatch: version }),
          contentType: "application/json",
        }));
        return true;
      } catch (error) {
        if (error instanceof BlobPreconditionFailedError) return false;
        // A create-only conflict can be reported as an ordinary BlobError.
        if (version === null && await readVersion(key)) return false;
        throw error;
      }
    },
    async get(key) {
      const found = await guard(get(key, { access: "private" }));
      if (!found || found.statusCode !== 200) return null;
      return streamText(found.stream);
    },
    async set(key, value) {
      await guard(
        put(key, value, {
          access: "private",
          addRandomSuffix: false,
          allowOverwrite: true,
          contentType: "application/json",
        }),
      );
    },
    async del(key) {
      await guard(del(key));
    },
    async list(prefix) {
      const keys: string[] = [];
      let cursor: string | undefined;
      do {
        const page = await guard(list({ prefix, limit: 1000, cursor }));
        keys.push(...page.blobs.map((b) => b.pathname));
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      return keys;
    },
    async putFile(key, bytes, contentType) {
      await guard(
        put(key, new Blob([new Uint8Array(bytes)], { type: contentType }), {
          access: "private",
          addRandomSuffix: false,
          allowOverwrite: true,
          contentType,
        }),
      );
    },
    async getFile(key) {
      const found = await guard(get(key, { access: "private" }));
      if (!found || found.statusCode !== 200) return null;
      const type = found.blob?.contentType ?? "application/octet-stream";
      return { bytes: new Uint8Array(await new Response(found.stream).arrayBuffer()), contentType: type };
    },
  };
}

/* ----------------------------------------------------------------- netlify */

async function netlify(): Promise<StoreDriver> {
  const { getStore } = await import("@netlify/blobs");
  const store = getStore({ name: STORE_NAME, consistency: "strong" });
  const guard = <T>(p: Promise<T>, ms = 10000): Promise<T> =>
    Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`blobs timeout after ${ms}ms`)), ms))]);

  const exists = async (key: string) => {
    const page = await guard(store.list({ prefix: key }));
    return page.blobs.some((b) => b.key === key);
  };

  return {
    async has(key) {
      return exists(key);
    },
    async readVersion(key) {
      if (!(await exists(key))) return null;
      const found = await guard(store.getWithMetadata(key, { type: "text" }));
      if (!found) return null;
      if (!found.etag) throw new Error("Missing blob version");
      return { value: found.data, version: found.etag };
    },
    async compareAndSet(key, version, value) {
      const result = await guard(store.set(key, value, version === null ? { onlyIfNew: true } : { onlyIfMatch: version }));
      return result.modified;
    },
    async get(key) {
      // A read of a missing key never resolves on this runtime; ask first.
      if (!(await exists(key))) return null;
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
      if (!(await exists(key))) return null;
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

function fsPath(key: string) {
  const safe = key.split("/").filter((s) => s && s !== "." && s !== "..").join(path.sep);
  return path.join(DATA_DIR, safe);
}

function guessType(key: string) {
  const ext = path.extname(key).toLowerCase();
  return (
    { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".pdf": "application/pdf" }[ext] ??
    "application/octet-stream"
  );
}

async function files(): Promise<StoreDriver> {
  async function readVersion(key: string) {
    let value: string;
    try {
      value = await fs.readFile(fsPath(key), "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
    return { value, version: createHash("sha256").update(value).digest("hex") };
  }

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
    readVersion,
    async compareAndSet(key, version, value) {
      const p = fsPath(key);
      const lock = path.join(DATA_DIR, ".locks", createHash("sha256").update(key).digest("hex"));
      await fs.mkdir(path.dirname(lock), { recursive: true, mode: 0o700 });
      for (let attempt = 0; ; attempt++) {
        try {
          await fs.mkdir(lock);
          break;
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "EEXIST" || attempt >= 40) throw error;
          await new Promise((resolve) => setTimeout(resolve, 25));
        }
      }
      const temp = path.join(path.dirname(lock), randomUUID());
      try {
        if (((await readVersion(key))?.version ?? null) !== version) return false;
        await fs.mkdir(path.dirname(p), { recursive: true, mode: 0o700 });
        await fs.writeFile(temp, value, { mode: 0o600 });
        await fs.rename(temp, p);
        return true;
      } finally {
        await fs.rm(temp, { force: true });
        await fs.rmdir(lock);
      }
    },
    async set(key, value) {
      const p = fsPath(key);
      await fs.mkdir(path.dirname(p), { recursive: true, mode: 0o700 });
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
          if (e.name === ".locks") continue;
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
      await fs.mkdir(path.dirname(p), { recursive: true, mode: 0o700 });
      await fs.writeFile(p, bytes, { mode: 0o600 });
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

/* ------------------------------------------------------------------- export */

let driver: Promise<StoreDriver> | null = null;
export function store(): Promise<StoreDriver> {
  // If building the driver fails, clear the memo so the next request can retry instead of
  // inheriting a permanently rejected promise for the life of the instance.
  driver ??= (onVercel ? vercel() : onNetlify ? netlify() : files()).catch((e) => {
    driver = null;
    throw e;
  });
  return driver;
}
