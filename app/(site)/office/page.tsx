import { notFound, redirect } from "next/navigation";
import { isSignedIn } from "@/lib/auth";

/**
 * Owner shortcut to the back office.
 *
 * A short, memorable URL the owner can bookmark or type on a phone — /office goes
 * straight to the command centre at /admin (orders, inbox, CRM, content, analytics).
 *
 * Deliberately a redirect rather than a second dashboard: one place to maintain, and
 * every section keeps its own server-side auth check. Kept out of robots.txt so the
 * public link never becomes an indexed admin surface.
 */
export const metadata = {
  title: "Back office",
  robots: { index: false, follow: false },
};

export default async function OfficePage() {
  if (!(await isSignedIn())) notFound();
  redirect("/admin");
}
