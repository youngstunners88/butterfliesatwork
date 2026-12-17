/**
 * Opening hours + booking windows. Pure functions, safe in client and server code.
 * A time window is offered on a day only if it fits entirely inside that day's opening hours,
 * so Saturday (09:00–13:00) never offers an afternoon slot and Sunday (closed) offers none.
 */
export type DayHours = { closed: boolean; open: string; close: string };
export type OpeningHours = { weekdays: DayHours; saturday: DayHours; sunday: DayHours };
export type TimeWindow = { label: string; start: string; end: string };

/** Today's calendar date in the shop's timezone, as YYYY-MM-DD. */
export function todayISO(timeZone = "Africa/Johannesburg") {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** "2026-12-05" → which opening-hours row applies. Parsed as a calendar date (no timezone drift). */
export function dayKind(isoDate: string): keyof OpeningHours | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return null;
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== isoDate) return null;
  const dow = date.getUTCDay();
  return dow === 0 ? "sunday" : dow === 6 ? "saturday" : "weekdays";
}

export function windowFits(w: TimeWindow, day: DayHours) {
  return !day.closed && w.start >= day.open && w.end <= day.close;
}

/** Windows bookable on this date. Empty array = closed that day. No/invalid date = every window. */
export function windowsForDate(isoDate: string, hours: OpeningHours, windows: TimeWindow[]) {
  const kind = dayKind(isoDate);
  if (!kind) return windows;
  return windows.filter((w) => windowFits(w, hours[kind]));
}

const DAY_LABEL: Record<keyof OpeningHours, string> = { weekdays: "Mon–Fri", saturday: "Sat", sunday: "Sun" };

/** "Mon–Fri 09:00–17:00 · Sat 09:00–13:00 · Sun closed" */
export function formatOpeningHours(hours: OpeningHours) {
  return (Object.keys(DAY_LABEL) as (keyof OpeningHours)[])
    .map((k) => `${DAY_LABEL[k]} ${hours[k].closed ? "closed" : `${hours[k].open}–${hours[k].close}`}`)
    .join(" · ");
}

const SCHEMA_DAYS: Record<keyof OpeningHours, string[]> = {
  weekdays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
  saturday: ["Saturday"],
  sunday: ["Sunday"],
};

/** schema.org openingHoursSpecification for JSON-LD (closed days omitted). */
export function openingHoursSpec(hours: OpeningHours) {
  return (Object.keys(SCHEMA_DAYS) as (keyof OpeningHours)[])
    .filter((k) => !hours[k].closed)
    .map((k) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: SCHEMA_DAYS[k], opens: hours[k].open, closes: hours[k].close }));
}
