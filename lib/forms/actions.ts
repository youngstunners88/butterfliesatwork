"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getNailService, getProduct, getSettings } from "@/lib/content";
import { dayKind, todayISO, windowFits } from "@/lib/hours";
import { rateLimit } from "@/lib/rate-limit";
import { saveLead } from "@/lib/leads";
import { clientIp, headerSafe } from "@/lib/request";
import { verifyTurnstile } from "@/lib/turnstile";
import { servicePriceLabel } from "@/lib/utils";
import { sendEmail } from "./email";
import { bookingSchema, contactSchema, orderSchema } from "./schemas";

export type FormState = { ok: false; message?: string; errors?: Record<string, string>; values?: Record<string, string>; queued?: boolean } | null;

/* ---------- spam + abuse guards ---------- */
function isSpam(fd: FormData) {
  return String(fd.get("company") ?? "") !== ""; // honeypot
}

/**
 * Durable, Cloudflare-aware throttle. Counts only VALID submissions, so people correcting a
 * typo are never blocked. Limit: 5 per 10 minutes per IP, per form, and 20 per hour overall.
 */
async function guard(scope: string, fd: FormData, action?: string): Promise<FormState> {
  const ip = await clientIp();
  const short = await rateLimit(scope, ip, 5, 10 * 60);
  const long = await rateLimit(`${scope}-hour`, ip, 20, 60 * 60);
  if (!short.ok || !long.ok) {
    const mins = Math.max(1, Math.ceil(Math.max(short.retryAfter, long.retryAfter) / 60));
    return {
      ok: false,
      message: `Too many requests. Please try again in about ${mins} minute${mins === 1 ? "" : "s"}, or message us on WhatsApp.`,
      values: toValues(fd),
    };
  }
  if (!(await verifyTurnstile(fd.get("cf-turnstile-response"), ip, action))) {
    return {
      ok: false,
      message: "The spam check didn't complete. Please try again, or message us on WhatsApp.",
      values: toValues(fd),
    };
  }
  return null;
}

function toValues(fd: FormData) {
  const v: Record<string, string> = {};
  fd.forEach((val, key) => {
    if (typeof val === "string" && key !== "company" && key !== "cf-turnstile-response" && !key.startsWith("$ACTION") && Object.keys(v).length < 30) v[key] = val.slice(0, 4000);
  });
  return v;
}

function fieldErrors(err: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "form");
    out[k] ??= i.message;
  }
  return out;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
function table(rows: [string, string | number | undefined][]) {
  return `<table cellpadding="6" style="border-collapse:collapse;font-family:sans-serif;font-size:14px">${rows
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `<tr><td style="color:#6b5d57;vertical-align:top"><b>${esc(k)}</b></td><td>${esc(String(v)).replace(/\n/g, "<br>")}</td></tr>`)
    .join("")}</table>`;
}

const FAIL = "We couldn't send your request just now. Please try again, or send it to us on WhatsApp.";

/* ---------- Order / custom request ---------- */
export async function submitOrder(_prev: FormState, fd: FormData): Promise<FormState> {
  if (isSpam(fd)) redirect("/thank-you?type=order");

  const parsed = orderSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error), values: toValues(fd) };
  const d = parsed.data;
  if (d.type === "custom" && d.description.length < 10) {
    return { ok: false, errors: { description: "Tell us a bit about what you'd like made" }, values: toValues(fd) };
  }
  const product = d.item ? (await getProduct(d.item)) : undefined;
  if (d.type === "product" && !product?.available) return { ok: false, errors: { item: "Please choose an available product." }, values: toValues(fd) };
  const s = (await getSettings());
  const itemLabel = product ? `${product.name} (R${product.price}${product.priceFrom ? "+" : ""})` : d.item || "Custom piece";

  const limited = await guard("form-order", fd, "order-request");
  if (limited) return limited;

  let result;
  try {
    result = await saveLead({
      type: "order",
      name: d.name,
      phone: d.phone,
      email: d.email,
      summary: `${itemLabel}${d.option ? ` · ${d.option}` : ""}${d.quantity > 1 ? ` × ${d.quantity}` : ""}`,
      fields: [
        { label: "Item", value: itemLabel },
        { label: "Option", value: d.option },
        { label: "Quantity", value: String(d.quantity) },
        { label: "Description", value: d.description },
        { label: "Colours", value: d.colours },
        { label: "Needed by", value: d.neededBy },
        { label: "Budget", value: d.budget },
        { label: "Phone", value: d.phone },
        { label: "Email", value: d.email },
        { label: "Delivery address", value: `${d.address}
${d.city}, ${d.province}, ${d.postalCode}` },
        { label: "Notes", value: d.notes },
      ].filter((f) => f.value),
    });
  } catch (e) {
    console.error("[forms] could not save order lead", (e as Error).message);
    return { ok: false, message: FAIL, values: toValues(fd) };
  }

  const { lead, created } = result;
  if (!created) redirect(`/thank-you?type=${d.type === "custom" ? "custom" : "order"}`);

  const sent = await sendEmail({
    to: process.env.OWNER_EMAIL || s.email, // OWNER_EMAIL = optional override of settings.email
    replyTo: d.email || undefined,
    subject: headerSafe(`New ${d.type === "custom" ? "custom order" : "order"} request: ${itemLabel} from ${d.name} [${lead.id}]`, 160),
    html:
      `<h2>New ${d.type} request</h2>` +
      table([
        ["Item", itemLabel], ["Option", d.option], ["Quantity", d.quantity], ["Description", d.description], ["Colours", d.colours],
        ["Needed by", d.neededBy], ["Budget", d.budget], ["Name", d.name], ["Phone", d.phone], ["Email", d.email],
        ["Delivery address", `${d.address}\n${d.city}, ${d.province}, ${d.postalCode}`], ["Notes", d.notes],
      ]) +
      `<p>Next step: confirm availability + courier quote with the customer on WhatsApp.</p>`,
  });
  if (!sent) console.warn(`[forms] order lead ${lead.id} saved, but the owner email failed`);

  if (d.email) {
    await sendEmail({
      to: d.email,
      subject: `We've got your request · ${s.businessName}`,
      html: `<p>Hi ${esc(d.name)},</p><p>Thank you for your request for <b>${esc(itemLabel)}</b>. This is not a confirmed order yet, and no payment has been taken.</p><p>${esc(s.responsePromise)} We'll confirm availability, timing and the courier cost (paid by you) before anything is made or sent.</p><p>With care,<br>${esc(s.businessName)}</p>`,
    });
  }
  redirect(`/thank-you?type=${d.type === "custom" ? "custom" : "order"}`);
}

/* ---------- Nail booking request ---------- */
export async function submitBooking(_prev: FormState, fd: FormData): Promise<FormState> {
  if (isSpam(fd)) redirect("/thank-you?type=booking");

  const parsed = bookingSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error), values: toValues(fd) };
  const d = parsed.data;
  const today = todayISO();
  if (d.date <= today) return { ok: false, errors: { date: "Please choose a date from tomorrow onwards" }, values: toValues(fd) };

  const s = (await getSettings());
  const kind = dayKind(d.date)!;
  const alternate = dayKind(d.altDate);
  if (d.altDate && (!alternate || d.altDate <= today || s.openingHours[alternate].closed)) {
    return { ok: false, errors: { altDate: "Please choose a future alternative date when we're open." }, values: toValues(fd) };
  }
  if (s.openingHours[kind].closed) return { ok: false, errors: { date: "We're closed that day. Please choose another date." }, values: toValues(fd) };
  const slot = s.timeWindows.find((w) => w.label === d.timeWindow);
  if (!slot) return { ok: false, errors: { timeWindow: "Please choose one of the listed times" }, values: toValues(fd) };
  if (!windowFits(slot, s.openingHours[kind])) {
    return { ok: false, errors: { timeWindow: `That time is outside our hours on that day (${s.bookingHours}). Please choose another.` }, values: toValues(fd) };
  }
  const service = (await getNailService(d.service));
  if (!service) return { ok: false, errors: { service: "Please choose a listed service." }, values: toValues(fd) };
  const label = service ? `${service.name} (${servicePriceLabel(service)}, ~${service.durationMins} min)` : d.service;

  const limited = await guard("form-booking", fd, "nail-booking");
  if (limited) return limited;

  let result;
  try {
    result = await saveLead({
      type: "booking",
      name: d.name,
      phone: d.phone,
      email: d.email,
      summary: `${service?.name ?? d.service} · ${d.date} ${d.timeWindow}`,
      fields: [
        { label: "Service", value: label },
        { label: "Preferred date", value: d.date },
        { label: "Time", value: d.timeWindow },
        { label: "Alternative date", value: d.altDate },
        { label: "Suburb/area", value: d.suburb },
        { label: "Phone", value: d.phone },
        { label: "Email", value: d.email },
        { label: "Inspiration", value: d.inspo },
        { label: "Notes", value: d.notes },
      ].filter((f) => f.value),
    });
  } catch (e) {
    console.error("[forms] could not save booking lead", (e as Error).message);
    return { ok: false, message: FAIL, values: toValues(fd) };
  }

  const { lead, created } = result;
  if (!created) redirect("/thank-you?type=booking");

  const sent = await sendEmail({
    to: process.env.OWNER_EMAIL || s.email, // OWNER_EMAIL = optional override of settings.email
    replyTo: d.email || undefined,
    subject: headerSafe(`New nail booking request: ${service?.name ?? d.service} on ${d.date} from ${d.name} [${lead.id}]`, 160),
    html:
      `<h2>New nail booking request</h2>` +
      table([
        ["Service", label], ["Preferred date", d.date], ["Time", d.timeWindow], ["Alternative date", d.altDate], ["Suburb/area", d.suburb],
        ["Name", d.name], ["Phone", d.phone], ["Email", d.email], ["Inspiration", d.inspo], ["Notes", d.notes],
      ]) +
      `<p>Customer confirmed they are in Johannesburg & surrounds. Next step: confirm the slot on WhatsApp.</p>`,
  });
  if (!sent) console.warn(`[forms] booking lead ${lead.id} saved, but the owner email failed`);

  if (d.email) {
    await sendEmail({
      to: d.email,
      subject: `Booking request received · ${s.businessName}`,
      html: `<p>Hi ${esc(d.name)},</p><p>Thanks for your booking request for <b>${esc(label)}</b> on <b>${esc(d.date)}</b> (${esc(d.timeWindow)}).</p><p><b>Your slot is only confirmed once we reply.</b> ${esc(s.responsePromise)}</p><p>With care,<br>${esc(s.businessName)}</p>`,
    });
  }
  redirect("/thank-you?type=booking");
}

/* ---------- General enquiry ---------- */
export async function submitContact(_prev: FormState, fd: FormData): Promise<FormState> {
  if (isSpam(fd)) redirect("/thank-you?type=contact");

  const parsed = contactSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error), values: toValues(fd) };
  const d = parsed.data;
  if (!d.phone && !d.email) return { ok: false, errors: { phone: "Please give us a phone number or email so we can reply" }, values: toValues(fd) };

  const s = (await getSettings());
  const limited = await guard("form-contact", fd, "contact");
  if (limited) return limited;

  let result;
  try {
    result = await saveLead({
      type: "contact",
      name: d.name,
      phone: d.phone,
      email: d.email,
      summary: `[${d.topic}] ${d.message.slice(0, 100)}`,
      fields: [
        { label: "Topic", value: d.topic },
        { label: "Phone", value: d.phone },
        { label: "Email", value: d.email },
        { label: "Message", value: d.message },
      ].filter((f) => f.value),
    });
  } catch (e) {
    console.error("[forms] could not save contact lead", (e as Error).message);
    return { ok: false, message: FAIL, values: toValues(fd) };
  }

  const { lead, created } = result;
  if (!created) redirect("/thank-you?type=contact");

  const sent = await sendEmail({
    to: process.env.OWNER_EMAIL || s.email, // OWNER_EMAIL = optional override of settings.email
    replyTo: d.email || undefined,
    subject: headerSafe(`New enquiry (${d.topic}) from ${d.name} [${lead.id}]`, 160),
    html: `<h2>New enquiry</h2>` + table([["Topic", d.topic], ["Name", d.name], ["Phone", d.phone], ["Email", d.email], ["Message", d.message]]),
  });
  if (!sent) console.warn(`[forms] contact lead ${lead.id} saved, but the owner email failed`);
  redirect("/thank-you?type=contact");
}
