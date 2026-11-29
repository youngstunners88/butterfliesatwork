import type { Metadata } from "next";
import { Clock, MapPin, Truck } from "lucide-react";
import { BeadDivider } from "@/components/brand/BeadDivider";
import { ContactForm } from "@/components/forms/ContactForm";
import { Container, Eyebrow } from "@/components/ui";
import { getAbout, getSettings } from "@/lib/content";
import { ContactBlock } from "@/components/layout/ContactBlock";
import { formatOpeningHours } from "@/lib/hours";

export const metadata: Metadata = {
  title: "About & Contact",
  description: "Who we are and how to reach us. WhatsApp, email or send an enquiry. Nails in Johannesburg & surrounds; products shipped across SA.",
};

export default async function AboutContactPage() {
  const about = (await getAbout());
  const s = (await getSettings());
  return (
    <>
      <Container className="grid gap-10 pt-10 sm:pt-16 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
        <div>
          <Eyebrow>About us</Eyebrow>
          <h1 className="mt-2 text-4xl font-semibold text-balance sm:text-5xl">{about.headline}</h1>
          <div className="mt-6 space-y-4 text-lg text-muted">
            {about.story.map((p, i) => <p key={i}>{p}</p>)}
          </div>
          <p className="mt-6 border-l-2 border-gold pl-4 font-semibold text-ink">{about.founders}</p>
        </div>
        {about.values.length > 0 && (
          <ul className="grid content-start gap-4">
            {about.values.map((v, i) => (
              <li key={v.title} className="reveal rounded-[var(--radius-card)] border border-line bg-white p-5" style={{ ["--i" as string]: i }}>
                <h2 className="font-semibold">{v.title}</h2>
                <p className="mt-1 text-muted">{v.text}</p>
              </li>
            ))}
          </ul>
        )}
      </Container>

      <BeadDivider className="my-16" />

      <Container className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16" >
        <div id="contact" className="scroll-mt-24">
          <Eyebrow>Contact</Eyebrow>
          <h2 className="mt-2 text-3xl font-semibold">Let&apos;s talk</h2>
          <p className="mt-3 text-muted">{s.responsePromise}</p>
          <div className="mt-8">
            <ContactBlock settings={s} variant="cards" message="Hi Butterflies @ Work!" />
          </div>
          <ul className="mt-6 space-y-2 text-[15px] text-muted">
            <li className="flex gap-3"><Clock className="mt-0.5 h-5 w-5 shrink-0 text-sage" aria-hidden="true" /><span>{formatOpeningHours(s.openingHours)}</span></li>
            {/* Street address only once the owner has approved publishing it (settings.address) */}
            <li className="flex gap-3"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-sage" aria-hidden="true" /><span>{s.address || "Johannesburg South"}</span></li>
          </ul>
          <h3 className="mt-10 font-semibold">Where we work</h3>
          <ul className="mt-3 space-y-3 text-[15px]">
            <li className="flex gap-3"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-sage" aria-hidden="true" /><span><strong>Nails:</strong> Johannesburg &amp; surrounds only.</span></li>
            <li className="flex gap-3"><Truck className="mt-0.5 h-5 w-5 shrink-0 text-sage" aria-hidden="true" /><span><strong>Products:</strong> {s.courierDetail}</span></li>
          </ul>
        </div>
        <div className="rounded-[2rem] border border-line bg-white p-5 shadow-[var(--shadow-soft)] sm:p-10">
          <h2 className="mb-6 text-xl font-semibold">Send an enquiry</h2>
          <ContactForm />
        </div>
      </Container>
    </>
  );
}
