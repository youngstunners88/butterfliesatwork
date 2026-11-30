import "server-only";
import { groqAccounts } from "./model";

/**
 * Owner-facing health check for Flutter's brain.
 *
 * It calls Groq directly (not through the AI SDK) so the answer is unambiguous: which key
 * and model actually replied, how fast, or exactly why none did. Keys are never returned.
 */
export type AssistantStatus = { ok: boolean; message: string };

export async function probeAssistant(): Promise<AssistantStatus> {
  const accounts = groqAccounts();
  const fallbacks = [
    process.env.OPENROUTER_API_KEY ? "OpenRouter" : null,
    process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN ? "AI Gateway" : null,
  ].filter(Boolean);

  if (!accounts.length) {
    return {
      ok: Boolean(fallbacks.length),
      message: fallbacks.length
        ? `Groq is not configured. Flutter is answering through ${fallbacks.join(" / ")}.`
        : "No assistant provider is configured. Flutter is using its built-in catalogue answers (still works, but no conversation).",
    };
  }

  const successes: string[] = [];
  const failures: string[] = [];

  for (const account of accounts) {
    let accountAnswered = false;
    for (const model of account.models) {
      const started = Date.now();
      try {
        const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${account.key}`,
            "Content-Type": "application/json",
            "User-Agent": "ButterfliesAtWork/1.0",
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: "You are a health check. Reply with exactly: ok" },
              { role: "user", content: "ping" },
            ],
            max_tokens: 8,
            temperature: 0,
            ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
          }),
          signal: AbortSignal.timeout(8000),
        });
        const ms = Date.now() - started;
        if (res.ok) {
          const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
          const text = data.choices?.[0]?.message?.content?.trim() ?? "";
          if (text) {
            successes.push(`${account.label} → ${model} (${ms} ms)`);
            accountAnswered = true;
            break;
          }
          failures.push(`${account.label}: ${model} returned an empty reply`);
        } else {
          const body = await res.text();
          let detail = body.slice(0, 160);
          try {
            const parsed = JSON.parse(body) as { error?: { message?: string } };
            detail = parsed.error?.message?.slice(0, 160) ?? detail;
          } catch {
            /* keep the raw text */
          }
          failures.push(`${account.label}: ${model} — HTTP ${res.status} ${detail}`);
        }
      } catch (e) {
        failures.push(`${account.label}: ${model} — ${(e as Error).name === "TimeoutError" ? "timed out" : (e as Error).message.slice(0, 120)}`);
      }
    }
    if (!accountAnswered && accounts.length === 1) break; // one clear error is enough
  }

  if (successes.length) {
    return {
      ok: true,
      message: `Groq answered: ${successes.join(" · ")}. Flutter uses the first available model, then falls back to ${
        fallbacks.join(" / ") || "its built-in catalogue"
      }.`,
    };
  }

  return {
    ok: false,
    message: `The Groq key is set, but no model answered. ${failures[0] ?? "Try again."} ${
      fallbacks.length ? `Flutter is falling back to ${fallbacks.join(" / ")} meanwhile.` : ""
    }`.trim(),
  };
}
