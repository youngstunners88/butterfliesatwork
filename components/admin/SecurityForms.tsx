"use client";

import { useActionState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { changePassword, enrolTotp, type SecurityState } from "@/lib/admin/actions";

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

export function ChangePasswordForm({ needsCode }: { needsCode: boolean }) {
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

      {needsCode && (
        <>
          <label className={label} htmlFor="pw-code">
            Authenticator code
          </label>
          <input
            id="pw-code"
            name="code"
            type="text"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            placeholder="123 456"
            className={`${field} tracking-[0.3em] tabular-nums`}
          />
        </>
      )}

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

export function TotpEnrolForm({ secret, uri }: { secret: string; uri: string }) {
  const [state, action, pending] = useActionState<SecurityState, FormData>(enrolTotp, null);

  return (
    <form action={action} className="rounded-[var(--radiusCard, 1rem)] bg-white p-6 ring-1 ring-line">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-5 w-5 text-rose" aria-hidden="true" />
        <h2 className="text-lg font-semibold">Turn on two-factor sign-in</h2>
      </div>
      <p className="mt-1 text-sm text-muted">
        Add this account to Google Authenticator, 1Password, Aegis, Authy or any TOTP app. After this, signing in needs
        your password <em>and</em> the current 6 digits.
      </p>

      <div className="mt-4 rounded-2xl bg-surface p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-gold-text">Setup key</p>
        <code className="mt-1 block break-all font-mono text-sm">{secret.replace(/(.{4})/g, "$1 ").trim()}</code>
        <p className="mt-3 text-xs font-semibold uppercase tracking-[0.12em] text-gold-text">Or paste this link</p>
        <code className="mt-1 block break-all font-mono text-[11px] text-muted">{uri}</code>
      </div>

      <label className={label} htmlFor="secret">
        Setup key
      </label>
      <input id="secret" name="secret" defaultValue={secret} required readOnly className={`${field} font-mono text-sm`} />

      <label className={label} htmlFor="totp-code">
        Code from your app
      </label>
      <input
        id="totp-code"
        name="code"
        type="text"
        required
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        placeholder="123 456"
        className={`${field} tracking-[0.3em] tabular-nums`}
      />

      <label className={label} htmlFor="totp-password">
        Your current password
      </label>
      <input id="totp-password" name="password" type="password" required autoComplete="current-password" className={field} />

      <Alert state={state} />

      <button
        type="submit"
        disabled={pending}
        className="mt-5 inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Checking…" : "Turn on two-factor"}
      </button>
    </form>
  );
}
