"use client";

import { useActionState } from "react";
import { enqueue, type OutboxKind } from "@/lib/outbox";
import type { FormState } from "@/lib/forms/actions";

export const OFFLINE_SAVED_MSG =
  "You’re offline, so we’ve saved this in this tab for up to an hour. Keep it open and reconnect to send.";

/** Next throws these to drive navigation; they must pass through, not be treated as failures. */
const UNSAVED_MSG = "We couldn’t save this request in your browser. Keep this page open and try again when you reconnect.";

const isNextInternal = (e: unknown) => typeof e === "object" && e !== null && "digest" in e;

/**
 * Wrap a form's server action so submitting with no connection never crashes or loses input.
 * Offline (or a transport failure) queues the fields in the outbox and returns a calm "saved"
 * state; components/OutboxProvider replays them on reconnect. Online behaviour is unchanged.
 */
export function useOfflineForm(
  kind: OutboxKind,
  real: (prev: FormState, fd: FormData) => Promise<FormState>,
) {
  return useActionState<FormState, FormData>(async (prev, fd) => {
    const fields: Record<string, string> = {};
    fd.forEach((v, k) => {
      if (typeof v === "string" && k !== "company" && k !== "cf-turnstile-response") fields[k] = v;
    });

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const queued = Boolean(enqueue(kind, fields));
      return { ok: false, message: queued ? OFFLINE_SAVED_MSG : UNSAVED_MSG, values: fields, queued };
    }
    try {
      return await real(prev, fd);
    } catch (e) {
      if (isNextInternal(e)) throw e; // redirect / not-found — let React handle it
      const queued = Boolean(enqueue(kind, fields));
      return { ok: false, message: queued ? OFFLINE_SAVED_MSG : UNSAVED_MSG, values: fields, queued };
    }
  }, null);
}
