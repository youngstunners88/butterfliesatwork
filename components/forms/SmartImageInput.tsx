"use client";

import { useState } from "react";

/**
 * A file input that shrinks photos before the form is submitted.
 *
 * Phone photos are often 4–8 MB; a 2 MB WebP looks identical on the site and uploads in a
 * fraction of the time. Compression happens in the browser, so the server still receives a
 * normal multipart file and keeps its own size/MIME checks. PDFs, HEIC and anything the
 * browser cannot decode are passed through untouched.
 */
export function SmartImageInput({
  name,
  accept,
  required,
  className,
  maxDim = 2200,
  quality = 0.85,
}: {
  name: string;
  accept?: string;
  required?: boolean;
  className?: string;
  maxDim?: number;
  quality?: number;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const optimise = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.type === "image/heic" || file.type === "image/heif") return;
    if (file.size < 400 * 1024) return;

    setBusy(true);
    setNote("Optimising photo…");
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no canvas");
      ctx.drawImage(bitmap, 0, 0, width, height);
      bitmap.close?.();

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
      if (!blob || blob.size >= file.size) {
        setNote("");
        return;
      }

      const optimised = new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
      const transfer = new DataTransfer();
      transfer.items.add(optimised);
      input.files = transfer.files;
      setNote(`Optimised: ${Math.round(file.size / 1024)} KB → ${Math.round(blob.size / 1024)} KB`);
    } catch {
      setNote("Couldn't optimise — the original will be uploaded.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="block">
      <input
        type="file"
        name={name}
        accept={accept}
        required={required}
        className={className}
        onChange={(e) => void optimise(e.currentTarget)}
        aria-describedby={note ? `${name}-optimise-note` : undefined}
      />
      {note && (
        <span
          id={`${name}-optimise-note`}
          role="status"
          aria-live="polite"
          className={busy ? "mt-1 block text-xs text-muted" : "mt-1 block text-xs font-medium text-sage-ink"}
        >
          {note}
        </span>
      )}
    </span>
  );
}
