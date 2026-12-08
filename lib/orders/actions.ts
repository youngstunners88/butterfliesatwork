"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { getProduct, getSettings } from "@/lib/content";
import { sniffFile, safeFilename } from "@/lib/files";
import { sendEmail } from "@/lib/forms/email";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, headerSafe } from "@/lib/request";
import { verifyTurnstile } from "@/lib/turnstile";
import { siteUrl } from "@/lib/utils";
import { attachProof, createOrder, getOrder } from "./index";
import { customerSchema, orderTotal, type OrderItem } from "./types";

export type CheckoutState =
  | {
      ok: false;
      message?: string;
      errors?: Record<string, string>;
      values?: Record<string, string>;
    }
  | null;

/** The cart arrives as JSON, but prices are ALWAYS re-read from content. Never trust the browser. */
const cartSchema = z
  .array(
    z.object({
      slug: z.string().max(80),
      quantity: z.number().int().min(1).max(20),
      option: z.string().max(120).default(""),
    }),
  )
  .min(1)
  .max(20);

/* Durable, Cloudflare-aware throttle + optional Turnstile. */
async function checkoutGuard(fd: FormData): Promise<CheckoutState> {
  const ip = await clientIp();
  const short = await rateLimit("checkout", ip, 8, 10 * 60);
  const long = await rateLimit("checkout-hour", ip, 24, 60 * 60);
  if (!short.ok || !long.ok) {
    return {
      ok: false,
      message: "Too many attempts. Please try again in a few minutes, or message us on WhatsApp.",
      values: Object.fromEntries(fd) as Record<string, string>,
    };
  }
  if (!(await verifyTurnstile(fd.get("cf-turnstile-response"), ip, "checkout"))) {
    return {
      ok: false,
      message: "The spam check didn't complete. Please try again, or message us on WhatsApp.",
      values: Object.fromEntries(fd) as Record<string, string>,
    };
  }
  return null;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const money = (n: number) => `R${n.toFixed(2).replace(/\.00$/, "")}`;

function itemsTable(items: OrderItem[]) {
  return `<table cellpadding="7" style="border-collapse:collapse;font-family:sans-serif;font-size:14px">${items
    .map(
      (i) =>
        `<tr><td>${i.quantity} × ${esc(i.name)}${i.option ? `<br><span style="color:#6b5d57;font-size:12px">${esc(i.option)}</span>` : ""}</td><td align="right">${money(i.price * i.quantity)}</td></tr>`,
    )
    .join("")}</table>`;
}

export async function placeOrder(_prev: CheckoutState, fd: FormData): Promise<CheckoutState> {
  const values = Object.fromEntries(fd) as Record<string, string>;

  // honeypot
  if (String(fd.get("company") ?? "") !== "") redirect("/thank-you?type=order");
  const limited = await checkoutGuard(fd);
  if (limited) return limited;

  // 1. cart -> real products
  let cartRaw: unknown;
  try {
    cartRaw = JSON.parse(String(fd.get("items") ?? "[]"));
  } catch {
    return { ok: false, message: "Your basket couldn't be read. Please refresh and try again." };
  }
  const cart = cartSchema.safeParse(cartRaw);
  if (!cart.success || cart.data.length === 0) {
    return { ok: false, message: "Your basket is empty." };
  }

  const items: OrderItem[] = [];
  for (const line of cart.data) {
    const product = (await getProduct(line.slug));
    if (!product || !product.available) {
      return { ok: false, message: `${line.slug} isn't available any more. Please remove it from your basket.` };
    }
    const validOption = product.options.some((o) => line.option.startsWith(`${o.name}: `) && o.values.includes(line.option.slice(o.name.length + 2)));
    items.push({
      slug: product.slug,
      name: product.name,
      sku: product.sku,
      price: product.price,
      quantity: line.quantity,
      option: validOption ? line.option : product.options[0] ? `${product.options[0].name}: ${product.options[0].values[0]}` : "",
    });
  }

  // 2. customer
  const parsed = customerSchema.safeParse({
    name: values.name ?? "",
    email: values.email ?? "",
    phone: values.phone ?? "",
    address: values.address ?? "",
    city: values.city ?? "",
    province: values.province ?? "",
    postalCode: values.postalCode ?? "",
    notes: values.notes ?? "",
    marketingOptIn: values.marketingOptIn === "on",
  });
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0] ?? "form")] ??= i.message;
    return { ok: false, errors, values };
  }

  const s = (await getSettings());
  const subtotal = items.reduce((n, i) => n + i.price * i.quantity, 0);

  let order;
  try {
    order = await createOrder({ items, customer: parsed.data, subtotal });
  } catch (e) {
    console.error("[orders] could not save the order", e);
    return {
      ok: false,
      message: `We couldn't save your order just now. Please try again, or send it to us on WhatsApp and we'll take it down by hand.`,
      values,
    };
  }

  // 2b. mirror the order into the owner's Google Sheet, if they connected one.
  //     `after()` keeps the work alive past the response without delaying the customer.
  after(async () => {
    try {
      const { readConnectorSettings } = await import("@/lib/connectors");
      const { sheetsUrl } = await readConnectorSettings();
      if (!sheetsUrl) return;
      await fetch(sheetsUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          reference: order.reference,
          placed: order.createdAt,
          customer: parsed.data.name,
          phone: parsed.data.phone,
          email: parsed.data.email,
          items: items.map((i) => `${i.quantity}x ${i.name}${i.option ? ` (${i.option})` : ""}`).join("; "),
          total: subtotal,
        }),
        signal: AbortSignal.timeout(8000),
      });
    } catch (e) {
      console.error("[sheets] mirror failed", (e as Error).message);
    }
  });

  // 3. tell the owner and the customer. Never block the order on email.
  await sendEmail({
    to: process.env.OWNER_EMAIL || s.email,
    replyTo: parsed.data.email,
    subject: headerSafe(`New order ${order.reference} - ${money(subtotal)} - ${parsed.data.name}`, 160),
    html:
      `<h2 style="font-family:Georgia,serif">New order ${esc(order.reference)}</h2>` +
      itemsTable(items) +
      `<p style="font-family:sans-serif"><b>Subtotal ${money(subtotal)}</b><br>Courier still to be quoted.</p>` +
      `<p style="font-family:sans-serif">` +
      `<b>${esc(parsed.data.name)}</b><br>${esc(parsed.data.phone)}<br>${esc(parsed.data.email)}<br>` +
      `${esc(parsed.data.address)}<br>${esc(parsed.data.city)}, ${esc(parsed.data.province)}, ${esc(parsed.data.postalCode)}` +
      `</p>` +
      (parsed.data.notes ? `<p style="font-family:sans-serif"><b>Notes:</b> ${esc(parsed.data.notes)}</p>` : "") +
      `<p style="font-family:sans-serif"><a href="${siteUrl}/admin">Open the dashboard</a></p>`,
  });

  await sendEmail({
    to: parsed.data.email,
    subject: headerSafe(`We've got your order ${order.reference} · ${s.businessName}`, 160),
    html:
      `<p>Hi ${esc(parsed.data.name)},</p>` +
      `<p>Thank you. Your order <b>${esc(order.reference)}</b> is in.</p>` +
      itemsTable(items) +
      `<p><b>Subtotal ${money(subtotal)}.</b> Courier is quoted separately and paid by you.</p>` +
      `<p>Next: pay by EFT using <b>${esc(order.reference)}</b> as your reference. ${payLine()}</p>` +
      `<p><a href="${siteUrl}/pay/${order.reference}">Open your payment page</a> for the bank details, QR code and proof upload.</p>` +
      `<p>${esc(s.responsePromise)}</p>` +
      `<p>With care,<br>${esc(s.businessName)}</p>`,
  });

  redirect(`/pay/${order.reference}`);
}

function payLine() {
  return process.env.BAW_BANK_ACCOUNT_NUMBER
    ? "Our banking details are on your payment page."
    : "We'll send our banking details to you shortly.";
}

export type TrackState =
  | { ok: true; order: { reference: string; status: string; total: number; itemCount: number; placed: string; hasProof: boolean; courierQuoted: boolean } }
  | { ok: false; message: string }
  | null;

/** Public order lookup used by /track. Same rate limit and email check as Flutter. */
export async function trackOrder(_prev: TrackState, fd: FormData): Promise<TrackState> {
  const reference = String(fd.get("reference") ?? "").trim().slice(0, 40);
  const email = String(fd.get("email") ?? "").trim().slice(0, 200);
  if (!reference || !email) return { ok: false, message: "Enter your order number and the email you used." };
  const found = await lookupOrder(reference, email);
  if (!found) {
    return {
      ok: false,
      message: "We couldn't match that order number with that email. Check the confirmation from us, or message us on WhatsApp.",
    };
  }
  return { ok: true, order: found };
}

export type ProofState = { ok: false; message?: string } | { ok: true; message: string } | null;

const MAX_PROOF_BYTES = 6 * 1024 * 1024;

export async function uploadProof(_prev: ProofState, fd: FormData): Promise<ProofState> {
  const ip = await clientIp();
  const limit = await rateLimit("proof", ip, 10, 60 * 60);
  if (!limit.ok) return { ok: false, message: "Too many uploads. Please try again later, or WhatsApp us the proof." };
  if (!(await verifyTurnstile(fd.get("cf-turnstile-response"), ip, "proof-of-payment"))) {
    return { ok: false, message: "The spam check didn't complete. Please try again, or WhatsApp us the proof." };
  }

  const id = String(fd.get("orderId") ?? "").trim().toUpperCase();
  const file = fd.get("proof");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Please choose a screenshot or PDF of your payment." };
  if (file.size > MAX_PROOF_BYTES) return { ok: false, message: "That file is over 6 MB. Please send a smaller screenshot." };

  // Cap uploads per order as well as per IP: a leaked screenshot link or an
  // enumerating script should not be able to churn storage on one reference.
  const perOrder = await rateLimit("proof-order", id, 5, 60 * 60);
  if (!perOrder.ok) return { ok: false, message: "Too many uploads for this order. Please WhatsApp us the proof instead." };

  const existing = await getOrder(id);
  if (!existing) return { ok: false, message: "We couldn't find that order. Check the reference and try again." };
  if (existing.payment.paidAt || ["paid", "making", "shipped", "delivered", "cancelled"].includes(existing.status)) {
    return { ok: true, message: "This order is already marked paid — there's nothing else to send. Thank you!" };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const safe = sniffFile(bytes);
  if (!safe || !["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"].includes(safe.contentType)) {
    return { ok: false, message: "Please upload a JPG, PNG, WebP, HEIC photo or a PDF." };
  }

  const order = await attachProof(id, {
    filename: safeFilename(file.name, `proof.${safe.ext}`),
    contentType: safe.contentType,
    bytes,
  });
  if (!order) return { ok: false, message: "We couldn't find that order. Check the reference and try again." };

  const s = await getSettings();
  await sendEmail({
    to: process.env.OWNER_EMAIL || s.email,
    replyTo: order.customer.email,
    subject: headerSafe(`Proof of payment for ${order.reference} from ${order.customer.name}`, 160),
    html: `<p><b>${esc(order.reference)}</b> — ${esc(order.customer.name)} uploaded proof of payment (${money(orderTotal(order))}).</p><p>Check it on the dashboard: /admin</p>`,
  });

  return { ok: true, message: "Thank you — we've got it. We'll confirm as soon as the payment clears." };
}

/** Used by the assistant to answer "where is my order?" without a human.
 *  Requires the reference AND the email the order was placed with, so a guessed
 *  reference doesn't leak anyone's order. Rate-limited against enumeration. */
export async function lookupOrder(reference: string, email: string) {
  const ip = await clientIp();
  const allowed = await rateLimit("order-lookup", ip, 12, 10 * 60);
  if (!allowed.ok) return null;

  const ref = reference.trim().toUpperCase().slice(0, 40);
  const addr = email.trim().toLowerCase().slice(0, 200);
  if (!/^BAW-[A-Z0-9-]+$/.test(ref) || !addr) return null;

  const order = await getOrder(ref);
  if (!order) return null;
  if (order.customer.email.toLowerCase() !== addr) return null;
  return {
    reference: order.reference,
    status: order.status,
    total: orderTotal(order),
    itemCount: order.items.reduce((n, i) => n + i.quantity, 0),
    placed: order.createdAt,
    hasProof: !!order.payment.proof,
    courierQuoted: order.courier !== null,
  };
}
