"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";
import type { SaveState } from "@/lib/admin/content-actions";

/** Shared bits for the owner's editor forms. Plain inputs, big targets, no surprises. */

const control =
  "mt-1 block w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[15px] text-ink placeholder:text-muted/60 focus:border-rose focus:outline-none focus:ring-2 focus:ring-rose/20";

export function L({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="text-sm font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function T({
  name,
  label,
  hint,
  defaultValue,
  placeholder,
  required,
  type = "text",
  className,
  step,
  min,
}: {
  name: string;
  label: string;
  hint?: string;
  defaultValue?: string | number | null;
  placeholder?: string;
  required?: boolean;
  type?: string;
  className?: string;
  step?: string;
  min?: string;
}) {
  return (
    <L label={label} hint={hint} className={className}>
      <input
        name={name}
        type={type}
        step={step}
        min={min}
        required={required}
        defaultValue={defaultValue ?? ""}
        placeholder={placeholder}
        className={control}
      />
    </L>
  );
}

export function A({
  name,
  label,
  hint,
  defaultValue,
  placeholder,
  rows = 4,
  className,
  mono,
  required,
}: {
  name: string;
  label: string;
  hint?: string;
  defaultValue?: string | null;
  placeholder?: string;
  rows?: number;
  className?: string;
  mono?: boolean;
  required?: boolean;
}) {
  return (
    <L label={label} hint={hint} className={className}>
      <textarea
        name={name}
        rows={rows}
        required={required}
        defaultValue={defaultValue ?? ""}
        placeholder={placeholder}
        className={cn(control, mono && "font-mono text-sm")}
      />
    </L>
  );
}

export function Sel({ name, label, options, defaultValue, hint, className }: { name: string; label: string; options: { value: string; label: string }[]; defaultValue?: string; hint?: string; className?: string }) {
  return (
    <L label={label} hint={hint} className={className}>
      <select name={name} defaultValue={defaultValue} className={cn(control, "appearance-none")}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </L>
  );
}

export function Toggle({ name, label, hint, defaultChecked }: { name: string; label: string; hint?: string; defaultChecked?: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-white p-3.5 has-[:checked]:border-sage has-[:checked]:bg-sage-soft">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-sage)]" />
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function SaveBar({ label = "Save changes" }: { label?: string }) {
  const { pending } = useFormStatus();
  return (
    <div className="sticky bottom-0 z-10 -mx-5 mt-6 flex items-center justify-between gap-3 border-t border-line bg-bg/95 px-5 py-3 backdrop-blur sm:-mx-6 sm:px-6">
      <p className="text-xs text-muted">Saved to the live site the moment you press save.</p>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center rounded-full bg-rose px-6 text-sm font-semibold text-white hover:bg-rose-dark disabled:opacity-60"
      >
        {pending ? "Saving…" : label}
      </button>
    </div>
  );
}

/** Wraps a form that returns a SaveState, showing the message inline. */
export function EditorForm({
  action,
  children,
  label,
  className,
}: {
  action: (state: SaveState, fd: FormData) => Promise<SaveState>;
  children: React.ReactNode;
  label?: string;
  className?: string;
}) {
  const [state, formAction] = useActionState<SaveState, FormData>(action, null);
  return (
    <form action={formAction} className={className}>
      {state && !state.ok && (
        <p role="alert" className="mb-4 rounded-xl bg-rose-soft px-4 py-3 text-sm font-medium text-rose-dark">
          {state.message}
        </p>
      )}
      {children}
      <SaveBar label={label} />
    </form>
  );
}
