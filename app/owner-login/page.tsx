import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { Container } from "@/components/ui";
import { adminReady, getOtpChallenge, isSignedIn } from "@/lib/auth";
import { maskEmail, recipient } from "@/lib/admin/otp";

export const metadata: Metadata = { title: "Owner sign-in", robots: { index: false, follow: false, nocache: true } };
export const dynamic = "force-dynamic";

/**
 * Owner sign-in lives on its own gated route, not inside /admin. The middleware only
 * lets allowlisted IPs or requests carrying the gate secret reach it, and /admin itself
 * returns 404 to anyone without a valid session.
 */
export default async function OwnerLoginPage() {
  if (await isSignedIn()) redirect("/admin");
  const pending = await getOtpChallenge();
  return (
    <div className="wash-warm grain relative min-h-dvh">
      <Container className="relative py-16">
        <AdminLogin
          configured={await adminReady()}
          step={pending ? "code" : "password"}
          emailHint={pending ? maskEmail(recipient()) : undefined}
        />
      </Container>
    </div>
  );
}
