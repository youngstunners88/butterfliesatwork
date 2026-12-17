"use client";

import { useActionState, useRef, useState } from "react";
import { Check, Copy, UploadCloud } from "lucide-react";
import { SmartImageInput } from "@/components/forms/SmartImageInput";
import { Turnstile } from "@/components/forms/Turnstile";
import { uploadProof, type ProofState } from "@/lib/orders/actions";
import { MAX_PROOF_BYTES, PROOF_LIMIT_LABEL, PROOF_TOO_LARGE } from "@/lib/orders/proof-limit";
import { cn } from "@/lib/utils";

export function CopyRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-0">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
        <p className={cn("mt-0.5 break-all font-semibold", mono && "font-mono tracking-tight")}>{value}</p>
      </div>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
          } catch {
            /* clipboard blocked: the value is still selectable on screen */
          }
        }}
        className={cn(
          "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors",
          copied ? "bg-sage text-white" : "border border-line hover:border-rose hover:text-rose",
        )}
        aria-label={`Copy ${label}`}
      >
        {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export function ProofUpload({ orderId, orderKey, whatsapp }: { orderId: string; orderKey: string; whatsapp: string }) {
  const selected = useRef<{ file: File | null; optimising: boolean }>({ file: null, optimising: false });
  const [file, setFile] = useState<File | null>(null);
  const [optimising, setOptimising] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const guidance = file && file.size > MAX_PROOF_BYTES
    ? PROOF_TOO_LARGE
    : file && /^image\/hei[cf]$/.test(file.type)
      ? "Choose a screenshot of this photo or send your proof on WhatsApp."
      : null;
  const [state, action, pending] = useActionState<ProofState, FormData>(async (previous, data) => {
    const current = selected.current;
    if (current.optimising || !current.file) return previous;
    if (current.file.size > MAX_PROOF_BYTES) return { ok: false, message: PROOF_TOO_LARGE };
    data.set("proof", current.file);
    setShowResult(true);
    try {
      const result = await uploadProof(previous, data);
      if (result?.ok) {
        selected.current = { file: null, optimising: false };
        setFile(null);
      }
      return result;
    } catch {
      return { ok: false, message: "We couldn’t confirm the upload. Check your connection and try again, or send your proof on WhatsApp." };
    }
  }, null);
  return (
    <form action={action} className="mt-6 rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="orderKey" value={orderKey} />
      <h2 className="text-lg font-semibold">Send us your proof of payment</h2>
      <p className="mt-1 text-sm text-muted">A screenshot or PDF of the transfer. This speeds up dispatch a lot.</p>

      <label className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-bg px-4 py-6 text-center hover:border-rose">
        <UploadCloud className="h-6 w-6 text-rose" aria-hidden="true" />
        <span className="text-sm font-semibold">Choose a file</span>
        <span className="text-xs text-muted">JPG, PNG, WebP or PDF · up to {PROOF_LIMIT_LABEL} after optimisation</span>
        <SmartImageInput
          name="proof"
          accept="image/*,application/pdf,.pdf"
          maxDim={2000}
          className="sr-only"
          disabled={pending}
          onSelection={(nextFile, busy) => {
            selected.current = { file: nextFile, optimising: busy };
            setFile(nextFile);
            setOptimising(busy);
            setShowResult(false);
          }}
        />
      </label>
      {file && <p className="mt-2 break-all text-sm text-muted">{file.name}</p>}
      {!optimising && guidance && <p className="mt-2 text-sm text-rose-dark" role="status">{guidance}</p>}
      <a href={whatsapp} className="mt-3 inline-flex min-h-10 items-center text-sm font-semibold text-rose-dark underline">
        Send proof on WhatsApp
      </a>

      <Turnstile action="proof-of-payment" />

      {showResult && state?.message && (
        <p
          role="status"
          className={cn("mt-3 rounded-2xl px-4 py-3 text-sm font-medium", state.ok ? "bg-sage-soft text-sage-ink" : "bg-rose-soft text-rose-dark")}
        >
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending || optimising || !file || !!guidance}
        className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-ink px-6 font-semibold text-white hover:bg-rose-dark disabled:opacity-50"
      >
        {pending ? "Uploading…" : "Upload proof"}
      </button>
    </form>
  );
}
