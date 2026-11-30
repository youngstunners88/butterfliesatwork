"use client";

import { useActionState } from "react";
import { testAssistant, testEmail, testSheets, type ConnectorState } from "@/lib/admin/crm-actions";
import { cn } from "@/lib/utils";

function Result({ state }: { state: ConnectorState }) {
  if (!state) return null;
  return (
    <p role="status" className={cn("mt-2 rounded-xl px-3 py-2 text-sm font-medium", state.ok ? "bg-sage-soft text-sage-ink" : "bg-rose-soft text-rose-dark")}>
      {state.message}
    </p>
  );
}

const LABEL: Record<"email" | "sheets" | "assistant", string> = {
  email: "Send a test",
  sheets: "Send a test",
  assistant: "Test Flutter",
};

export function TestButton({ kind }: { kind: "email" | "sheets" | "assistant" }) {
  const [state, action, pending] = useActionState<ConnectorState, FormData>(
    async () => (kind === "email" ? testEmail() : kind === "sheets" ? testSheets() : testAssistant()),
    null,
  );
  return (
    <form action={action}>
      <button
        disabled={pending}
        className="inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm font-semibold hover:border-rose hover:text-rose disabled:opacity-60"
      >
        {pending ? "Testing…" : LABEL[kind]}
      </button>
      <Result state={state} />
    </form>
  );
}
