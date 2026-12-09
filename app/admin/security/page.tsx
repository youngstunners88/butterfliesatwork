import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Container } from "@/components/ui";
import { isSignedIn } from "@/lib/auth";
import { readCredentials } from "@/lib/admin/credentials";
import { maskEmail, recipient } from "@/lib/admin/otp";
import { ChangePasswordForm } from "@/components/admin/SecurityForms";
import { formatDateTime } from "@/lib/format-date";

export const metadata: Metadata = { title: "Security", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function SecurityAdmin({ searchParams }: { searchParams: Promise<{ changed?: string }> }) {
  if (!(await isSignedIn())) redirect("/admin");

  const { changed } = await searchParams;
  const creds = await readCredentials();
  const to = maskEmail(recipient());

  return (
    <Container className="py-8 sm:py-10">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-gold-ink">Dashboard</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Security</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Your sign-in, your rules. Change the password whenever you like — it takes effect immediately, without a developer
        and without a deploy.
      </p>

      {changed && (
        <p className="mt-4 rounded-xl bg-sage-soft px-4 py-3 text-sm font-medium text-sage-ink">
          Password changed. Sign in again with the new one — we will email you a code.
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
              <dd className="font-medium">
                {creds.updatedAt.startsWith("1970") ? "never" : formatDateTime(creds.updatedAt, "medium")}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Second step</dt>
              <dd className="font-medium">Email code to {to}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Sessions</dt>
              <dd className="font-medium">12 hours, then sign in again</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-muted">
            Saving a new password signs out every device, including this one. That is on purpose: a stolen session dies with
            the change.
          </p>
        </div>

        <div className="rounded-[var(--radius-card)] bg-white p-6 ring-1 ring-line">
          <h2 className="text-lg font-semibold">Two steps, every time</h2>
          <ol className="mt-3 space-y-2 text-sm text-muted">
            <li><strong className="text-ink">1.</strong> Your password.</li>
            <li>
              <strong className="text-ink">2.</strong> A 6-digit code emailed to {to}. It works once and expires in 10
              minutes.
            </li>
          </ol>
          <p className="mt-4 text-sm text-muted">
            Because the code goes to your inbox, keeping that mailbox safe is what protects this dashboard. A weak password
            alone is not enough to get in.
          </p>
          <p className="mt-3 rounded-xl bg-surface px-4 py-3 text-sm">
            Not receiving the code? Check spam, then use “Email me a new code” on the sign-in screen. If the mailbox itself
            changed, that is a deploy-side change — not something this page can do.
          </p>
        </div>

        <div className="lg:col-span-2">
          <ChangePasswordForm />
        </div>
      </div>
    </Container>
  );
}
