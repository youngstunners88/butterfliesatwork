"use client";
import type { ComponentProps, ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";

const control =
  "mt-1.5 block w-full rounded-2xl border border-line bg-white px-4 py-3 text-base text-ink placeholder:text-muted/70 focus:border-rose focus:outline-none focus:ring-2 focus:ring-rose/25 aria-[invalid=true]:border-rose";

type Base = { name: string; label: string; error?: string; hint?: ReactNode; required?: boolean; className?: string };

function Wrap({ name, label, error, hint, required, className, children }: Base & { children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={name} className="block text-[15px] font-medium">
        {label} {required ? <span className="text-rose" aria-hidden="true">*</span> : <span className="font-normal text-muted">(optional)</span>}
      </label>
      {children}
      {hint && !error && <p id={`${name}-hint`} className="mt-1.5 text-sm text-muted">{hint}</p>}
      {error && <p id={`${name}-error`} className="mt-1.5 text-sm font-medium text-rose-dark">{error}</p>}
    </div>
  );
}

function describedBy(name: string, error?: string, hint?: ReactNode) {
  return error ? `${name}-error` : hint ? `${name}-hint` : undefined;
}

export function Field({ name, label, error, hint, required, className, ...props }: Base & Omit<ComponentProps<"input">, "name">) {
  return (
    <Wrap {...{ name, label, error, hint, required, className }}>
      <input id={name} name={name} required={required} aria-invalid={!!error} aria-describedby={describedBy(name, error, hint)} className={control} {...props} />
    </Wrap>
  );
}

export function TextArea({ name, label, error, hint, required, className, ...props }: Base & Omit<ComponentProps<"textarea">, "name">) {
  return (
    <Wrap {...{ name, label, error, hint, required, className }}>
      <textarea id={name} name={name} rows={4} required={required} aria-invalid={!!error} aria-describedby={describedBy(name, error, hint)} className={control} {...props} />
    </Wrap>
  );
}

export function Select({ name, label, error, hint, required, className, options, placeholder, ...props }: Base & Omit<ComponentProps<"select">, "name"> & { options: { value: string; label: string }[]; placeholder?: string }) {
  return (
    <Wrap {...{ name, label, error, hint, required, className }}>
      <select id={name} name={name} required={required} aria-invalid={!!error} aria-describedby={describedBy(name, error, hint)} className={cn(control, "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 20 20%22 fill=%22%236b5d57%22><path d=%22M5 7l5 6 5-6z%22/></svg>')] bg-[length:1.1rem] bg-[right_1rem_center] bg-no-repeat pr-10")} {...props}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </Wrap>
  );
}

export function Check({ name, label, error, defaultChecked }: { name: string; label: ReactNode; error?: string; defaultChecked?: boolean }) {
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-white p-4 has-[:checked]:border-sage has-[:checked]:bg-sage-soft">
        <input type="checkbox" name={name} required defaultChecked={defaultChecked} aria-invalid={!!error} aria-describedby={error ? `${name}-error` : undefined} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-sage)]" />
        <span className="text-[15px]">{label}</span>
      </label>
      {error && <p id={`${name}-error`} className="mt-1.5 text-sm font-medium text-rose-dark">{error}</p>}
    </div>
  );
}

/** Hidden honeypot. Real people never fill it. */
export function Honeypot() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
      <label>
        Company <input type="text" name="company" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}

export function Submit({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-rose px-6 font-semibold text-white hover:bg-rose-dark disabled:opacity-60 sm:w-auto">
      {pending ? "Sending…" : children}
    </button>
  );
}

export function FormMessage({ message, tone = "error" }: { message?: string; tone?: "error" | "info" }) {
  if (!message) return null;
  return (
    <p role="alert" className={`rounded-2xl px-4 py-3 font-medium ${tone === "info" ? "bg-sage-soft text-sage-ink" : "bg-rose-soft text-rose-dark"}`}>
      {message}
    </p>
  );
}

export function ErrorSummary({ errors }: { errors?: Record<string, string> }) {
  if (!errors || !Object.keys(errors).length) return null;
  return (
    <div role="alert" className="rounded-2xl bg-rose-soft px-4 py-3 text-rose-dark">
      <p className="font-semibold">Please check {Object.keys(errors).length === 1 ? "one thing" : `${Object.keys(errors).length} things`} below.</p>
    </div>
  );
}
