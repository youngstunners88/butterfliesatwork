import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BreakEven, BulkQuote, PriceBuilder } from "@/components/admin/Calculators";
import { Container } from "@/components/ui";
import { isSignedIn } from "@/lib/auth";

export const metadata: Metadata = { title: "Pricing tools", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ToolsPage() {
  if (!(await isSignedIn())) redirect("/admin");

  return (
    <Container className="py-8 sm:py-10">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-gold-ink">Dashboard</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Pricing tools</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Nothing here is saved or sent anywhere — it just does the sums. Change a number and watch the answer move.
      </p>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <PriceBuilder />
        <div className="space-y-5">
          <BulkQuote />
          <BreakEven />
        </div>
      </div>

      <p className="mt-6 text-xs text-muted">
        Rule of thumb: never price from someone else&apos;s price. Price from your own cost, then decide whether the market
        will pay it.
      </p>
    </Container>
  );
}
