"use client";
import { submitContact } from "@/lib/forms/actions";
import { useOfflineForm } from "./useOfflineForm";
import { ErrorSummary, Field, FormMessage, Honeypot, Select, Submit, TextArea } from "./fields";
import { Turnstile } from "./Turnstile";

export function ContactForm() {
  const [state, action] = useOfflineForm("contact", submitContact);
  const v = state?.values ?? {};
  const e = state?.errors ?? {};
  return (
    <form action={action} className="relative space-y-5" noValidate>
      <Honeypot />
      <Turnstile action="contact" />
      <ErrorSummary errors={state?.errors} />
      <FormMessage message={state?.message} tone={state?.queued ? "info" : "error"} />
      <Field name="name" label="Name" autoComplete="name" required defaultValue={v.name} error={e.name} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field name="phone" label="WhatsApp / phone" type="tel" autoComplete="tel" defaultValue={v.phone} error={e.phone} />
        <Field name="email" label="Email" type="email" autoComplete="email" defaultValue={v.email} error={e.email} />
      </div>
      <Select
        name="topic"
        label="What's it about?"
        required
        defaultValue={v.topic ?? "beaded"}
        options={[
          { value: "beaded", label: "Beaded crafts" },
          { value: "custom", label: "A custom / bedazzled piece" },
          { value: "nails", label: "Nails" },
          { value: "other", label: "Something else" },
        ]}
      />
      <TextArea name="message" label="Message" required defaultValue={v.message} error={e.message} />
      <Submit>Send enquiry</Submit>
    </form>
  );
}
