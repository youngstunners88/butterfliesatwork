import { z } from "zod";

export const ORDER_STATUSES = [
  "new", // just placed, nothing paid
  "awaiting_payment", // customer sent to the bank details / pay page
  "paid", // owner confirmed the money landed
  "making", // in production
  "shipped", // courier collected
  "delivered", // customer has it
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const statusLabel: Record<OrderStatus, string> = {
  new: "New",
  awaiting_payment: "Awaiting payment",
  paid: "Paid",
  making: "Being made",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** Tailwind classes per status, used by both the admin dashboard and the customer pay page. */
export const statusTone: Record<OrderStatus, string> = {
  new: "bg-sky-soft text-sky-ink",
  awaiting_payment: "bg-gold-soft text-gold-ink",
  paid: "bg-sage-soft text-sage-ink",
  making: "bg-lilac-soft text-lilac-ink",
  shipped: "bg-sky-soft text-sky-ink",
  delivered: "bg-sage text-white",
  cancelled: "bg-surface text-muted",
};

export const orderItemSchema = z.object({
  slug: z.string(),
  name: z.string(),
  sku: z.string().default(""),
  price: z.number().nonnegative(),
  quantity: z.number().int().positive().max(100),
  /** "Colour: Pink" */
  option: z.string().default(""),
});

export const customerSchema = z.object({
  name: z.string().trim().min(2, "Please tell us your name"),
  email: z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email")),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s()-]{8,18}$/, "Please enter a valid phone number"),
  address: z.string().trim().min(8, "We need a delivery address for the courier"),
  city: z.string().trim().min(2, "Town or city please"),
  province: z.string().trim().min(2, "Please choose a province"),
  postalCode: z.string().trim().regex(/^\d{4}$/, "4-digit postal code"),
  notes: z.string().trim().max(1000).default(""),
  /** Optional: join the list for new drops. Never pre-ticked. */
  marketingOptIn: z.boolean().default(false),
});

export const orderSchema = z.object({
  id: z.string(),
  /** What the customer must type into their EFT reference. */
  reference: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  status: z.enum(ORDER_STATUSES),
  items: z.array(orderItemSchema).min(1),
  customer: customerSchema,
  subtotal: z.number().nonnegative(),
  /** null until the owner has quoted it. */
  courier: z.number().nonnegative().nullable().default(null),
  /** Courier + waybill, filled in when the parcel goes out. */
  shipping: z
    .object({
      courier: z.string().default(""),
      tracking: z.string().default(""),
      sentAt: z.string().nullable().default(null),
    })
    .default({ courier: "", tracking: "", sentAt: null }),
  payment: z
    .object({
      method: z.enum(["eft", "whatsapp"]),
      paidAt: z.string().nullable().default(null),
      confirmedBy: z.string().nullable().default(null),
      proof: z
        .object({
          filename: z.string(),
          contentType: z.string(),
          bytes: z.number(),
          storedKey: z.string(),
          uploadedAt: z.string(),
        })
        .nullable()
        .default(null),
    })
    .default({ method: "eft", paidAt: null, confirmedBy: null, proof: null }),
  timeline: z.array(z.object({ at: z.string(), status: z.enum(ORDER_STATUSES), note: z.string().default("") })).default([]),
});

export type Order = z.infer<typeof orderSchema>;
export type OrderItem = z.infer<typeof orderItemSchema>;
export type Customer = z.infer<typeof customerSchema>;

export const orderTotal = (o: Pick<Order, "subtotal" | "courier">) => o.subtotal + (o.courier ?? 0);
