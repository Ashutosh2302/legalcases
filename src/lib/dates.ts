export type Lang = "en" | "hi";

/** Today's date in India as YYYY-MM-DD. */
export function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}
export function indiaHour(): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
}
export function toDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
export function addDays(iso: string, n: number): string {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function addMonths(iso: string, n: number): string {
  const d = toDate(iso);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}
/** Whole days from a to b; negative when b is earlier. */
export function daysBetween(a: string, b: string): number {
  return Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86400000);
}
export function weekday(iso: string): number {
  return toDate(iso).getUTCDay();
}
/** The nth working day (Monday to Friday) after a date. */
export function courtDay(from: string, n: number): string {
  let d = from;
  while (n > 0) {
    d = addDays(d, 1);
    if (weekday(d) !== 0 && weekday(d) !== 6) n--;
  }
  return d;
}
export function isIsoDate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && toDate(s).toISOString().slice(0, 10) === s;
}
const styles = {
  short: { day: "numeric", month: "short" },
  medium: { day: "numeric", month: "short", year: "numeric" },
  long: { day: "numeric", month: "long", year: "numeric" },
  full: { weekday: "long", day: "numeric", month: "long", year: "numeric" },
  day: { weekday: "short", day: "numeric", month: "long" },
  weekday: { weekday: "short" },
  month: { month: "long", year: "numeric" },
  mon: { month: "short" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;
export function fmt(iso: string | null | undefined, lang: Lang, style: keyof typeof styles = "medium"): string {
  if (!iso) return "–";
  return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", { ...styles[style], timeZone: "UTC" }).format(toDate(iso.slice(0, 10)));
}
