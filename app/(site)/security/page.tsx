import type { Metadata } from "next";
import { Container, PageIntro } from "@/components/ui";
import { getSettings } from "@/lib/content";

export const metadata: Metadata = {
  title: "Security",
  description: "How to report a security issue with this site, and what we do about it.",
};

export default async function SecurityPage() {
  const s = await getSettings();
  return (
    <>
      <PageIntro title="Security" />
      <Container className="max-w-3xl space-y-5 text-muted [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink">
        <p>
          This is a small handmade shop, not a bank. We still take the security of your details seriously:
          the site runs on Vercel over HTTPS, order data is stored privately, and payment proofs are visible
          only to the owner.
        </p>

        <h2>Reporting an issue</h2>
        <p>
          Email <a className="text-rose underline" href={`mailto:${s.email}`}>{s.email}</a> with a short
          description, the page or endpoint, and the steps to reproduce. If you prefer, message us on WhatsApp.
          Use synthetic examples and omit private receipt links, payment proofs, sign-in details and customer information from reports.
        </p>

        <h2>What we ask</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Give us a reasonable chance to fix it before telling anyone else.</li>
          <li>Do not access, change or delete data that is not yours.</li>
          <li>Do not run load tests, automated scanners or brute-force attempts against the live site.</li>
          <li>Do not use social engineering against the owner, couriers or customers.</li>
        </ul>

        <h2>What we will do</h2>
        <p>
          We will acknowledge your report, tell you what we can confirm, and fix what is ours to fix. If the
          issue is in a third-party service (hosting, email, payments), we will pass it on and tell you that we
          did. We do not pay a bounty, but we will credit you if you want.
        </p>

        <h2>Scope</h2>
        <p>
          This site and its checkout, forms and assistant. Out of scope: the shared hosting account behind the
          bare domain, third-party providers, and anything that requires access to someone else&apos;s account.
          Machine-readable contact details are at{" "}
          <a className="text-rose underline" href="/.well-known/security.txt">/.well-known/security.txt</a>.
        </p>

        <p className="text-sm">Last updated: December 2026.</p>
      </Container>
    </>
  );
}
