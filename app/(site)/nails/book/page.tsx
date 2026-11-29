import type { Metadata } from "next";
import { NailBookingForm } from "@/components/forms/NailBookingForm";
import { Container, PageIntro } from "@/components/ui";
import { getNailServices, getSettings } from "@/lib/content";
import { servicePriceLabel, whatsappHref } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Book a Nail Appointment",
  description: "Request a nail appointment in Johannesburg & surrounds. Choose your service, date and time. We confirm on WhatsApp.",
};

type Props = { searchParams: Promise<{ service?: string }> };

export default async function BookPage({ searchParams }: Props) {
  const { service } = await searchParams;
  const services = (await getNailServices());
  const settings = (await getSettings());
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const valid = services.some((s) => s.slug === service) ? service : undefined;

  return (
    <>
      <PageIntro eyebrow="Nails" title="Book an appointment">
        <p>Tell us what you&apos;d like and when. {settings.responsePromise}</p>
      </PageIntro>
      <Container className="max-w-3xl">
        <div className="rounded-[2rem] border border-line bg-white p-5 shadow-[var(--shadow-soft)] sm:p-10">
          <NailBookingForm
            services={services.map((s) => ({ value: s.slug, label: `${s.name} (${servicePriceLabel(s)}, ~${s.durationMins} min)` }))}
            initialService={valid}
            timeWindows={settings.timeWindows}
            openingHours={settings.openingHours}
            minDate={tomorrow}
            nailAreaDetail={settings.nailAreaDetail}
            bookingHours={settings.bookingHours}
          />
        </div>
        <p className="mt-6 text-center text-muted">
          Prefer to chat?{" "}
          <a className="font-semibold text-rose underline-offset-4 hover:underline" href={whatsappHref(settings, "Hi! I'd like to book a nail appointment.")} target="_blank" rel="noopener noreferrer">
            Book on WhatsApp
          </a>
        </p>
      </Container>
    </>
  );
}
