import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Container } from "@/components/ui";
import { isSignedIn } from "@/lib/auth";
import { readCredentials, totpActive } from "@/lib/admin/credentials";
import { newTotpSecret, totpUri } from "@/lib/totp-core";
import { ChangePasswordForm, TotpEnrolForm } from "@/components/admin/SecurityForms";
import { formatDateTime } from "@/lib/format-date";

export const metadata: Metadata = { title: "Security", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";


export default async function SecurityAdmin({ searchParams }: { searchParams: Promise<{ changed?: string; twofactor?: string }> }) {
  if (!(await isSignedIn())) redirect("/admin");

  const { changed, twofactor } = await searchParams;
  const creds = await readCredentials();
  const twoFactorOn = await totpActive();

  // Only generated when 2FA is off. The form posts it back, so refreshing cannot change the
  // key you already scanned without you confirming the new one with a live code.
  const enrolment = twoFactorOn
    ? null
    : (() => {
        const secret = newTotpSecret();
        return { secret, uri: totpUri(secret, "owner@butterfliesatwork.co.za") };
      })();

  return (
    <Container className="py-8 sm:py-10">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-gold-ink">Dashboard</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Security</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Your sign-in, your rules. Change the password whenever you like — it takes effect immediately, without a developer
        and without a deploy.
      </p>

      {(changed || twofactor) && (
        <p className="mt-4 rounded-xl bg-sage-soft px-4 py-3 text-sm font-medium text-sage-ink">
          {changed ? "Password changed. Sign in again with the new one." : "Two-factor is on. Next sign-in needs your app."}
        </p>
      )}

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="rounded-[var(--radius-card)] bg-white p-6 ring-1 ring-line">
          <h2 className="text-lg font-semibold">Status</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Password</dt>
              <dd className="font-medium">{creds.passwordHash ? "Changed from this dashboard" : "Deployed default"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Last changed</dt>
              <dd className="font-medium">{creds.updatedAt.startsWith("1970") ? "never" : formatDateTime(creds.updatedAt, "medium")}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Two-factor</dt>
              <dd className="font-medium">{twoFactorOn ? "On" : "Off"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Sessions</dt>
              <dd className="font-medium">12 hours, then sign in again</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-muted">
            Saving a new password or turning two-factor on or off signs out every device, including this one. That is on
            purpose: a stolen session dies with the change.
          </p>
        </div>

        {enrolment ? (
          <TotpEnrolForm secret={enrolment.secret} uri={enrolment.uri} />
        ) : (
          <div className="rounded-[var(--radius-card)] bg-white p-6 ring-1 ring-line">
            <h2 className="text-lg font-semibold">Two-factor is on</h2>
            <p className="mt-2 text-sm text-muted">
              Sign-in needs your password and the current 6 digits from your authenticator app. Keep the app on a device you
              actually carry.
            </p>
            <p className="mt-3 rounded-xl bg-surface px-4 py-3 text-sm">
              Lost the app? Ask for the 2FA secret to be reset — that is a deploy-side change, deliberately not something
              this page can undo by itself.
            </p>
          </div>
        )}

        <div className="lg:col-span-2">
          <ChangePasswordForm needsCode={twoFactorOn} />
        </div>
      </div>
    </Container>
  );
}
