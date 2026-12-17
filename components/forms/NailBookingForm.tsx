"use client";
import { MapPin } from "lucide-react";
import { useState } from "react";
import { submitBooking } from "@/lib/forms/actions";
import { useOfflineForm } from "./useOfflineForm";
import { type OpeningHours, type TimeWindow, windowsForDate } from "@/lib/hours";
import { Check, ErrorSummary, Field, FormMessage, Honeypot, Select, Submit, TextArea } from "./fields";
import { Turnstile } from "./Turnstile";

export function NailBookingForm({
  services,
  initialService,
  timeWindows,
  openingHours,
  minDate,
  nailAreaDetail,
  bookingHours,
}: {
  services: { value: string; label: string }[];
  initialService?: string;
  timeWindows: TimeWindow[];
  openingHours: OpeningHours;
  minDate: string;
  nailAreaDetail: string;
  bookingHours: string;
}) {
  const [state, action] = useOfflineForm("booking", submitBooking);
  const v = state?.values ?? {};
  const e = state?.errors ?? {};
  // Only offer slots that fit the chosen day's opening hours (Sat closes 13:00, Sun closed).
  // Without JS every slot shows and the server action enforces the same rule.
  const [date, setDate] = useState(v.date ?? "");
  const slots = windowsForDate(date, openingHours, timeWindows);
  const closedDay = !!date && slots.length === 0;

  return (
    <form action={action} className="relative space-y-8" noValidate>
      <Honeypot />
      <Turnstile action="nail-booking" />
      {/* Service-area rule at the point of booking (brief §6) */}
      <div className="flex gap-3 rounded-2xl bg-sage-soft p-4 text-sage-ink">
        <MapPin className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <p><strong className="font-semibold">Johannesburg &amp; surrounds only.</strong> {nailAreaDetail}</p>
      </div>
      <ErrorSummary errors={state?.errors} />
      <FormMessage message={state?.message} tone={state?.queued ? "info" : "error"} />

      <fieldset className="space-y-5">
        <legend className="text-xl font-semibold">Your appointment</legend>
        <Select name="service" label="Service" required defaultValue={v.service ?? initialService ?? ""} error={e.service} placeholder="Choose a service" options={services} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field name="date" label="Preferred date" type="date" min={minDate} required defaultValue={v.date} onChange={(ev) => setDate(ev.currentTarget.value)} error={e.date} hint={bookingHours} />
          <Select
            name="timeWindow"
            label="Preferred time"
            required
            defaultValue={v.timeWindow ?? ""}
            error={e.timeWindow ?? (closedDay && !e.date ? "We're closed that day. Please choose another date." : undefined)}
            placeholder="Choose a time"
            options={slots.map((t) => ({ value: t.label, label: t.label }))}
          />
        </div>
        <Field name="altDate" label="Alternative date" type="date" min={minDate} defaultValue={v.altDate} error={e.altDate} className="sm:max-w-[calc(50%-0.625rem)]" />
        <Field name="suburb" label="Your suburb / area" autoComplete="address-level3" required defaultValue={v.suburb} error={e.suburb} placeholder="e.g. Randburg" />
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="text-xl font-semibold">Your details</legend>
        <Field name="name" label="Full name" autoComplete="name" required defaultValue={v.name} error={e.name} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field name="phone" label="WhatsApp / phone" type="tel" autoComplete="tel" inputMode="tel" required defaultValue={v.phone} error={e.phone} hint="We confirm bookings on WhatsApp." />
          <Field name="email" label="Email" type="email" autoComplete="email" defaultValue={v.email} error={e.email} />
        </div>
        <Field name="inspo" label="Inspiration link" type="url" defaultValue={v.inspo} placeholder="Instagram / Pinterest link" />
        <TextArea name="notes" label="Notes" rows={3} defaultValue={v.notes} placeholder="Length, shape, colours, allergies…" />
        <Check name="areaAck" defaultChecked={v.areaAck === "on"} error={e.areaAck} label="I'm in Johannesburg or the surrounding areas." />
      </fieldset>

      <div className="space-y-3">
        <Submit>Send booking request</Submit>
        <p className="text-sm text-muted">This is a booking request. Your slot is confirmed only when we reply on WhatsApp.</p>
      </div>
    </form>
  );
}
