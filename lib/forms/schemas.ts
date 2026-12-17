import { dayKind } from "@/lib/hours";
import { PROVINCES } from "@/lib/forms/locations";
import { z } from "zod";

/**
 * Form schemas, shared by the server actions (lib/forms/actions.ts) and the offline outbox
 * route (app/api/outbox). Kept out of the "use server" module so a route handler can import
 * them too. Every free-text field has an upper bound so a 10 MB body can never be stored or
 * emailed (security audit #6).
 */
export const phone = z.string().trim().max(20).refine((value) => /^(?:0|\+27|27)[1-8]\d{8}$/.test(value.replace(/[\s()-]/g, "")), "Please enter a South African phone number");
export const optionalEmail = z.union([z.literal(""), z.email("Please enter a valid email").max(254)]);

const date = z.string().refine((value) => dayKind(value) !== null, "Please pick a valid date");
const optionalDate = z.union([z.literal(""), date]).default("");

export const orderSchema = z.object({
  type: z.enum(["product", "custom"]),
  item: z.string().trim().max(120).default(""),
  option: z.string().trim().max(120).default(""),
  quantity: z.coerce.number().int().min(1, "At least 1").max(200, "For more than 200 pieces, message us on WhatsApp"),
  description: z.string().trim().max(2000).default(""),
  colours: z.string().trim().max(200).default(""),
  neededBy: optionalDate,
  budget: z.string().trim().max(40).default(""),
  name: z.string().trim().min(2, "Please tell us your name").max(120, "That name is too long"),
  phone,
  email: optionalEmail,
  address: z.string().trim().min(8, "We need a delivery address for the courier quote").max(300, "That address is too long"),
  city: z.string().trim().min(2, "Town or city please").max(120, "That city name is too long"),
  province: z.enum(PROVINCES),
  postalCode: z.string().trim().regex(/^\d{4}$/, "4-digit postal code"),
  notes: z.string().trim().max(1000).default(""),
  courierAck: z.literal("on", { error: "Please confirm you understand courier costs are extra" }),
});

export const bookingSchema = z.object({
  service: z.string().trim().min(1, "Please choose a service").max(120),
  date,
  timeWindow: z.string().trim().min(1, "Please choose a time").max(60),
  altDate: optionalDate,
  suburb: z.string().trim().min(2, "Which suburb/area are you in?").max(120, "That area name is too long"),
  name: z.string().trim().min(2, "Please tell us your name").max(120, "That name is too long"),
  phone,
  email: optionalEmail,
  inspo: z.string().trim().max(300).default(""),
  notes: z.string().trim().max(1000).default(""),
  areaAck: z.literal("on", { error: "Our nail services are for Johannesburg & surrounds only. Please confirm" }),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Please tell us your name").max(120, "That name is too long"),
  phone: z.union([z.literal(""), phone]),
  email: optionalEmail,
  topic: z.enum(["beaded", "custom", "nails", "other"]),
  message: z.string().trim().min(10, "A little more detail helps us reply properly").max(4000, "That message is too long — please shorten it or WhatsApp us"),
});

export type OrderData = z.infer<typeof orderSchema>;
export type BookingData = z.infer<typeof bookingSchema>;
export type ContactData = z.infer<typeof contactSchema>;
