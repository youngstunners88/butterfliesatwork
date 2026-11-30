import "server-only";

/**
 * Identify an upload by its bytes, not by the browser's Content-Type.
 *
 * A browser (or a script pretending to be one) can send `image/png` for anything. The blob
 * is never served back with that claim until the magic number agrees, so an HTML or SVG
 * payload can't masquerade as a proof-of-payment photo.
 */
export type SafeFile = { contentType: string; ext: string };

const starts = (b: Uint8Array, sig: number[], offset = 0) =>
  sig.every((byte, i) => b[offset + i] === byte);

const ascii = (b: Uint8Array, offset: number, length: number) =>
  String.fromCharCode(...b.slice(offset, offset + length));

export function sniffFile(bytes: Uint8Array): SafeFile | null {
  if (bytes.length < 12) return null;

  if (starts(bytes, [0xff, 0xd8, 0xff])) return { contentType: "image/jpeg", ext: "jpg" };
  if (starts(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { contentType: "image/png", ext: "png" };
  if (ascii(bytes, 0, 4) === "%PDF") return { contentType: "application/pdf", ext: "pdf" };
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return { contentType: "image/webp", ext: "webp" };
  if (ascii(bytes, 4, 4) === "ftyp") {
    const brand = ascii(bytes, 8, 4).toLowerCase();
    if (brand === "avif" || brand === "avis") return { contentType: "image/avif", ext: "avif" };
    if (["heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(brand)) {
      return { contentType: "image/heic", ext: "heic" };
    }
  }
  return null;
}

/** Safe filename for a blob key / Content-Disposition. */
export function safeFilename(name: string, fallback = "file"): string {
  const base = name.split(/[\\/]/).pop() ?? fallback;
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "").slice(-80);
  return cleaned || fallback;
}
