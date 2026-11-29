import type { Metadata } from "next";
import { HeroUnfold } from "@/components/brand/HeroUnfold";
import { ButtonLink, Container } from "@/components/ui";
import { getSettings } from "@/lib/content";
import { whatsappHref } from "@/lib/utils";

export const metadata: Metadata = { title: "Thank you", robots: { index: false } };

const COPY = {
  order: {
    title: "Your order request is in!",
    body: "This isn't a confirmed order yet, and no payment has been taken. We'll check availability and send you the total, including the courier cost (paid by you), before anything is made or sent.",
    next: { href: "/beaded-crafts", label: "Keep browsing" },
  },
  custom: {
    title: "Your custom request is in!",
    body: "We'll look at your idea and come back with a price, timeline and courier quote. Nothing is made until you approve.",
    next: { href: "/our-work", label: "See more of our work" },
  },
  booking: {
    title: "Booking request received!",
    body: "Your slot is confirmed only once we reply. We'll check the date and time you chose and confirm on WhatsApp, or suggest the closest available time.",
    next: { href: "/nails", label: "Back to nail services" },
  },
  contact: {
    title: "Thanks for reaching out!",
    body: "Your message is with us and we'll get back to you soon.",
    next: { href: "/", label: "Back to home" },
  },
} as const;

type Props = { searchParams: Promise<{ type?: string }> };

export default async function ThankYouPage({ searchParams }: Props) {
  const { type } = await searchParams;
  const c = COPY[(type as keyof typeof COPY) in COPY ? (type as keyof typeof COPY) : "contact"];
  const s = (await getSettings());
  return (
    <Container className="max-w-2xl pt-8 pb-28 text-center sm:py-24">
      <HeroUnfold className="mx-auto w-28 sm:w-44" />
      <h1 className="mt-5 text-3xl font-semibold text-balance sm:mt-8 sm:text-4xl">{c.title}</h1>
      <p className="mt-4 text-lg text-muted">{c.body}</p>
      <p className="mt-3 font-medium">{s.responsePromise}</p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <ButtonLink href={c.next.href}>{c.next.label}</ButtonLink>
        <ButtonLink href={whatsappHref(s, "Hi! I just sent a request on your website.")} variant="secondary" target="_blank" rel="noopener noreferrer">
          Message us on WhatsApp
        </ButtonLink>
      </div>
    </Container>
  );
}
