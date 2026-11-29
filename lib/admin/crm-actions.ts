"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isSignedIn } from "@/lib/auth";
import { writeCustomerMeta } from "@/lib/crm";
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
  if (!id) return;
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

const CONNECTORS_KEY = "connectors/settings";

export type ConnectorSettings = { sheetsUrl: string; accountEmail: string };

export async function readConnectorSettings(): Promise<ConnectorSettings> {
  const raw = await (await store()).get(CONNECTORS_KEY);
  if (!raw) return { sheetsUrl: "", accountEmail: "" };
  try {
    const p = JSON.parse(raw) as Partial<ConnectorSettings>;
    return { sheetsUrl: p.sheetsUrl ?? "", accountEmail: p.accountEmail ?? "" };
  } catch {
    return { sheetsUrl: "", accountEmail: "" };
  }
}

export async function saveConnectors(_prev: ConnectorState, fd: FormData): Promise<ConnectorState> {
  await requireAdmin();
  const sheetsUrl = str(fd.get("sheetsUrl"));
  if (sheetsUrl && !/^https:\/\/script\.google\.com\//.test(sheetsUrl)) {
    return { ok: false, message: "A Google Apps Script URL starts with https://script.google.com/…" };
  }
  await (await store()).set(CONNECTORS_KEY, JSON.stringify({ sheetsUrl, accountEmail: str(fd.get("accountEmail")) }));
  revalidatePath("/admin/connectors");
  return { ok: true, message: "Saved." };
}

/** Sends a sample row to the owner's Google Sheet so they can see it working. */
export async function testSheets(): Promise<ConnectorState> {
  await requireAdmin();
  const { sheetsUrl } = await readConnectorSettings();
  if (!sheetsUrl) return { ok: false, message: "Add your Apps Script URL first." };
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
    });
    return res.ok
      ? { ok: true, message: "Sent. Check your spreadsheet for a TEST-0001 row." }
      : { ok: false, message: `Google replied ${res.status}. Check the deployment is set to “Anyone”.` };
  } catch (e) {
    return { ok: false, message: `Couldn't reach Google: ${(e as Error).message}` };
  }
}

export async function testEmail(): Promise<ConnectorState> {
  await requireAdmin();
  const s = await getSettings();
  const ok = await sendEmail({
    to: process.env.OWNER_EMAIL || s.email,
    subject: "Test email from your dashboard",
    html: "<p>If you can read this, order notifications will reach you.</p>",
  });
  return ok
    ? { ok: true, message: `Sent to ${process.env.OWNER_EMAIL || s.email}.` }
    : { ok: false, message: "Resend isn't configured yet — add RESEND_API_KEY with `pnpm secrets`." };
}
