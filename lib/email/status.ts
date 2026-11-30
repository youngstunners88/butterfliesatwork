import "server-only";

/**
 * Honest email status for the owner dashboard.
 *
 * A key + FROM_EMAIL is not enough: Resend only sends from a domain whose SPF/DKIM records
 * are verified. This checks the domain once a minute and says exactly what is missing, instead
 * of showing a green "Connected" that quietly fails.
 */
export type EmailStatus = {
  key: boolean;
  from: string;
  domain: string | null;
  verified: boolean;
  detail: string;
};

let memo: { at: number; value: EmailStatus } | null = null;
const TTL_MS = 60_000;

export async function emailStatus(): Promise<EmailStatus> {
  if (memo && Date.now() - memo.at < TTL_MS) return memo.value;

  const key = process.env.RESEND_API_KEY ?? "";
  const from = process.env.FROM_EMAIL?.trim() || "Butterflies @ Work <onboarding@resend.dev>";
  const domain = from.match(/@([^>\s]+)/)?.[1]?.toLowerCase() ?? null;

  if (!key) {
    const value = { key: false, from, domain, verified: false, detail: "RESEND_API_KEY is missing." };
    memo = { at: Date.now(), value };
    return value;
  }

  if (domain === "resend.dev") {
    const value = {
      key: true,
      from,
      domain,
      verified: false,
      detail: "Using Resend's test sender — it can only email the Resend account owner. Verify your domain for customers.",
    };
    memo = { at: Date.now(), value };
    return value;
  }

  try {
    const res = await fetch("https://api.resend.com/domains", {
      headers: { Authorization: `Bearer ${key}`, "User-Agent": "ButterfliesAtWork/1.0" },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { data?: { name?: string; status?: string }[] };
    const match = data.data?.find((d) => d.name?.toLowerCase() === domain);
    const verified = match?.status === "verified";
    const value = {
      key: true,
      from,
      domain,
      verified,
      detail: verified
        ? `Sending from ${from}.`
        : match
          ? `${domain} is "${match.status}" in Resend. Add the DNS records, then run pnpm email:status --verify.`
          : `${domain} is not in Resend yet. Add it at resend.com/domains.`,
    };
    memo = { at: Date.now(), value };
    return value;
  } catch (e) {
    const value = {
      key: true,
      from,
      domain,
      verified: false,
      detail: `Couldn't check Resend (${(e as Error).message}). Emails may still send if the domain is verified.`,
    };
    memo = { at: Date.now(), value };
    return value;
  }
}
