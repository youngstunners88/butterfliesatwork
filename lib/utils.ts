import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

const zar = new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 0 });

export function formatPrice(amount: number, from = false) {
  return `${from ? "From " : ""}${zar.format(amount)}`;
}

/** wa.me link with a prefilled message. `number` is digits only, international format (27...). */
export function whatsappLink(number: string, message?: string) {
  const digits = number.replace(/\D/g, "");
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/** Preview deploys (placeholder content) stay out of search engines until launch. Set NEXT_PUBLIC_NOINDEX=1. */
export const noIndex = process.env.NEXT_PUBLIC_NOINDEX === "1";

/** Keystatic can only save in production when its GitHub app is configured. */
export const keystaticEnabled = process.env.NODE_ENV !== "production" || !!process.env.NEXT_PUBLIC_KEYSTATIC_GITHUB_APP_SLUG;
