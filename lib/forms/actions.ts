"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getNailService, getProduct, getSettings } from "@/lib/content";
import { dayKind, windowFits } from "@/lib/hours";
import { servicePriceLabel } from "@/lib/utils";
import { sendEmail } from "./email";

export type FormState = { ok: false; message?: string; errors?: Record<string, string>; values?: Record<string, string> } | null;

const phone = z.string().trim().regex(/^[+\d][\d\s()-]{8,18}$/, "Please enter a valid phone number");
const optionalEmail = z.union([z.literal(""), z.email("Please enter a valid email")]);

const orderSchema = z.object({
  type: z.enum(["product", "custom"]),
  item: z.string().trim().max(120).default(""),
  option: z.string().trim().max(120).default(""),
  quantity: z.coerce.number().int().min(1, "At least 1").max(200, "For more than 200 pieces, message us on WhatsApp"),
  description: z.string().trim().max(2000).default(""),
  colours: z.string().trim().max(200).default(""),
  neededBy: z.string().trim().max(20).default(""),
  budget: z.string().trim().max(40).default(""),
  name: z.string().trim().min(2, "Please tell us your name"),
  phone,
  email: optionalEmail,
  address: z.string().trim().min(8, "We need a delivery address for the courier quote"),
  city: z.string().trim().min(2, "Town or city please"),
  province: z.string().trim().min(2, "Please choose a province"),
  postalCode: z.string().trim().regex(/^\d{4}$/, "4-digit postal code"),
  notes: z.string().trim().max(1000).default(""),
  courierAck: z.literal("on", { error: "Please confirm you understand courier costs are extra" }),
});

const bookingSchema = z.object({
  service: z.string().trim().min(1, "Please choose a service"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Please pick a date"),
  timeWindow: z.string().trim().min(1, "Please choose a time"),
  altDate: z.string().default(""),
  suburb: z.string().trim().min(2, "Which suburb/area are you in?"),
  name: z.string().trim().min(2, "Please tell us your name"),
  phone,
  email: optionalEmail,
  inspo: z.string().trim().max(300).default(""),
  notes: z.string().trim().max(1000).default(""),
  areaAck: z.literal("on", { error: "Our nail services are for Johannesburg & surrounds only. Please confirm" }),
});

const contactSchema = z.object({
  name: z.string().trim().min(2, "Please tell us your name"),
  phone: z.union([z.literal(""), phone]),
  email: optionalEmail,
  topic: z.enum(["beaded", "custom", "nails", "other"]),
  message: z.string().trim().min(10, "A little more detail helps us reply properly"),
});

/* ---------- spam + abuse guards ---------- */
const hits = new Map<string, number[]>(); // per-instance; good enough for v1 (swap for Upstash/KV if spam appears)
function isSpam(fd: FormData) {
  return String(fd.get("company") ?? "") !== ""; // honeypot
}
/** Counts only VALID submissions, so people correcting typos are never blocked. */
async function rateLimited(fd: FormData): Promise<FormState> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  if (recent.length >= 5) return { ok: false, message: "Too many requests. Please try again in a few minutes, or WhatsApp us.", values: toValues(fd) };
  hits.set(ip, [...recent, now]);
  return null;
}

function toValues(fd: FormData) {
  const v: Record<string, string> = {};
  fd.forEach((val, key) => {
    if (typeof val === "string" && key !== "company") v[key] = val;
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
  const s = (await getSettings());
  const itemLabel = product ? `${product.name} (R${product.price}${product.priceFrom ? "+" : ""})` : d.item || "Custom piece";

  const limited = await rateLimited(fd);
  if (limited) return limited;
  const sent = await sendEmail({
    to: process.env.OWNER_EMAIL || s.email, // OWNER_EMAIL = optional override of settings.email
    replyTo: d.email || undefined,
    subject: `New ${d.type === "custom" ? "custom order" : "order"} request: ${itemLabel} from ${d.name}`,
    html:
      `<h2>New ${d.type} request</h2>` +
      table([
        ["Item", itemLabel], ["Option", d.option], ["Quantity", d.quantity], ["Description", d.description], ["Colours", d.colours],
        ["Needed by", d.neededBy], ["Budget", d.budget], ["Name", d.name], ["Phone", d.phone], ["Email", d.email],
        ["Delivery address", `${d.address}\n${d.city}, ${d.province}, ${d.postalCode}`], ["Notes", d.notes],
      ]) +
      `<p>Next step: confirm availability + courier quote with the customer on WhatsApp.</p>`,
  });
  if (!sent) return { ok: false, message: FAIL, values: toValues(fd) };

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
  const today = new Date().toISOString().slice(0, 10);
  if (d.date <= today) return { ok: false, errors: { date: "Please choose a date from tomorrow onwards" }, values: toValues(fd) };

  const s = (await getSettings());
  const kind = dayKind(d.date)!;
  if (s.openingHours[kind].closed) return { ok: false, errors: { date: "We're closed that day. Please choose another date." }, values: toValues(fd) };
  const slot = s.timeWindows.find((w) => w.label === d.timeWindow);
  if (!slot) return { ok: false, errors: { timeWindow: "Please choose one of the listed times" }, values: toValues(fd) };
  if (!windowFits(slot, s.openingHours[kind])) {
    return { ok: false, errors: { timeWindow: `That time is outside our hours on that day (${s.bookingHours}). Please choose another.` }, values: toValues(fd) };
  }
  const service = (await getNailService(d.service));
  const label = service ? `${service.name} (${servicePriceLabel(service)}, ~${service.durationMins} min)` : d.service;

  const limited = await rateLimited(fd);
  if (limited) return limited;
  const sent = await sendEmail({
    to: process.env.OWNER_EMAIL || s.email, // OWNER_EMAIL = optional override of settings.email
    replyTo: d.email || undefined,
    subject: `New nail booking request: ${service?.name ?? d.service} on ${d.date} from ${d.name}`,
    html:
      `<h2>New nail booking request</h2>` +
      table([
        ["Service", label], ["Preferred date", d.date], ["Time", d.timeWindow], ["Alternative date", d.altDate], ["Suburb/area", d.suburb],
        ["Name", d.name], ["Phone", d.phone], ["Email", d.email], ["Inspiration", d.inspo], ["Notes", d.notes],
      ]) +
      `<p>Customer confirmed they are in Johannesburg & surrounds. Next step: confirm the slot on WhatsApp.</p>`,
  });
  if (!sent) return { ok: false, message: FAIL, values: toValues(fd) };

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
  const limited = await rateLimited(fd);
  if (limited) return limited;
  const sent = await sendEmail({
    to: process.env.OWNER_EMAIL || s.email, // OWNER_EMAIL = optional override of settings.email
    replyTo: d.email || undefined,
    subject: `New enquiry (${d.topic}) from ${d.name}`,
    html: `<h2>New enquiry</h2>` + table([["Topic", d.topic], ["Name", d.name], ["Phone", d.phone], ["Email", d.email], ["Message", d.message]]),
  });
  if (!sent) return { ok: false, message: FAIL, values: toValues(fd) };
  redirect("/thank-you?type=contact");
}
