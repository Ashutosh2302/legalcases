import ExcelJS from "exceljs";
import { currentUser } from "@/lib/auth";
import { COLUMNS, REPLIES } from "@/lib/import";
import { getT } from "@/lib/lang";
import { departments } from "@/lib/queries";
import { CASE_TYPES, COURTS, STAGES } from "@/lib/types";

/** An empty register with the right headings and drop-down choices. */
export async function GET() {
  const u = await currentUser();
  if (u?.role !== "admin") return Response.json({ error: "Not allowed." }, { status: u ? 403 : 401 });
  const { t, lang } = await getT();
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(t("Cases"), { views: [{ state: "frozen", ySplit: 1 }] }), ls = wb.addWorksheet(t("Choices"));
  ws.columns = COLUMNS.map(([key, label, width, need]) => ({ key, header: `${t(label)}${need ? "*" : ""}`, width }));
  ws.getRow(1).font = { bold: true };
  const lists: Record<string, string[]> = { case_type: Object.values(CASE_TYPES).map((x) => t(x)), court: COURTS.map((x) => t(x)), department: (await departments()).map((d) => (lang === "hi" ? d.name_hi : d.name)), stage: STAGES.map((x) => t(x)), reply: Object.values(REPLIES).map((x) => t(x)) };
  Object.entries(lists).forEach(([key, items], i) => {
    const col = ls.getColumn(i + 1), n = COLUMNS.findIndex(([k]) => k === key) + 1;
    col.width = 32;
    ls.getCell(1, i + 1).value = t(COLUMNS[n - 1][1]);
    ls.getCell(1, i + 1).font = { bold: true };
    items.forEach((x, j) => { ls.getCell(j + 2, i + 1).value = x; });
    for (let r = 2; r <= 501; r++) ws.getCell(r, n).dataValidation = { type: "list", allowBlank: true, formulae: [`'${ls.name}'!$${col.letter}$2:$${col.letter}$${items.length + 1}`] };
  });
  for (const k of ["filed_on", "next_hearing", "reply_due", "direction_due"]) ws.getColumn(k).numFmt = "dd-mm-yyyy";
  return new Response(await wb.xlsx.writeBuffer(), { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": 'attachment; filename="case-register-template.xlsx"', "cache-control": "no-store" } });
}
