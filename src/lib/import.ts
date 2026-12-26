import "server-only";
import ExcelJS from "exceljs";
import { departments } from "./queries";
import { all } from "./db";
import { isIsoDate, today } from "./dates";
import { tr } from "./i18n";
import { CASE_TYPES, COURTS, STAGES } from "./types";

export const MAX_ROWS = 2000;
/** The columns of the Excel file. Headings and choices may be in English or Hindi. */
export const COLUMNS = [
  ["case_no", "Case number", 22, true], ["case_type", "Type", 20, true], ["petitioner", "Petitioner", 26, true], ["respondent", "Respondent", 30, true], ["subject", "Subject", 44, true],
  ["court", "Court", 26, true], ["department", "Department", 32, true], ["village", "Village", 14, false], ["land", "Land", 22, false], ["filed_on", "Filed on", 14, true], ["stage", "Stage", 16, true],
  ["next_hearing", "Next hearing", 14, false], ["reply", "Reply", 12, false], ["reply_due", "Reply due", 14, false], ["officer", "Officer in charge", 30, false], ["advocate", "Government advocate", 28, false],
  ["direction", "What the court directed", 44, false], ["direction_due", "Compliance due", 16, false],
] as const;
type Key = (typeof COLUMNS)[number][0];
export const REPLIES: Record<string, string> = { none: "Not needed", pending: "Pending", filed: "Filed" };
export interface ImportCase {
  case_no: string; case_type: string; year: number; petitioner: string; respondent: string; subject: string; court: string; department_id: number; village: string; land: string | null;
  filed_on: string; stage: string; status: "pending" | "disposed"; next_hearing: string | null; reply_status: string; reply_due: string | null; officer: string; advocate: string; direction: string; direction_due: string;
}
export interface RowError { row: number; message: string; value?: string }

const norm = (s: string) => s.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
const hi = tr("hi");

function cellText(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((x) => x.text).join("");
    if ("result" in v) return cellText(v.result as ExcelJS.CellValue);
    if ("text" in v) return cellText(v.text as ExcelJS.CellValue);
    return "";
  }
  return String(v);
}
/** Accepts an Excel date, 2026-04-15, 15-04-2026, 15/04/2026 or 15.04.2026. Day comes first, as in India. */
function readDate(s: string): string | null {
  const m = s.trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  const iso = m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : s.trim();
  return isIsoDate(iso) ? iso : null;
}

/** Reads and checks the whole file. Nothing is saved here. */
export async function readRegister(bytes: ArrayBuffer): Promise<{ cases: ImportCase[]; known: string[]; errors: RowError[]; problem?: string }> {
  const out = { cases: [] as ImportCase[], known: [] as string[], errors: [] as RowError[] };
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(bytes); } catch { return { ...out, problem: "This file could not be read. Save it as an Excel workbook (.xlsx) and try again." }; }
  const ws = wb.worksheets[0];
  if (!ws || ws.rowCount < 2) return { ...out, problem: "The first sheet has no cases below the headings." };
  if (ws.rowCount > MAX_ROWS + 1) return { ...out, problem: "Import at most 2,000 cases at a time." };

  const at = new Map<Key, number>();
  ws.getRow(1).eachCell((c, n) => {
    const h = norm(cellText(c.value).replace(/\*$/, ""));
    const col = COLUMNS.find(([, label]) => norm(label) === h || norm(hi(label)) === h);
    if (col && !at.has(col[0])) at.set(col[0], n);
  });
  const missing = COLUMNS.filter(([k, , , need]) => need && !at.has(k)).map(([, label]) => label);
  if (missing.length) return { ...out, errors: missing.map((m) => ({ row: 1, message: "This column is missing", value: m })) };

  const pick = (list: [string, string[]][]) => (s: string) => list.find(([, names]) => names.some((n) => norm(n) === norm(s)))?.[0];
  const type = pick(Object.entries(CASE_TYPES).map(([k, v]) => [k, [k, v, hi(v)]]));
  const court = pick(COURTS.map((x) => [x, [x, hi(x)]]));
  const stage = pick(STAGES.map((x) => [x, [x, hi(x)]]));
  const reply = pick(Object.entries(REPLIES).map(([k, v]) => [k, [k, v, hi(v)]]));
  const dept = pick((await departments()).map((d) => [String(d.id), [d.name, d.name_hi]]));
  const known = new Set((await all<{ case_no: string }>("SELECT case_no FROM cases")).map((r) => r.case_no.toUpperCase()));
  const seen = new Set<string>(), T = today();

  ws.eachRow((r, row) => {
    if (row === 1) return;
    const get = (k: Key) => (at.has(k) ? cellText(r.getCell(at.get(k)!).value).normalize("NFC").trim() : "");
    if (COLUMNS.every(([k]) => !get(k))) return;
    const bad = (message: string, value?: string) => { out.errors.push({ row, message, value }); };
    const before = out.errors.length;
    const no = get("case_no").toUpperCase();
    if (no.length < 3 || no.length > 60) { bad("Enter the case number."); return; }
    if (seen.has(no)) { bad("This case number appears twice in the file", no); return; }
    seen.add(no);
    if (known.has(no)) { out.known.push(no); return; }
    const text = (k: Key, min: number, max: number, message: string) => { const s = get(k); if (s.length < min || s.length > max) bad(message); return s; };
    const choice = (k: Key, f: (s: string) => string | undefined, message: string) => { const v = f(get(k)); if (v === undefined) bad(message, get(k) || undefined); return v ?? ""; };
    const day = (k: Key, label: string) => { const s = get(k); if (!s) return ""; const d = readDate(s); if (!d) bad("This date could not be read. Write it as 15-04-2026", `${label}: ${s.slice(0, 40)}`); return d ?? ""; };
    const st = choice("stage", stage, "Choose a stage from the list"), closed = st === "Disposed";
    const c: ImportCase = {
      case_no: no, case_type: choice("case_type", type, "Choose a case type from the list"), year: 0,
      petitioner: text("petitioner", 2, 200, "Enter the petitioner's name."), respondent: text("respondent", 2, 200, "Enter the respondent's name."), subject: text("subject", 4, 300, "Enter what the case is about."),
      court: choice("court", court, "Choose a court from the list"), department_id: Number(choice("department", dept, "Choose a department from the list")),
      village: get("village").slice(0, 80), land: get("land").slice(0, 120) || null, filed_on: day("filed_on", "Filed on"), stage: st, status: closed ? "disposed" : "pending",
      next_hearing: day("next_hearing", "Next hearing") || null, reply_status: get("reply") ? choice("reply", reply, "Choose a reply status from the list") : "none", reply_due: day("reply_due", "Reply due") || null,
      officer: get("officer").slice(0, 120), advocate: get("advocate").slice(0, 120), direction: get("direction").slice(0, 1000), direction_due: day("direction_due", "Compliance due"),
    };
    if (!get("filed_on")) bad("Enter the filing date.");
    if (c.filed_on > T) bad("The filing date cannot be in the future.");
    if (c.filed_on && c.next_hearing && c.next_hearing < c.filed_on) bad("The next hearing cannot be before the filing date.");
    if (c.direction && !get("direction_due")) bad("Enter the compliance date for this direction.");
    if (!c.direction && c.direction_due) bad("Write what the court directed, or leave the compliance date empty.");
    if (closed && (c.next_hearing || c.direction)) bad("A disposed case cannot have a next hearing or a pending direction.");
    if (c.direction && !c.officer) bad("Enter the officer responsible for this direction.");
    if (c.reply_status !== "pending") c.reply_due = null;
    c.year = Number(no.match(/(\d{4})(?!.*\d{4})/)?.[1] ?? c.filed_on.slice(0, 4));
    if (out.errors.length === before) out.cases.push(c);
  });
  if (!out.cases.length && !out.errors.length && !out.known.length) return { ...out, problem: "The first sheet has no cases below the headings." };
  return out;
}
