"use client";
import { useState } from "react";
import { submitOrder } from "@/lib/forms/actions";
import { useOfflineForm } from "./useOfflineForm";
import { Check, ErrorSummary, Field, FormMessage, Honeypot, Select, Submit, TextArea } from "./fields";
import { Turnstile } from "./Turnstile";

const PROVINCES = ["Gauteng", "Western Cape", "KwaZulu-Natal", "Eastern Cape", "Free State", "Limpopo", "Mpumalanga", "North West", "Northern Cape"];

export type OrderableProduct = { slug: string; name: string; priceLabel: string; options: { name: string; values: string[] }[] };

export function OrderRequestForm({
  products,
  initialItem,
  initialType,
  courierDetail,
}: {
  products: OrderableProduct[];
  initialItem?: string;
  initialType: "product" | "custom";
  courierDetail: string;
}) {
  const [state, action] = useOfflineForm("order", submitOrder);
  const v = state?.values ?? {};
  const e = state?.errors ?? {};
  const type = (v.type as "product" | "custom") ?? initialType;
  const [item, setItem] = useState(v.item ?? initialItem ?? "");
  const selected = products.find((p) => p.slug === item);
  const optionValues = selected?.options.flatMap((o) => o.values.map((val) => ({ value: `${o.name}: ${val}`, label: `${o.name}: ${val}` }))) ?? [];

  return (
    <form action={action} className="relative space-y-8" noValidate>
      <Honeypot />
      <Turnstile action="order-request" />
      <input type="hidden" name="type" value={type} />
      <ErrorSummary errors={state?.errors} />
      <FormMessage message={state?.message} tone={state?.queued ? "info" : "error"} />

      <fieldset className="space-y-5">
        <legend className="text-xl font-semibold">{type === "custom" ? "Your custom piece" : "What you'd like"}</legend>
        {type === "product" ? (
          <>
            <Select
              name="item"
              label="Product"
              required
              value={item}
              onChange={(ev) => setItem(ev.target.value)}
              error={e.item}
              placeholder="Choose a product"
              options={products.map((p) => ({ value: p.slug, label: `${p.name} (${p.priceLabel})` }))}
            />
            {optionValues.length > 0 && <Select name="option" label="Size / option" defaultValue={v.option} options={optionValues} placeholder="Choose an option" />}
          </>
        ) : (
          <>
            <Select
              name="item"
              label="Start from"
              defaultValue={item}
              placeholder="Something new, from scratch"
              options={products.map((p) => ({ value: p.slug, label: `${p.name} (${p.priceLabel})` }))}
            />
            <TextArea name="description" label="Describe your piece" required defaultValue={v.description} error={e.description} placeholder="e.g. a bracelet and matching phone charm in gold and blush, for a birthday" />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field name="colours" label="Colours" defaultValue={v.colours} />
              <Field name="neededBy" label="Needed by" type="date" defaultValue={v.neededBy} />
            </div>
            <Field name="budget" label="Budget (optional)" defaultValue={v.budget} maxLength={40} placeholder="Not sure yet is fine" />
          </>
        )}
        <Field name="quantity" label="Quantity" type="number" inputMode="numeric" min={1} max={200} required defaultValue={v.quantity ?? "1"} error={e.quantity} className="max-w-[10rem]" />
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="text-xl font-semibold">Your details</legend>
        <Field name="name" label="Full name" autoComplete="name" required defaultValue={v.name} error={e.name} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field name="phone" label="WhatsApp / phone" type="tel" autoComplete="tel" inputMode="tel" required defaultValue={v.phone} error={e.phone} hint="We'll confirm your order here." />
          <Field name="email" label="Email" type="email" autoComplete="email" defaultValue={v.email} error={e.email} hint="For an email copy of your request." />
        </div>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="text-xl font-semibold">Delivery (South Africa)</legend>
        <p className="text-muted">{courierDetail}</p>
        <Field name="address" label="Street address" autoComplete="street-address" required defaultValue={v.address} error={e.address} />
        <div className="grid gap-5 sm:grid-cols-3">
          <Field name="city" label="Town / city" autoComplete="address-level2" required defaultValue={v.city} error={e.city} />
          <Select name="province" label="Province" required defaultValue={v.province ?? ""} error={e.province} placeholder="Choose" options={PROVINCES.map((p) => ({ value: p, label: p }))} />
          <Field name="postalCode" label="Postal code" autoComplete="postal-code" inputMode="numeric" required defaultValue={v.postalCode} error={e.postalCode} />
        </div>
        <TextArea name="notes" label="Anything else?" defaultValue={v.notes} rows={3} />
        <Check name="courierAck" defaultChecked={v.courierAck === "on"} error={e.courierAck} label="I understand the courier cost is extra, paid by me, and confirmed before anything ships." />
      </fieldset>

      <div className="space-y-3">
        <Submit>{type === "custom" ? "Send custom request" : "Send order request"}</Submit>
        <p className="text-sm text-muted">This is a request, not a payment. We&apos;ll confirm the price, timing and courier cost with you first.</p>
      </div>
    </form>
  );
}
