import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

const zar = new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 0 });

export function formatPrice(amount: number, from = false) {
  return `${from ? "From " : ""}${zar.format(amount)}`;
}

/** Nail service price as shown to customers. Unconfirmed prices never show a number. */
export function servicePriceLabel(s: { price: number; priceFrom: boolean; priceConfirmed: boolean }) {
  return s.priceConfirmed ? formatPrice(s.price, s.priceFrom) : "Price on request";
}

/**
 * wa.me link with a prefilled message.
 * Accepts a local SA number (0821234567), +27…, 0027… or digits already in international form.
 */
export function whatsappLink(number: string, message?: string) {
  let digits = number.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 10) digits = `27${digits.slice(1)}`;
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

/**
 * The one way to build a WhatsApp href. Prefers the owner's own wa.me/message link (their QR code),
 * which carries its own greeting, so `message` is only used with the digits fallback.
 */
export function whatsappHref(contact: { whatsapp: string; whatsappLink: string }, message?: string) {
  if (contact.whatsappLink) return contact.whatsappLink;
  return whatsappLink(contact.whatsapp, message);
}

/** JSON-LD is injected as raw HTML: escape the three characters that could end the script tag. */
export function serializeJsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/** Preview deploys (placeholder content) stay out of search engines until launch. Set NEXT_PUBLIC_NOINDEX=1. */
export const noIndex = process.env.NEXT_PUBLIC_NOINDEX === "1";

/** Keystatic can only save in production when its GitHub app is configured. */
export const keystaticEnabled = process.env.NODE_ENV !== "production" || !!process.env.NEXT_PUBLIC_KEYSTATIC_GITHUB_APP_SLUG;
