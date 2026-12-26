import { addDays, addMonths, isIsoDate } from "./dates";

export interface Found { text: string; responsible: string; due_on: string; page: number; basis: string }

const NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, sixty: 60, ninety: 90 };
const HI_DIGITS = "०१२३४५६७८९";
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const WHO: [RegExp, string][] = [
  [/chief municipal officer|\bCMO\b|मुख्य नगर ?पालिका अधिकारी/i, "Chief Municipal Officer"],
  [/tehsildar,? ([A-Z][a-z]+)/, "Tehsildar, $1"],
  [/tehsildar|तहसीलदार/i, "Tehsildar, Dabra"],
  [/collector|कलेक्टर/i, "Collector, Gwalior"],
  [/sub-?divisional (officer|magistrate)|\bSDM\b|\bSDO\b|अनुविभागीय अधिकारी/i, "Sub-Divisional Officer"],
  [/executive engineer|कार्यपालन यंत्री/i, "Executive Engineer"],
  [/education officer|शिक्षा अधिकारी/i, "Block Education Officer"],
  [/janpad|जनपद/i, "CEO, Janpad Panchayat"],
];

/** Reads a dated date such as "15 January 2027", "15.01.2027" or "15/1/2027". */
function readDate(s: string): string | null {
  let m = s.match(/(\d{1,2})(?:st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december),?\s+(\d{4})/i);
  let iso: string | null = null;
  if (m) iso = `${m[3]}-${String(MONTHS.indexOf(m[2].toLowerCase()) + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  else if ((m = s.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})/))) iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return isIsoDate(iso) ? iso : null;
}
function period(s: string, from: string): { due: string; basis: string } | null {
  const t = s.replace(/[०-९]/g, (c) => String(HI_DIGITS.indexOf(c)));
  const m = t.match(/within\s+(?:a\s+(?:further\s+)?period\s+of\s+)?(?:(\d+)|([a-z]+))\s*(?:\([^)]*\)\s*)?(day|week|month)s?/i)
    ?? t.match(/(\d+)()\s*(दिन|दिवस|सप्ताह|माह|महीने)[^\s।]*\s*(?:के\s+)?(?:भीतर|अंदर|में)/);
  if (m) {
    const n = m[1] ? Number(m[1]) : NUM[m[2]?.toLowerCase()];
    if (n) {
      const unit = m[3].toLowerCase();
      const due = /week|सप्ताह/.test(unit) ? addDays(from, n * 7) : /month|माह|महीने/.test(unit) ? addMonths(from, n) : addDays(from, n);
      return { due, basis: m[0].trim() };
    }
  }
  const by = t.match(/(?:on or before|not later than|latest by|\bby\b|before)\s+([^,;]*?\d{4})/i);
  const date = by && readDate(by[1]);
  return date ? { due: date, basis: by![0].trim() } : null;
}

/**
 * Finds directions that carry a deadline, using wording rules. A person always checks the
 * result before it is added: periods are counted from the order date, and the court may
 * count them from receipt of a certified copy.
 */
export function findDirections(pages: { page: number; text: string }[], orderDate: string): Found[] {
  const out: Found[] = [];
  for (const { page, text } of pages) {
    const flat = text.replace(/-\n/g, "-").replace(/([^\n.;।])\n(?!\n)/g, "$1 ").replace(/[ \t]+/g, " ");
    const sentences = flat.split(/(?<=[.।;])\s+(?=[A-Z\d(\u0900-\u097F])|\n+/).map((x) => x.trim()).filter((x) => x.length > 25);
    for (const s of sentences) {
      if (/^list\b|^put up/i.test(s)) continue;
      if (!/\bshall\b|\bdirect|\bis to\b|\bare to\b|must|निर्देश|करें|किया जाए|करे\b|प्रस्तुत/i.test(s)) continue;
      const when = period(s, orderDate);
      if (!when) continue;
      let who = "";
      for (const [re, name] of WHO) { const m = s.match(re); if (m) { who = name.replace("$1", m[1] ?? ""); break; } }
      const clean = s.replace(/^\(?\d+[.)]\s*/, "").replace(/\s+/g, " ").replace(/[;.]$/, "");
      if (!out.some((o) => o.text === clean)) out.push({ text: clean, responsible: who, due_on: when.due, page, basis: when.basis });
    }
  }
  return out.slice(0, 12);
}
