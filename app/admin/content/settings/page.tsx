import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EditorForm, A, T, Toggle } from "@/components/admin/Editor";
import { Container } from "@/components/ui";
import { isSignedIn } from "@/lib/auth";
import { getSettings } from "@/lib/content";
import { saveSettings } from "@/lib/admin/content-actions";

export const metadata: Metadata = { title: "Contact & hours", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function SettingsEditor({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  if (!(await isSignedIn())) redirect("/admin");
  const { saved } = await searchParams;
  const s = await getSettings();

  return (
    <Container className="py-8 sm:py-10">
      <Link href="/admin/content" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All pieces
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">Contact &amp; hours</h1>
      <p className="mt-1 text-sm text-muted">These details appear in the footer, on the booking form and on every receipt.</p>
      {saved && <p className="mt-4 rounded-xl bg-sage-soft px-4 py-3 text-sm font-medium text-sage-ink">Saved. It’s live.</p>}

      <EditorForm action={saveSettings} className="mt-6">
        <div className="space-y-5">
          <section className="rounded-[var(--radius-card)] bg-white p-5 ring:1 ring-line">
            <h2 className="text-lg font-semibold">The shop</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <T name="businessName" label="Business name" defaultValue={s.businessName} required />
              <T name="tagline" label="Tagline" defaultValue={s.tagline} />
              <T name="email" label="Email" type="email" defaultValue={s.email} required />
              <T name="address" label="Street address (optional)" defaultValue={s.address} hint="Leave blank to show only “Johannesburg South”." />
            </div>
          </section>

          <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
            <h2 className="text-lg font-semibold">WhatsApp</h2>
            <p className="mt-1 text-sm text-muted">
              The number is preferred: it lets every page prefill a relevant message. The wa.me link is only used while the number is empty.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <T
                name="whatsapp"
                label="Number (digits only, starting 27)"
                defaultValue={s.whatsapp}
                placeholder="27821234567"
                hint="Example: 082 123 4567 becomes 27821234567."
              />
              <T
                name="whatsappLink"
                label="Or a wa.me link (fallback)"
                defaultValue={s.whatsappLink}
                placeholder="https://wa.me/message/..."
                hint="Leave this as the QR link; it keeps working until the number is filled."
              />
            </div>
          </section>

          <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
            <h2 className="text-lg font-semibold">Opening hours</h2>
            <p className="mt-1 text-sm text-muted">Used for nail bookings and shown in the footer. 24-hour times.</p>
            <div className="mt-4 space-y-4">
              {(
                [
                  ["weekdays", "Monday to Friday"],
                  ["saturday", "Saturday"],
                  ["sunday", "Sunday"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="grid items-end gap-3 sm:grid-cols-[1fr_auto_auto_auto]">
                  <p className="text-sm font-semibold">{label}</p>
                  <T name={`${key}Open`} label="Open" defaultValue={s.openingHours[key].open} className="w-28" />
                  <T name={`${key}Close`} label="Close" defaultValue={s.openingHours[key].close} className="w-28" />
                  <div className="pb-1">
                    <Toggle name={`${key}Closed`} label="Closed" defaultChecked={s.openingHours[key].closed} />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4">
              <T name="bookingHours" label="Booking hours, in words" defaultValue={s.bookingHours} />
            </div>
          </section>

          <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
            <h2 className="text-lg font-semibold">Service area wording</h2>
            <div className="mt-4 space-y-4">
              <T name="nailArea" label="Nails — headline rule" defaultValue={s.nailArea} />
              <A name="nailAreaDetail" label="Nails — longer explanation" rows={2} defaultValue={s.nailAreaDetail} />
              <T name="courierRule" label="Products — headline rule" defaultValue={s.courierRule} />
              <A name="courierDetail" label="Products — longer explanation" rows={2} defaultValue={s.courierDetail} />
              <T name="responsePromise" label="Your reply promise" defaultValue={s.responsePromise} />
            </div>
          </section>

          <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
            <h2 className="text-lg font-semibold">Socials</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <T name="instagram" label="Instagram" defaultValue={s.instagram} placeholder="https://instagram.com/..." />
              <T name="facebook" label="Facebook" defaultValue={s.facebook} placeholder="https://facebook.com/..." />
              <T name="tiktok" label="TikTok" defaultValue={s.tiktok} placeholder="https://tiktok.com/@..." />
            </div>
          </section>
        </div>
      </EditorForm>
    </Container>
  );
}
