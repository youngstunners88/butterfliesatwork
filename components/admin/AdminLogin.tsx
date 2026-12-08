"use client";

import { useActionState } from "react";
import { Lock } from "lucide-react";
import { signIn, type LoginState } from "@/lib/admin/actions";

export function AdminLogin({ configured, totp = false }: { configured: boolean; totp?: boolean }) {
  const [state, action] = useActionState<LoginState, FormData>(signIn, null);

  if (!configured) {
    return (
      <div className="mx-auto max-w-lg rounded-[var(--radius-card)] bg-white p-7 ring-1 ring-line">
        <h1 className="text-2xl font-semibold">Dashboard not set up yet</h1>
        <p className="mt-2 text-muted">
          The dashboard needs a password and a signing secret. Run this in the project folder, then reload:
        </p>
        <pre className="mt-4 overflow-x-auto rounded-2xl bg-ink p-4 text-sm text-white">pnpm secrets</pre>
        <p className="mt-3 text-sm text-muted">
          It will also ask for your banking details so the pay page and QR code work. Nothing is written into the code.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="mx-auto max-w-sm rounded-[var(--radius-card)] bg-white p-7 ring-1 ring-line">
      <div className="grid h-12 w-12 place-items-center rounded-full bg-blush">
        <Lock className="h-5 w-5 text-rose" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-2xl font-semibold">Owner sign-in</h1>
      <p className="mt-1 text-sm text-muted">Orders, payments and customer details.</p>

      <label htmlFor="password" className="mt-6 block text-[15px] font-medium">
        Password
      </label>
      <input
        id="password"
        name="password"
        type="password"
        required
        autoComplete="current-password"
        autoFocus
        className="mt-1.5 block w-full rounded-2xl border border-line bg-white px-4 py-3 focus:border-rose focus:outline-none focus:ring-2 focus:ring-rose/25"
      />

      {totp && (
        <>
          <label htmlFor="code" className="mt-4 block text-[15px] font-medium">
            Authenticator code
          </label>
          <input
            id="code"
            name="code"
            type="text"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            placeholder="123 456"
            className="mt-1.5 block w-full rounded-2xl border border-line bg-white px-4 py-3 tracking-[0.3em] tabular-nums focus:border-rose focus:outline-none focus:ring-2 focus:ring-rose/25"
          />
          <p className="mt-1.5 text-xs text-muted">The 6 digits from your authenticator app.</p>
        </>
      )}

      {state?.message && (
        <p role="alert" className="mt-3 rounded-2xl bg-rose-soft px-4 py-3 text-sm font-medium text-rose-dark">
          {state.message}
        </p>
      )}

      <button type="submit" className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-rose px-6 font-semibold text-white hover:bg-rose-dark">
        Sign in
      </button>
    </form>
  );
}
