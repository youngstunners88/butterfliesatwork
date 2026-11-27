import type { Metadata } from "next";
import { Mail, MapPin, MessageCircle, Truck } from "lucide-react";
import { BeadDivider } from "@/components/brand/BeadDivider";
import { ContactForm } from "@/components/forms/ContactForm";
import { Container, Eyebrow } from "@/components/ui";
import { getAbout, getSettings } from "@/lib/content";
import { whatsappLink } from "@/lib/utils";

export const metadata: Metadata = {
  title: "About & Contact",
  description: "Who we are and how to reach us. WhatsApp, email or send an enquiry. Nails in Johannesburg & surrounds; products shipped across SA.",
};

export default function AboutContactPage() {
  const about = getAbout();
  const s = getSettings();
  return (
    <>
      <Container className="grid gap-10 pt-10 sm:pt-16 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
        <div>
          <Eyebrow>About us</Eyebrow>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">{about.headline}</h1>
          <div className="mt-6 space-y-4 text-lg text-muted">
            {about.story.map((p, i) => <p key={i}>{p}</p>)}
          </div>
          <p className="mt-6 text-[15px] italic text-muted">{about.founders}</p>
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
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">Let&apos;s talk</h2>
          <p className="mt-3 text-muted">{s.responsePromise}</p>
          <ul className="mt-8 space-y-4">
            <li>
              <a href={whatsappLink(s.whatsapp, "Hi Butterflies @ Work!")} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-[var(--shadow-soft)] hover:text-rose">
                <MessageCircle className="h-5 w-5 text-[#1F7A4D]" aria-hidden="true" /> <span className="font-semibold">WhatsApp us</span>
              </a>
            </li>
            <li>
              <a href={`mailto:${s.email}`} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-[var(--shadow-soft)] hover:text-rose">
                <Mail className="h-5 w-5 text-rose" aria-hidden="true" /> <span className="font-semibold">{s.email}</span>
              </a>
            </li>
          </ul>
          <h3 className="mt-10 font-semibold">Where we work</h3>
          <ul className="mt-3 space-y-3 text-[15px]">
            <li className="flex gap-3"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-sage" aria-hidden="true" /><span><strong>Nails:</strong> Johannesburg &amp; surrounds only. {s.bookingHours}.</span></li>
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
