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
        <p>When you send an order, booking or enquiry we collect what you give us: your name, phone/WhatsApp number, email (optional), delivery address (for orders) and suburb (for nail bookings), plus any notes. Orders also record what you bought and the amount due.</p>
        <p>Our server keeps a short technical log of requests (IP address, browser, page) so we can rate-limit abuse and understand which pages are visited. Pages you visit are counted in aggregate; we do not build advertising profiles.</p>

        <h2>Why we use it</h2>
        <p>Only to reply to you, confirm and fulfil your order or appointment, arrange courier delivery, keep the accounting records the law requires, and stop spam or abuse of the forms. We never sell your information or add you to marketing lists without your permission.</p>

        <h2>Who sees it</h2>
        <p>Our team; the service providers that run the shop (Vercel for hosting and private file storage, Resend for email delivery, Cloudflare for the optional bot check); the courier company that delivers your parcel; and, if you choose to use the chat assistant, the AI provider named below. Each provider only receives what it needs to do that job.</p>
        <p>Order and enquiry records are stored in a private store. Payment screenshots are visible only to the signed-in owner, never to the public.</p>

        <h2>The chat assistant (&ldquo;Flutter&rdquo;)</h2>
        <p>If you type a question into the assistant, your message (and the short conversation around it) is sent to a third-party AI model provider — currently Groq, with OpenRouter or Vercel AI Gateway as fallbacks — so it can write a reply. The assistant is given our catalogue and policies, not your order history. Do not send passwords, card numbers or other sensitive information in the chat.</p>

        <h2>Cookies and similar technology</h2>
        <p>We use one essential cookie to keep the owner signed in to the dashboard, and a local browser store so a form you filled in offline can be sent when your connection returns. We do not use advertising or cross-site tracking cookies. The optional Cloudflare Turnstile check may set its own short-lived cookie to prove you are human.</p>

        <h2>How long we keep it</h2>
        <p>Enquiries and bookings are kept while they are useful and then deleted. Order records are kept for the period required for tax and accounting. You can ask us to delete anything we are not legally required to keep.</p>

        <h2>Where it is processed</h2>
        <p>Our providers may process data outside South Africa (for example in the EU or United States) under their standard data-protection terms. By using the shop you consent to that transfer for the purposes above.</p>

        <h2>Photos</h2>
        <p>We only publish photos of people, clients&apos; hands, logos or collaborators&apos; work with written consent.</p>

        <h2>Security</h2>
        <p>Traffic is encrypted in transit. Access to orders, enquiries and payment proofs requires the owner&apos;s password, and we limit repeated login attempts. If we ever discover a breach that affects your information, we will notify you and the Information Regulator as POPIA requires.</p>

        <h2>Your rights</h2>
        <p>You can ask to see, correct or delete your information at any time. Email <a className="text-rose underline" href={`mailto:${s.email}`}>{s.email}</a>. If you are not satisfied, you may complain to the Information Regulator of South Africa.</p>
        <p className="text-sm">Last updated: December 2026.</p>
      </Container>
    </>
  );
}
