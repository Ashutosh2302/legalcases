import ExcelJS from "exceljs";
import { currentUser } from "@/lib/auth";
import { today, toDate } from "@/lib/dates";
import { REPLIES } from "@/lib/import";
import { directionsList, listCases, STATES, TABS, type Tab } from "@/lib/queries";
import { CASE_TYPES } from "@/lib/types";

const READINESS = { overdue: "Compliance overdue", reply: "Reply pending", due: "Compliance due soon", ready: "Ready", closed: "Disposed" };
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u) return Response.json({ error: "Sign in first." }, { status: 401 });
  const s = new URL(req.url).searchParams;
  const get = (k: string) => s.get(k) || undefined;
  const tab = get("tab");
  const { rows } = await listCases(u, { tab: tab === "all" ? undefined : TABS.includes(tab as Tab) ? (tab as Tab) : "pending", state: STATES.find((x) => x === get("state")), q: get("q"), court: get("court"), dept: Number(get("dept")) || undefined, village: get("village"), year: Number(get("year")) || undefined, sort: get("sort"), size: 100000 });
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Cases", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    ["Case number", 22], ["Type", 20], ["Petitioner", 26], ["Respondent", 30], ["Subject", 46], ["Court", 24], ["Department", 30], ["Village", 14], ["Land", 24], ["Filed on", 13], ["Stage", 16],
    ["Next hearing", 14], ["Reply", 12], ["Reply due", 14], ["What the court directed", 46], ["Compliance due", 15], ["Status", 22], ["Officer in charge", 30], ["Government advocate", 28],
  ].map(([header, width]) => ({ header: header as string, width: width as number }));
  // The direction due first, so the sheet can be read back in with Import from Excel.
  const first = new Map<number, string>();
  for (const x of await directionsList(u, "open")) if (!first.has(x.case_id)) first.set(x.case_id, x.text);
  const d = (x: string | null) => (x ? toDate(x) : null);
  for (const c of rows) ws.addRow([c.case_no, CASE_TYPES[c.case_type] ?? c.case_type, c.petitioner, c.respondent, c.subject, c.court, c.dept_name, c.village, c.land, d(c.filed_on), c.stage, d(c.next_hearing), REPLIES[c.reply_status], d(c.reply_due), first.get(c.id) ?? "", d(c.next_due), READINESS[c.readiness], c.officer, c.advocate]);
  ws.getRow(1).font = { bold: true };
  for (const i of [10, 12, 14, 16]) ws.getColumn(i).numFmt = "dd-mm-yyyy";
  ws.autoFilter = { from: "A1", to: "S1" };
  return new Response(await wb.xlsx.writeBuffer(), { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="court-cases-${today()}.xlsx"`, "cache-control": "no-store" } });
}
