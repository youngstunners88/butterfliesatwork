"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isSignedIn } from "@/lib/auth";
import { deleteLead, setLeadHandled } from "@/lib/leads";

async function requireAdmin() {
  if (!(await isSignedIn())) redirect("/admin");
}

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

export async function toggleLead(fd: FormData) {
  await requireAdmin();
  const id = str(fd.get("id"));
  const handled = str(fd.get("handled")) === "1";
  if (!id) return;
  await setLeadHandled(id, handled);
  revalidatePath("/admin/inbox");
  redirect("/admin/inbox");
}

export async function removeLead(fd: FormData) {
  await requireAdmin();
  if (str(fd.get("confirm")) !== "delete") return;
  const id = str(fd.get("id"));
  if (!id) return;
  await deleteLead(id);
  revalidatePath("/admin/inbox");
  redirect("/admin/inbox");
}
