import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Clock, Inbox, Mail, MessageCircle, Phone, Trash2 } from "lucide-react";
import { Container } from "@/components/ui";
import { isSignedIn } from "@/lib/auth";
import { listLeads, type Lead, type LeadType } from "@/lib/leads";
import { removeLead, toggleLead } from "@/lib/admin/lead-actions";
import { cn, whatsappLink } from "@/lib/utils";

export const metadata: Metadata = { title: "Inbox", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const TYPE: Record<LeadType, { label: string; tone: string }> = {
  order: { label: "Order request", tone: "bg-gold-soft text-gold-ink" },
  booking: { label: "Nail booking", tone: "bg-lilac-soft text-lilac-ink" },
  contact: { label: "Enquiry", tone: "bg-sky-soft text-sky-ink" },
};

function LeadCard({ lead }: { lead: Lead }) {
  const meta = TYPE[lead.type] ?? TYPE.contact;
  const wa = lead.phone ? whatsappLink(lead.phone, `Hi ${lead.name.split(" ")[0]}, it's Butterflies @ Work about your ${meta.label.toLowerCase()}.`) : "";

  return (
    <article className={cn("rounded-[var(--radius-card)] bg-white p-5 ring-1", lead.handledAt ? "ring-line/60 opacity-80" : "ring-line")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className={cn("inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider", meta.tone)}>{meta.label}</span>
          <h2 className="mt-2 text-lg font-semibold">{lead.name}</h2>
          <p className="mt-0.5 text-sm text-muted">{lead.summary}</p>
        </div>
        <div className="text-right">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
            {lead.handledAt ? <CheckCircle2 className="h-3.5 w-3.5 text-sage" aria-hidden="true" /> : <Clock className="h-3.5 w-3.5 text-gold" aria-hidden="true" />}
            {lead.handledAt ? "Handled" : "New"}
          </p>
          <p className="mt-1 text-xs text-muted">{new Date(lead.createdAt).toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" })}</p>
          <p className="mt-1 font-mono text-[11px] text-muted">{lead.id}</p>
        </div>
      </div>

      <dl className="mt-4 grid gap-x-6 gap-y-2 border-t border-line pt-4 text-sm sm:grid-cols-2">
        {lead.fields.map((f, i) => (
          <div key={`${f.label}-${i}`} className={f.label === "Message" || f.label === "Description" || f.label === "Notes" ? "sm:col-span-2" : ""}>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{f.label}</dt>
            <dd className="mt-0.5 whitespace-pre-wrap break-words">{f.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        {lead.phone && (
          <a href={`tel:${lead.phone}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-semibold hover:border-rose hover:text-rose">
            <Phone className="h-3.5 w-3.5" aria-hidden="true" /> Call
          </a>
        )}
        {lead.phone && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#1F7A4D] px-3 text-xs font-semibold text-white">
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> WhatsApp
          </a>
        )}
        {lead.email && (
          <a href={`mailto:${lead.email}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-semibold hover:border-rose hover:text-rose">
            <Mail className="h-3.5 w-3.5" aria-hidden="true" /> Email
          </a>
        )}
        <form action={toggleLead}>
          <input type="hidden" name="id" value={lead.id} />
          <input type="hidden" name="handled" value={lead.handledAt ? "0" : "1"} />
          <button className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-semibold hover:border-rose hover:text-rose">
            {lead.handledAt ? "Reopen" : "Mark handled"}
          </button>
        </form>
        <form action={removeLead} className="ml-auto flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={lead.id} />
          <label className="flex items-center gap-1.5 text-[11px] text-muted">
            <input type="checkbox" name="confirm" value="delete" required className="h-3.5 w-3.5 accent-[var(--color-rose)]" /> Delete
          </label>
          <button className="inline-flex min-h-9 items-center gap-1 rounded-full border border-rose/40 px-3 text-xs font-semibold text-rose hover:bg-rose hover:text-white" aria-label="Delete this request">
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
          </button>
        </form>
      </div>
    </article>
  );
}

export default async function InboxPage() {
  if (!(await isSignedIn())) redirect("/admin");
  const leads = await listLeads();
  const open = leads.filter((l) => !l.handledAt);
  const handled = leads.filter((l) => l.handledAt);

  return (
    <Container className="py-8 sm:py-10">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-gold-ink">Dashboard</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Inbox</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Every order request, nail booking and enquiry is saved here — even if an email notification fails. Nothing is lost.
          </p>
        </div>
        <p className="rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-line">
          {open.length} open · {handled.length} handled
        </p>
      </div>

      {leads.length === 0 ? (
        <div className="mt-8 rounded-[var(--radius-card)] bg-white p-10 text-center ring-1 ring-line">
          <Inbox className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold">Nothing waiting</h2>
          <p className="mt-1 text-sm text-muted">New requests from the order, booking and contact forms appear here.</p>
          <Link href="/" className="mt-4 inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm font-semibold hover:border-rose hover:text-rose">
            View the shop
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {open.map((lead) => (
            <LeadCard key={lead.id} lead={lead} />
          ))}
          {open.length > 0 && handled.length > 0 && <h2 className="pt-4 text-sm font-bold uppercase tracking-wider text-muted">Handled</h2>}
          {handled.map((lead) => (
            <LeadCard key={lead.id} lead={lead} />
          ))}
        </div>
      )}
    </Container>
  );
}
