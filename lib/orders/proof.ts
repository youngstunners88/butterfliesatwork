import "server-only";
import { sniffFile } from "@/lib/files";

export async function prepareProof(input: Uint8Array) {
  const format = sniffFile(input);
  if (!format) return null;

  // Existing PDF receipts remain supported as downloads. Require a PDF header
  // and terminal marker, and never display the original as a page on our origin.
  if (format.contentType === "application/pdf") {
    const header = Buffer.from(input.subarray(0, 10)).toString("ascii");
    const tail = Buffer.from(input.subarray(-1024)).toString("latin1");
    return /^%PDF-[12]\.\d[\r\n]/.test(header) && /%%EOF\s*$/.test(tail)
      ? { filename: "proof.pdf", contentType: format.contentType, bytes: input }
      : null;
  }

  if (!["jpeg", "png", "webp"].some((type) => format.contentType === `image/${type}`)) return null;
  try {
    // Decode and re-encode pixels only, removing metadata and any appended content.
    const { default: sharp } = await import("sharp");
    const bytes = await sharp(input, { limitInputPixels: 20_000_000, failOn: "warning" })
      .autoOrient()
      .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 90 })
      .toBuffer();
    return { filename: "proof.webp", contentType: "image/webp", bytes };
  } catch {
    return null;
  }
}
