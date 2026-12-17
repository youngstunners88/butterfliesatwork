"use client";

import { useState } from "react";

/**
 * A file input that shrinks photos before the form is submitted.
 *
 * Phone photos are often 4–8 MB; a 2 MB WebP looks identical on the site and uploads in a
 * fraction of the time. Compression happens in the browser, so the server still receives a
 * normal multipart file and keeps its own size/MIME checks. PDFs and images the
 * browser cannot decode are passed through untouched.
 */
export function SmartImageInput({
  name,
  accept,
  required,
  className,
  maxDim = 2200,
  quality = 0.85,
  disabled,
  onSelection,
}: {
  name: string;
  accept?: string;
  required?: boolean;
  className?: string;
  maxDim?: number;
  quality?: number;
  disabled?: boolean;
  onSelection?: (file: File | null, optimising: boolean) => void;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const optimise = async (input: HTMLInputElement) => {
    const file = input.files?.[0] ?? null;
    setBusy(false);
    setNote("");
    if (!file || !file.type.startsWith("image/") || file.size < 400 * 1024) {
      onSelection?.(file, false);
      return;
    }

    onSelection?.(file, true);
    setBusy(true);
    setNote("Optimising photo…");
    let optimised: File | undefined;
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
      if (input.files?.[0] !== file) return;
      if (!blob || (blob.size >= file.size && !/^image\/hei[cf]$/.test(file.type))) {
        setNote("");
        return;
      }

      optimised = new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
      const transfer = new DataTransfer();
      transfer.items.add(optimised);
      input.files = transfer.files;
      setNote(`Optimised: ${Math.round(file.size / 1024)} KB → ${Math.round(blob.size / 1024)} KB`);
    } catch {
      if (input.files?.[0] === file) setNote("Couldn’t optimise this photo.");
    } finally {
      const selected = input.files?.[0];
      if (selected && (selected === file || selected === optimised)) {
        setBusy(false);
        onSelection?.(selected, false);
      }
    }
  };

  return (
    <span className="block">
      <input
        type="file"
        name={name}
        accept={accept}
        required={required}
        disabled={disabled}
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
