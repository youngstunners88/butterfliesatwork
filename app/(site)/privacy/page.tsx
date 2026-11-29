import type { Metadata } from "next";
import { Container, PageIntro } from "@/components/ui";
import { getSettings } from "@/lib/content";

export const metadata: Metadata = { title: "Privacy (POPIA)", description: "How we handle your personal information." };

export default async function PrivacyPage() {
  const s = (await getSettings());
  return (
    <>
      <PageIntro title="Privacy notice" />
      <Container className="max-w-3xl space-y-5 text-muted [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink">
        <p>{s.businessName} respects your privacy and handles personal information in line with the Protection of Personal Information Act (POPIA).</p>
        <h2>What we collect</h2>
        <p>When you send an order, booking or enquiry we collect what you give us: your name, phone/WhatsApp number, email (optional), delivery address (for orders) and suburb (for nail bookings), plus any notes.</p>
        <h2>Why we use it</h2>
        <p>Only to reply to you, confirm and fulfil your order or appointment, and arrange courier delivery. We never sell your information or add you to marketing lists without your permission.</p>
        <h2>Who sees it</h2>
        <p>Our team, our email provider (which delivers form messages to us), and, for orders, the courier company that delivers your parcel.</p>
        <h2>How long we keep it</h2>
        <p>Only as long as needed for your order/booking and our legal record-keeping.</p>
        <h2>Photos</h2>
        <p>We only publish photos of people, clients&apos; hands, logos or collaborators&apos; work with written consent.</p>
        <h2>Your rights</h2>
        <p>You can ask to see, correct or delete your information at any time. Email <a className="text-rose underline" href={`mailto:${s.email}`}>{s.email}</a>.</p>
        <p className="text-sm">Last updated: November 2026.</p>
      </Container>
    </>
  );
}
