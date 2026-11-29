import "server-only";
import fs from "node:fs";
import path from "node:path";

/**
 * Real pixel size of a photo in public/, read from the file header.
 * Lets cards pick a fit for landscape vs portrait shots and lets the gallery reserve the right
 * space (no CLS). No dependency: a few header bytes are enough.
 *
 * Two things matter because this now runs per request, not once at build:
 *  - only the first 128 KB of each file is read (EXIF is stripped, so the SOF is near the start)
 *  - results are memoised for the life of the server process, so a page render costs zero reads
 *    after the first hit
 */
const cache = new Map<string, { width: number; height: number } | null>();
const HEADER_BYTES = 128 * 1024;

function readHeader(file: string): Buffer | null {
  let fd: number | undefined;
  try {
    fd = fs.openSync(file, "r");
    const buf = Buffer.alloc(HEADER_BYTES);
    const read = fs.readSync(fd, buf, 0, HEADER_BYTES, 0);
    return buf.subarray(0, read);
  } catch {
    return null;
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        /* ignore */
      }
    }
  }
}

export function imageSize(publicSrc: string): { width: number; height: number } | null {
  if (cache.has(publicSrc)) return cache.get(publicSrc) ?? null;

  const result = measure(publicSrc);
  cache.set(publicSrc, result);
  return result;
}

function measure(publicSrc: string): { width: number; height: number } | null {
  // Uploaded photos live in blob storage, not on disk: let the browser size them.
  if (publicSrc.startsWith("/api/media/")) return null;

  const b = readHeader(path.join(process.cwd(), "public", publicSrc));
  if (!b) return null;

  // PNG: IHDR right after the 8-byte signature
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };

  // WebP (VP8X / VP8 / VP8L)
  if (b.length > 30 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
    const kind = b.toString("ascii", 12, 16);
    if (kind === "VP8X") return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    if (kind === "VP8 ") return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    if (kind === "VP8L") {
      const n = b.readUInt32LE(21);
      return { width: 1 + (n & 0x3fff), height: 1 + ((n >> 14) & 0x3fff) };
    }
  }

  // JPEG: walk markers to the first SOFn
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      const len = b.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
      }
      i += 2 + len;
    }
  }
  return null;
}
