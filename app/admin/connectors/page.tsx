import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { TestButton } from "@/components/admin/TestButton";
import { ShareHelper } from "@/components/admin/ShareHelper";
import { EditorForm, T } from "@/components/admin/Editor";
import { Container } from "@/components/ui";
import { isSignedIn } from "@/lib/auth";
import { getBankDetails } from "@/lib/payments";
import { getProducts, getSettings } from "@/lib/content";
import { emailStatus } from "@/lib/email/status";
import { saveConnectors } from "@/lib/admin/crm-actions";
import { readConnectorSettings } from "@/lib/connectors";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Connectors", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function Status({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <p className={cn("inline-flex items-center gap-1.5 text-xs font-semibold", ok ? "text-sage-ink" : "text-muted")}>
      {ok ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <XCircle className="h-3.5 w-3.5" aria-hidden="true" />}
      {children}
    </p>
  );
}

export default async function ConnectorsPage() {
  if (!(await isSignedIn())) redirect("/admin");
  const bank = getBankDetails();
  const settings = await getSettings();
  const connectors = await readConnectorSettings();
  const sharePieces = (await getProducts("beaded"))
    .filter((p) => p.available && p.priceConfirmed)
    .map((p) => ({ slug: p.slug, name: p.name, price: p.price, collection: p.collection }));
  const email = await emailStatus();
  const groqReady = !!process.env.GROQ_API_KEY;
  const assistantFallback = process.env.OPENROUTER_API_KEY ? "OpenRouter" : process.env.AI_GATEWAY_API_KEY ? "AI Gateway" : null;
  const assistantReady = groqReady || !!assistantFallback;
  const assistantModel = process.env.GROQ_MODEL || "qwen/qwen3.8-27b";

  const masked = bank ? `•••• ${bank.accountNumber.slice(-4)}` : null;

  return (
    <Container className="py-8 sm:py-10">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-gold-ink">Dashboard</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Connectors</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Everything your shop talks to, in one place — and a way to test each one instead of finding out it’s broken when a
        customer is waiting.
      </p>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {/* email */}
        <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Order emails</h2>
              <p className="mt-1 text-sm text-muted">Sends the customer their receipt and you the new-order alert.</p>
            </div>
            <Status ok={email.verified}>{email.verified ? "Connected" : email.key ? "Needs domain" : "Not set up"}</Status>
          </div>
          <p className="mt-3 text-sm text-muted">
            Delivered by Resend. {email.detail}
            {!email.verified && " Until then every request still lands in your Inbox."}
          </p>
          <div className="mt-3">
            <TestButton kind="email" />
          </div>
        </section>

        {/* Flutter */}
        <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Flutter (shop assistant)</h2>
              <p className="mt-1 text-sm text-muted">Answers product, payment, delivery and order questions on every page.</p>
            </div>
            <Status ok={assistantReady}>{groqReady ? "Groq" : assistantFallback ?? "Built-in only"}</Status>
          </div>
          <p className="mt-3 text-sm text-muted">
            {groqReady
              ? `Primary model: ${assistantModel}. Falls back to ${assistantFallback ?? "the built-in catalogue"} automatically.`
              : assistantFallback
                ? `Groq is not set; Flutter is answering through ${assistantFallback}. Add GROQ_API_KEY for the fastest replies.`
                : "No model key is set. Flutter still answers from the catalogue, but cannot hold a conversation."}
          </p>
          <div className="mt-3">
            <TestButton kind="assistant" />
          </div>
        </section>

        {/* payments */}
        <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">EFT payments</h2>
              <p className="mt-1 text-sm text-muted">The bank details and QR on every customer’s pay page.</p>
            </div>
            <Status ok={!!bank}>{bank ? "Connected" : "Not set up"}</Status>
          </div>
          <p className="mt-3 text-sm text-muted">
            {bank ? `${bank.bankName} · ${masked}` : "Run `pnpm secrets` to add your account, then `pnpm secrets --push`."}
          </p>
          <Link href="/admin" className="mt-3 inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm font-semibold hover:border-rose hover:text-rose">
            See paid orders
          </Link>
        </section>

        {/* whatsapp */}
        <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">WhatsApp</h2>
              <p className="mt-1 text-sm text-muted">Every button on the site points here.</p>
            </div>
            <Status ok={!!(settings.whatsapp || settings.whatsappLink)}>
              {settings.whatsapp || settings.whatsappLink ? "Connected" : "Missing"}
            </Status>
          </div>
          <p className="mt-3 break-all text-sm text-muted">{settings.whatsapp || settings.whatsappLink || "No link yet."}</p>
          {!settings.whatsapp && (
            <p className="mt-2 rounded-xl bg-gold-soft px-3 py-2 text-xs font-medium text-gold-ink">
              Add the phone number in Settings to let each page prefill a relevant message. The QR link keeps working until then.
            </p>
          )}
          <Link href="/admin/content/settings" className="mt-3 inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm font-semibold hover:border-rose hover:text-rose">
            Edit contact details
          </Link>
        </section>

        {/* accounting */}
        <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Accounting</h2>
              <p className="mt-1 text-sm text-muted">Export orders for Xero, Sage, QuickBooks or your bookkeeper.</p>
            </div>
            <Status ok>Ready</Status>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href="/api/admin/orders.csv" className="inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm font-semibold hover:border-rose hover:text-rose">
              Download orders CSV
            </a>
            <a href="/api/admin/orders.csv?format=accounting" className="inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm font-semibold hover:border-rose hover:text-rose">
              Download for bookkeeping
            </a>
          </div>
        </section>
      </div>

      {/* google sheets */}
      <section className="mt-6 rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Google Sheets</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Every new order can be copied into a spreadsheet you already own. No login dance: paste one URL and it works.
            </p>
          </div>
          <Status ok={!!connectors.sheetsUrl}>{connectors.sheetsUrl ? "Connected" : "Not set up"}</Status>
        </div>

        <details className="mt-4 rounded-2xl bg-bg p-4 text-sm">
          <summary className="cursor-pointer font-semibold">How to get the URL (two minutes, one time)</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
            <li>Make a Google Sheet and add a header row: reference, placed, customer, phone, email, items, total.</li>
            <li>In that sheet: Extensions → Apps Script.</li>
            <li>
              Paste this, replacing the header names if you changed them:
              <pre className="mt-1 overflow-x-auto rounded-xl bg-ink p-3 text-[11px] leading-relaxed text-white">{`function doPost(e) {
  var d = JSON.parse(e.postData.contents);
  SpreadsheetApp.getActiveSheet().appendRow([
    d.reference, d.placed, d.customer, d.phone,
    d.email, d.items, d.total
  ]);
  return ContentService.createTextOutput("ok");
}`}</pre>
            </li>
            <li>Deploy → New deployment → Web app → Execute as <b>Me</b>, access <b>Anyone</b> → copy the URL.</li>
            <li>Paste it below and press Send a test.</li>
          </ol>
        </details>

        <EditorForm action={saveConnectors} className="mt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <T name="sheetsUrl" label="Apps Script web app URL" defaultValue={connectors.sheetsUrl} placeholder="https://script.google.com/macros/s/…/exec" />
            <T name="accountEmail" label="Bookkeeper's email (optional)" defaultValue={connectors.accountEmail} hint="Where they should get the monthly export." />
          </div>
        </EditorForm>
        <div className="mt-3">
          <TestButton kind="sheets" />
        </div>
      </section>

      {/* courier */}
      <section className="mt-6 rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Courier &amp; delivery</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Set your courier and the tracking link shape once. Then on any order you just type the waybill number and the
              customer gets a working “track my parcel” button.
            </p>
          </div>
          <Status ok={!!connectors.trackingTemplate}>{connectors.trackingTemplate ? "Ready" : "Optional"}</Status>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <T name="courierName" label="Courier you use" defaultValue={connectors.courierName} placeholder="The Courier Guy / Pargo / PostNet" hint="Shown to the customer." />
          <T
            name="trackingTemplate"
            label="Tracking link, with {tracking} where the waybill goes"
            defaultValue={connectors.trackingTemplate}
            placeholder="https://www.thecourierguy.co.za/track/{tracking}"
            hint="We swap {tracking} for the number you type on the order."
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          {[
            ["The Courier Guy", "https://www.thecourierguy.co.za/track/{tracking}"],
            ["Pargo", "https://pargo.co.za/track/{tracking}"],
            ["PostNet", "https://www.postnet.co.za/track/{tracking}"],
          ].map(([name, url]) => (
            <span key={name} className="rounded-full bg-surface px-3 py-1.5 text-muted">
              {name}: <code className="text-[11px]">{url}</code>
            </span>
          ))}
        </div>
      </section>

      {/* socials */}
      <section className="mt-6 rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Social media</h2>
            <p className="mt-1 text-sm text-muted">Your handles, and a ready-made caption for each piece.</p>
          </div>
          <Status ok={!!(settings.instagram || settings.facebook || settings.tiktok)}>
            {[settings.instagram, settings.facebook, settings.tiktok].filter(Boolean).length} connected
          </Status>
        </div>

        <ul className="mt-4 grid gap-2 sm:grid-cols-3">
          {[
            ["Instagram", settings.instagram],
            ["Facebook", settings.facebook],
            ["TikTok", settings.tiktok],
          ].map(([label, url]) => (
            <li key={label} className="rounded-xl bg-bg p-3">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">{label}</p>
              {url ? (
                <a href={url} target="_blank" rel="noopener noreferrer" className="mt-1 block truncate text-sm font-semibold text-rose hover:underline">
                  {url.replace(/^https?:\/\/(www\.)?/, "")}
                </a>
              ) : (
                <Link href="/admin/content/settings" className="mt-1 block text-sm font-semibold text-muted hover:text-rose">
                  Add a link
                </Link>
              )}
            </li>
          ))}
        </ul>

        <div className="mt-4 rounded-2xl bg-bg p-4">
          <p className="text-sm font-semibold">Post-a-piece helper</p>
          <p className="mt-1 text-xs text-muted">
            Copy a caption with the price and a link to the piece — paste it straight into Instagram, TikTok or Facebook.
          </p>
          <ShareHelper pieces={sharePieces} />
        </div>
      </section>

      <p className="mt-6 text-xs text-muted">
        Stuck? Every connector here is optional — the shop sells fine with just WhatsApp and EFT.
      </p>
    </Container>
  );
}
