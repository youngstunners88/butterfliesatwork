"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isSignedIn } from "@/lib/auth";
import { writeCustomerMeta } from "@/lib/crm";
import { CONNECTORS_KEY, readConnectorSettings } from "@/lib/connectors";
import { store } from "@/lib/orders/store";
import { getSettings } from "@/lib/content";
import { sendEmail } from "@/lib/forms/email";

async function requireAdmin() {
  if (!(await isSignedIn())) redirect("/admin");
}

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

export async function saveCustomer(fd: FormData) {
  await requireAdmin();
  const id = str(fd.get("id"));
  if (!/^[a-f0-9]{12}$/.test(id)) return;
  const tags = str(fd.get("tags"))
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 8);
  await writeCustomerMeta(id, { tags, notes: str(fd.get("notes")).slice(0, 1000) });
  revalidatePath(`/admin/crm/${id}`);
  redirect(`/admin/crm/${id}?saved=1`);
}

/* --------------------------------------------------------------- connectors */

export type ConnectorState = { ok: boolean; message: string } | null;

export async function saveConnectors(_prev: ConnectorState, fd: FormData): Promise<ConnectorState> {
  await requireAdmin();
  const sheetsUrl = str(fd.get("sheetsUrl"));
  if (sheetsUrl && !/^https:\/\/script\.google\.com\//.test(sheetsUrl)) {
    return { ok: false, message: "A Google Apps Script URL starts with https://script.google.com/…" };
  }
  await (await store()).set(
    CONNECTORS_KEY,
    JSON.stringify({
      sheetsUrl,
      accountEmail: str(fd.get("accountEmail")).slice(0, 200),
      courierName: str(fd.get("courierName")).slice(0, 60),
      trackingTemplate: str(fd.get("trackingTemplate")).slice(0, 300),
    }),
  );
  revalidatePath("/admin/connectors");
  return { ok: true, message: "Saved." };
}

/** Sends a sample row to the owner's Google Sheet so they can see it working. */
export async function testSheets(): Promise<ConnectorState> {
  await requireAdmin();
  const { sheetsUrl } = await readConnectorSettings();
  if (!sheetsUrl) return { ok: false, message: "Add your Apps Script URL first." };
  if (!/^https:\/\/script\.google\.com\//.test(sheetsUrl)) {
    return { ok: false, message: "That connector address is not a Google Apps Script URL. Save it again." };
  }
  try {
    const res = await fetch(sheetsUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        test: true,
        reference: "TEST-0001",
        placed: new Date().toISOString(),
        customer: "Test Customer",
        phone: "0000000000",
        email: "test@example.com",
        items: "1 x Test piece",
        total: 0,
      }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok
      ? { ok: true, message: "Sent. Check your spreadsheet for a TEST-0001 row." }
      : { ok: false, message: `Google replied ${res.status}. Check the deployment is set to “Anyone”.` };
  } catch (e) {
    return { ok: false, message: `Couldn't reach Google: ${(e as Error).message}` };
  }
}

/** Courier + waybill on an order. Builds the customer's tracking link from the template. */
export async function saveTracking(fd: FormData) {
  await requireAdmin();
  const id = str(fd.get("id"));
  if (!id) return;
  const { getOrder, updateOrder } = await import("@/lib/orders");
  const order = await getOrder(id);
  if (!order) return;
  await updateOrder(id, {
    shipping: {
      courier: str(fd.get("courier")).slice(0, 60),
      tracking: str(fd.get("tracking")).slice(0, 80),
      sentAt: order.shipping?.sentAt ?? new Date().toISOString(),
    },
  });
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath(`/pay/${id}`);
  redirect(`/admin/orders/${id}?tracked=1`);
}

/** Owner-facing: prove which model is actually answering, without exposing the key. */
export async function testAssistant(): Promise<ConnectorState> {
  await requireAdmin();
  const { probeAssistant } = await import("@/lib/assistant/status");
  const result = await probeAssistant();
  return result;
}

export async function testEmail(): Promise<ConnectorState> {
  await requireAdmin();
  if (!process.env.RESEND_API_KEY) {
    return { ok: false, message: "RESEND_API_KEY is missing. Run `pnpm secrets` and push it to the host." };
  }
  const s = await getSettings();
  const { emailStatus } = await import("@/lib/email/status");
  const status = await emailStatus();
  if (!status.verified) return { ok: false, message: status.detail };
  const to = process.env.OWNER_EMAIL || s.email;
  const ok = await sendEmail({
    to,
    subject: "Test email from your dashboard",
    html: "<p>If you can read this, order notifications will reach you.</p>",
  });
  if (ok) return { ok: true, message: `Sent to ${to}.` };
  return {
    ok: false,
    message: process.env.FROM_EMAIL
      ? "Resend rejected the email. Check that FROM_EMAIL uses a domain verified in Resend (run `pnpm email:status`)."
      : "The key is set, but FROM_EMAIL is missing. Verify your domain in Resend, then set FROM_EMAIL (run `pnpm email:status`).",
  };
}
