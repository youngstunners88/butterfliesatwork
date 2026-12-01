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
 * The one way to build a WhatsApp href.
 *
 * A real phone number is preferred because it lets each page prefill a useful message
 * ("I'm interested in the Bible Bookmark"). The owner's wa.me/message link (from their QR)
 * is the fallback when no digits are set — it works, but cannot carry page context.
 */
export function whatsappHref(contact: { whatsapp: string; whatsappLink: string }, message?: string) {
  if (contact.whatsapp) return whatsappLink(contact.whatsapp, message);
  return contact.whatsappLink;
}

/** JSON-LD is injected as raw HTML: escape the three characters that could end the script tag. */
export function serializeJsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

// Public site URL. Prefer the explicit NEXT_PUBLIC_SITE_URL; on Vercel fall back to the
// platform's production hostname so pay-page QR codes and the Turnstile hostname check are
// correct even before the owner sets the final domain. (Server-side only fallback; client
// bundles still need NEXT_PUBLIC_SITE_URL, which Vercel inlines at build time.)
export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

/** Preview deploys (placeholder content) stay out of search engines until launch. Set NEXT_PUBLIC_NOINDEX=1. */
export const noIndex = process.env.NEXT_PUBLIC_NOINDEX === "1";

/** Keystatic can only save in production when its GitHub app is configured. */
export const keystaticEnabled = process.env.NODE_ENV !== "production" || !!process.env.NEXT_PUBLIC_KEYSTATIC_GITHUB_APP_SLUG;
