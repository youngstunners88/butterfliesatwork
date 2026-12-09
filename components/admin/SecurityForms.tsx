"use client";

import { useActionState } from "react";
import { KeyRound } from "lucide-react";
import { changePassword, type SecurityState } from "@/lib/admin/actions";

const field =
  "mt-1.5 block w-full rounded-2xl border border-line bg-white px-4 py-3 focus:border-rose focus:outline-none focus:ring-2 focus:ring-rose/25";
const label = "mt-4 block text-[15px] font-medium";

function Alert({ state }: { state: SecurityState }) {
  if (!state) return null;
  return (
    <p
      role="alert"
      className={`mt-3 rounded-2xl px-4 py-3 text-sm font-medium ${
        state.ok ? "bg-sage-soft text-sage-ink" : "bg-rose-soft text-rose-dark"
      }`}
    >
      {state.message}
    </p>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<SecurityState, FormData>(changePassword, null);

  return (
    <form action={action} className="rounded-[var(--radius-card)] bg-white p-6 ring-1 ring-line">
      <div className="flex items-center gap-2">
        <KeyRound className="h-5 w-5 text-rose" aria-hidden="true" />
        <h2 className="text-lg font-semibold">Change your password</h2>
      </div>
      <p className="mt-1 text-sm text-muted">
        Changing it signs you out everywhere, including this device. Sign back in with the new password.
      </p>

      <label className={label} htmlFor="current">
        Current password
      </label>
      <input id="current" name="current" type="password" required autoComplete="current-password" className={field} />

      <label className={label} htmlFor="next">
        New password
      </label>
      <input id="next" name="next" type="password" required minLength={14} autoComplete="new-password" className={field} />
      <p className="mt-1.5 text-xs text-muted">
        At least 14 characters. Three or four unrelated words is easiest to remember and hardest to guess.
      </p>

      <label className={label} htmlFor="confirm">
        Repeat the new password
      </label>
      <input id="confirm" name="confirm" type="password" required minLength={14} autoComplete="new-password" className={field} />

      <Alert state={state} />

      <button
        type="submit"
        disabled={pending}
        className="mt-5 inline-flex min-h-11 items-center rounded-full bg-rose px-5 text-sm font-semibold text-white hover:bg-rose-dark disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}
