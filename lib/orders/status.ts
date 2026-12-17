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
