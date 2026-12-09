"use client";

import { useActionState } from "react";
import { KeyRound, Mail } from "lucide-react";
import {
  cancelSignIn,
  resendSignInCode,
  signIn,
  verifySignInCode,
  type LoginState,
} from "@/lib/admin/actions";

const input =
  "mt-1.5 block w-full rounded-2xl border border-line bg-white px-4 py-3 focus:border-rose focus:outline-none focus:ring-2 focus:ring-rose/25";

function Alert({ state }: { state: LoginState }) {
  if (!state?.message) return null;
  return (
    <p role="alert" className="mt-3 rounded-2xl bg-rose-soft px-4 py-3 text-sm font-medium text-rose-dark">
      {state.message}
    </p>
  );
}

export function AdminLogin({
  configured,
  step = "password",
  emailHint,
}: {
  configured: boolean;
  step?: "password" | "code";
  emailHint?: string;
}) {
  const [pwState, pwAction, pwPending] = useActionState<LoginState, FormData>(signIn, null);
  const [codeState, codeAction, codePending] = useActionState<LoginState, FormData>(verifySignInCode, null);
  const [resendState, resendAction, resendPending] = useActionState<LoginState, FormData>(resendSignInCode, null);

  if (!configured) {
    return (
      <div className="mx-auto max-w-lg rounded-[var(--radius-card)] bg-white p-7 ring-1 ring-line">
        <h1 className="text-2xl font-semibold">Dashboard not set up yet</h1>
        <p className="mt-2 text-muted">
          The dashboard needs a password and a signing secret. Run this in the project folder, then reload:
        </p>
        <pre className="mt-4 overflow-x-auto rounded-2xl bg-ink p-4 text-sm text-white">pnpm secrets</pre>
      </div>
    );
  }

  if (step === "code") {
    return (
      <div className="mx-auto max-w-sm rounded-[var(--radius-card)] bg-white p-7 ring-1 ring-line">
        <div className="grid h-12 w-12 place-items-center rounded-full bg-blush">
          <Mail className="h-5 w-5 text-rose" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold">Check your email</h1>
        <p className="mt-1 text-sm text-muted">
          We sent a 6-digit code to <strong className="font-semibold text-ink">{emailHint ?? "your inbox"}</strong>. It works once and
          expires in 10 minutes.
        </p>

        <form action={codeAction}>
          <label htmlFor="code" className="mt-6 block text-[15px] font-medium">
            Sign-in code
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
            autoFocus
            className={`${input} tracking-[0.3em] tabular-nums`}
          />
          <Alert state={codeState} />
          <button
            type="submit"
            disabled={codePending}
            className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-rose px-5 text-sm font-semibold text-white hover:bg-rose-dark disabled:opacity-60"
          >
            {codePending ? "Checking…" : "Sign in"}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between gap-3 text-sm">
          <form action={resendAction}>
            <button type="submit" disabled={resendPending} className="font-semibold text-rose underline underline-offset-4 disabled:opacity-60">
              {resendPending ? "Sending…" : "Email me a new code"}
            </button>
          </form>
          <form action={cancelSignIn}>
            <button type="submit" className="text-muted underline underline-offset-4 hover:text-ink">
              Start again
            </button>
          </form>
        </div>
        {resendState?.message && <p className="mt-3 text-sm text-muted">{resendState.message}</p>}
      </div>
    );
  }

  return (
    <form action={pwAction} className="mx-auto max-w-sm rounded-[var(--radius-card)] bg-white p-7 ring-1 ring-line">
      <div className="grid h-12 w-12 place-items-center rounded-full bg-blush">
        <KeyRound className="h-5 w-5 text-rose" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-2xl font-semibold">Owner sign-in</h1>
      <p className="mt-1 text-sm text-muted">Orders, payments and customer details. We email you a code next.</p>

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
        className={input}
      />

      <Alert state={pwState} />

      <button
        type="submit"
        disabled={pwPending}
        className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-rose px-5 text-sm font-semibold text-white hover:bg-rose-dark disabled:opacity-60"
      >
        {pwPending ? "Sending code…" : "Continue"}
      </button>
    </form>
  );
}
