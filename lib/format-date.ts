/**
 * Date formatting that renders identically on the server and in the browser.
 *
 * `toLocaleString` with no timeZone uses the runtime's zone: the Vercel server renders in
 * UTC, the customer's browser renders in their own zone, and React then refuses to hydrate
 * (error #418) because the two HTML strings differ. Pinning the zone fixes the mismatch and
 * matches what the owner and customers expect to see — Johannesburg time.
 */
const TZ = "Africa/Johannesburg";

type Style = "short" | "medium" | "long";

/** Only these four values are valid for `dateStyle`. */
const datePreset = { short: "short", medium: "medium", long: "long" } as const;

export function formatDateTime(value: string | number | Date, style: Style = "short") {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-ZA", {
    timeZone: TZ,
    dateStyle: datePreset[style],
    timeStyle: "short",
  });
}

export function formatDate(value: string | number | Date, style: Style = "short") {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-ZA", {
    timeZone: TZ,
    dateStyle: datePreset[style],
  });
}

/** Just the month name, in Johannesburg time. */
export function formatMonth(value: string | number | Date) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-ZA", { timeZone: TZ, month: "long" });
}
