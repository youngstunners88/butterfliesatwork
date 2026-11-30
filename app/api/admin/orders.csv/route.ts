import { isSignedIn } from "@/lib/auth";
import { listOrders } from "@/lib/orders";
import { orderTotal, statusLabel } from "@/lib/orders/types";

/** Everything the owner needs for bookkeeping, in one spreadsheet. */
const HEADERS = [
  "order",
  "placed",
  "status",
  "customer",
  "phone",
  "email",
  "address",
  "city",
  "province",
  "postal_code",
  "marketing_opt_in",
  "items",
  "skus",
  "subtotal",
  "courier",
  "total",
  "paid_at",
  "proof_uploaded",
  "notes",
];

const cell = (v: unknown) => {
  let s = v === null || v === undefined ? "" : String(v);
  // Stop spreadsheet formula injection: a customer-supplied "=HYPERLINK(...)" must stay text.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET(request: Request) {
  if (!(await isSignedIn())) return new Response("Sign in first", { status: 401 });

  const orders = await listOrders();

  // A bank-statement shaped export for bookkeeping software.
  if (new URL(request.url).searchParams.get("format") === "accounting") {
    const header = "date,reference,description,contact,gross,transaction_type";
    const lines = orders
      .filter((o) => o.payment.paidAt)
      .sort((a, b) => (a.payment.paidAt ?? "").localeCompare(b.payment.paidAt ?? ""))
      .map((o) =>
        [
          (o.payment.paidAt ?? o.createdAt).slice(0, 10),
          o.reference,
          `Butterflies @ Work order ${o.reference} - ${o.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")}`,
          o.customer.name,
          orderTotal(o),
          "EFT received",
        ]
          .map(cell)
          .join(","),
      );
    return new Response([header, ...lines].join("\r\n"), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="butterflies-accounting-${new Date().toISOString().slice(0, 10)}.csv"`,
        "cache-control": "no-store",
      },
    });
  }
  const rows = orders.map((o) =>
    [
      o.reference,
      o.createdAt,
      statusLabel[o.status],
      o.customer.name,
      o.customer.phone,
      o.customer.email,
      o.customer.address,
      o.customer.city,
      o.customer.province,
      o.customer.postalCode,
      o.customer.marketingOptIn ? "yes" : "no",
      o.items.map((i) => `${i.quantity}x ${i.name}${i.option ? ` (${i.option})` : ""}`).join("; "),
      o.items.map((i) => i.sku).filter(Boolean).join("; "),
      o.subtotal,
      o.courier ?? "",
      orderTotal(o),
      o.payment.paidAt ?? "",
      o.payment.proof ? "yes" : "no",
      o.customer.notes,
    ]
      .map(cell)
      .join(","),
  );

  const csv = [HEADERS.join(","), ...rows].join("\r\n");
  const stamp = new Date().toISOString().slice(0, 10);

  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="butterflies-orders-${stamp}.csv"`,
      "cache-control": "no-store",
    },
  });
}
