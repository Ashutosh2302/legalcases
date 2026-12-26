import "server-only";
import { all, one } from "./db";
import { scopeOf } from "./auth";
import { addDays, addMonths, daysBetween, today } from "./dates";
import type { AlertRow, CaseRow, Department, DirectionRow, Direction, Doc, EventRow, OfficerRow, Recipient, ReportRow, Risk, User } from "./types";

/**
 * Every read of case data goes through this view, so a department officer can never
 * reach another department's case by guessing an address.
 */
const VIEW = `WITH v AS (
  SELECT c.*, d.name AS dept_name, d.name_hi AS dept_name_hi,
    (SELECT MIN(due_on) FROM directions x WHERE x.case_id = c.id AND x.status = 'open') AS next_due,
    (SELECT COUNT(*) FROM directions x WHERE x.case_id = c.id AND x.status = 'open') AS open_directions,
    (SELECT COUNT(*) FROM directions x WHERE x.case_id = c.id AND x.status = 'open' AND x.due_on < @today) AS overdue_directions,
    CASE
      WHEN EXISTS (SELECT 1 FROM directions x WHERE x.case_id = c.id AND x.status = 'open' AND x.due_on < @today) THEN 'overdue'
      WHEN c.status = 'disposed' THEN 'closed'
      WHEN c.reply_status = 'pending' THEN 'reply'
      WHEN EXISTS (SELECT 1 FROM directions x WHERE x.case_id = c.id AND x.status = 'open' AND x.due_on <= @soon) THEN 'due'
      ELSE 'ready' END AS readiness
  FROM cases c JOIN departments d ON d.id = c.department_id
  WHERE (@scope IS NULL OR c.department_id = @scope)
)`;
const base = async (u: User) => { const t = today(); return { today: t, soon: addDays(t, 7), scope: await scopeOf(u) }; };

export const departments = () => all<Department>("SELECT id, name, name_hi FROM departments ORDER BY id");

export const TABS = ["pending", "week", "action", "overdue", "disposed"] as const;
export type Tab = (typeof TABS)[number];
const TAB_SQL: Record<Tab, string> = {
  pending: "status = 'pending'",
  week: "status = 'pending' AND next_hearing BETWEEN @today AND @soon",
  action: "status = 'pending' AND readiness IN ('overdue','reply','due')",
  overdue: "overdue_directions > 0",
  disposed: "status = 'disposed'",
};
export const STATES = ["overdue", "waiting", "ready"] as const;
export type State = (typeof STATES)[number];
const STATE_SQL: Record<State, string> = { overdue: "readiness = 'overdue'", waiting: "readiness IN ('reply','due')", ready: "readiness = 'ready'" };
export interface CaseFilter { state?: State; tab?: Tab; q?: string; court?: string; dept?: number; village?: string; year?: number; sort?: string; page?: number; size?: number }

/** Splits a search into words; each must appear somewhere in the case. */
function searchSql(q: string, params: Record<string, unknown>) {
  const words = q.trim().split(/\s+/).filter(Boolean).slice(0, 6);
  return words.map((w, i) => {
    params[`q${i}`] = `%${w.replace(/[\\%_]/g, "\\$&")}%`;
    const cols = ["case_no", "petitioner", "respondent", "village", "subject", "dept_name", "dept_name_hi", "court", "COALESCE(land,'')", "stage"];
    return `(${cols.map((c) => `${c} LIKE @q${i} ESCAPE '\\'`).join(" OR ")})`;
  });
}

export async function listCases(u: User, f: CaseFilter): Promise<{ rows: CaseRow[]; total: number }> {
  const p: Record<string, unknown> = await base(u);
  const where = [f.tab ? TAB_SQL[f.tab] : "1=1"];
  if (f.q) where.push(...searchSql(f.q, p));
  if (f.state) where.push(STATE_SQL[f.state]);
  if (f.court) { where.push("court = @court"); p.court = f.court; }
  if (f.dept) { where.push("department_id = @dept"); p.dept = f.dept; }
  if (f.village) { where.push("village = @village"); p.village = f.village; }
  if (f.year) { where.push("year = @year"); p.year = f.year; }
  const order = f.sort === "newest" ? "filed_on DESC" : f.sort === "oldest" ? "filed_on" : f.sort === "due" ? "next_due IS NULL, next_due" : f.tab === "disposed" ? "updated_at DESC, id DESC" : "next_hearing IS NULL, next_hearing, id";
  const w = where.join(" AND ");
  const size = f.size ?? 12;
  const [count, rows] = await Promise.all([one<{ n: number }>(`${VIEW} SELECT COUNT(*) n FROM v WHERE ${w}`, p), all<CaseRow>(`${VIEW} SELECT * FROM v WHERE ${w} ORDER BY ${order} LIMIT @limit OFFSET @offset`, { ...p, limit: size, offset: ((f.page ?? 1) - 1) * size })]);
  return { rows, total: count!.n };
}
export async function tabCounts(u: User): Promise<Record<Tab, number>> {
  return (await one<Record<Tab, number>>(`${VIEW} SELECT ${TABS.map((t) => `COALESCE(SUM(CASE WHEN ${TAB_SQL[t]} THEN 1 ELSE 0 END),0) AS ${t}`).join(", ")} FROM v`, await base(u)))!;
}
export async function filterOptions(u: User) {
  const p = await base(u);
  const col = async <T>(c: string) => (await all<{ x: T }>(`${VIEW} SELECT DISTINCT ${c} AS x FROM v WHERE ${c} <> '' ORDER BY x`, p)).map((r) => r.x);
  const [courts, villages, years] = await Promise.all([col<string>("court"), col<string>("village"), col<number>("year")]);
  return { courts, villages, years: years.reverse() };
}
export const getCase = async (u: User, id: number) => one<CaseRow>(`${VIEW} SELECT * FROM v WHERE id = @id`, { ...(await base(u)), id });

/** Callers must have checked that the user may open this case. */
export const directionsOf = (id: number) => all<Direction>("SELECT * FROM directions WHERE case_id = @id ORDER BY status DESC, due_on", { id });
export interface CaseFile { case: CaseRow; directions: Direction[]; documents: Doc[]; events: EventRow[]; linked: CaseRow | undefined }
export async function getCaseFile(u: User, id: number): Promise<CaseFile | null> {
  const c = await getCase(u, id);
  if (!c) return null;
  const linked = c.linked_case_id ? await getCase(u, c.linked_case_id) : await one<CaseRow>(`${VIEW} SELECT * FROM v WHERE linked_case_id = @id`, { ...(await base(u)), id });
  const ids = c.linked_case_id && linked ? [id, linked.id] : [id];
  const [directions, documents, events] = await Promise.all([
    directionsOf(id),
    all<Doc>("SELECT * FROM documents WHERE case_id = @id ORDER BY doc_date DESC, id DESC", { id }),
    // The history of the earlier case is part of this one's story.
    all<EventRow>(`SELECT e.*, u.name AS user_name, d.page_count, d.title AS doc_title FROM events e LEFT JOIN users u ON u.id = e.user_id LEFT JOIN documents d ON d.id = e.document_id WHERE e.case_id IN (${ids.join(",")}) ORDER BY e.date DESC, e.id DESC`),
  ]);
  return { case: c, linked, directions, documents, events };
}
export async function getDocument(u: User, id: number) {
  const doc = await one<Doc>("SELECT * FROM documents WHERE id = @id", { id });
  const c = doc && (await getCase(u, doc.case_id));
  if (!doc || !c) return null;
  return { doc, case: c, pages: await all<{ page: number; text: string }>("SELECT page, text FROM document_pages WHERE document_id = @id ORDER BY page", { id }) };
}

export async function overview(u: User) {
  const p = await base(u);
  const [counts, comp, horizon, depts, overdueList] = await Promise.all([one<{ pending: number; week: number; week_reply: number; action: number; added: number }>(
    `${VIEW} SELECT COALESCE(SUM(status='pending'),0) pending,
      COALESCE(SUM(status='pending' AND next_hearing BETWEEN @today AND @soon),0) week,
      COALESCE(SUM(status='pending' AND next_hearing BETWEEN @today AND @soon AND reply_status='pending'),0) week_reply,
      COALESCE(SUM(status='pending' AND readiness IN ('overdue','reply','due')),0) action,
      COALESCE(SUM(filed_on >= @monthago),0) added FROM v`, { ...p, monthago: addDays(p.today, -30) }),
  one<{ open: number; overdue: number }>(`${VIEW} SELECT COUNT(*) open, COALESCE(SUM(x.due_on < @today),0) overdue FROM directions x JOIN v ON v.id = x.case_id WHERE x.status='open'`, p),
  all<CaseRow>(`${VIEW} SELECT * FROM v WHERE status='pending' AND next_hearing BETWEEN @today AND @end ORDER BY next_hearing, id`, { ...p, end: addDays(p.today, 13) }),
  all<{ id: number; name: string; name_hi: string; pending: number; week: number; action: number; overdue: number }>(
    `${VIEW} SELECT d.id, d.name, d.name_hi, COALESCE(SUM(v.status='pending'),0) pending,
      COALESCE(SUM(v.status='pending' AND v.next_hearing BETWEEN @today AND @soon),0) week,
      COALESCE(SUM(v.status='pending' AND v.readiness IN ('overdue','reply','due')),0) action,
      COALESCE(SUM(v.overdue_directions),0) overdue
     FROM departments d LEFT JOIN v ON v.department_id = d.id WHERE (@scope IS NULL OR d.id = @scope) GROUP BY d.id ORDER BY pending DESC, d.id`, p),
  directionsList(u, "overdue")]);
  return { ...counts!, open: comp!.open, overdue: comp!.overdue, overdueList, horizon, depts, today: p.today, soon: p.soon };
}

/** The figures behind the charts on the Overview. */
export async function insights(u: User) {
  const p = await base(u), from = addMonths(`${p.today.slice(0, 7)}-01`, -11);
  const [states, done, courts, ages] = await Promise.all([
    one<Record<State, number>>(`${VIEW} SELECT ${STATES.map((x) => `COALESCE(SUM(${STATE_SQL[x]}),0) ${x}`).join(", ")} FROM v WHERE status = 'pending'`, p),
    all<{ month: string; on_time: number; late: number }>(`${VIEW} SELECT substr(x.done_on,1,7) month, SUM(x.done_on <= x.due_on) on_time, SUM(x.done_on > x.due_on) late FROM directions x JOIN v ON v.id = x.case_id WHERE x.status = 'done' AND x.done_on >= @from GROUP BY month`, { ...p, from }),
    all<{ court: string; n: number }>(`${VIEW} SELECT court, COUNT(*) n FROM v WHERE status = 'pending' GROUP BY court ORDER BY n DESC, court`, p),
    one<{ a: number; b: number; c: number; d: number }>(`${VIEW} SELECT COALESCE(SUM(filed_on > @m6),0) a, COALESCE(SUM(filed_on <= @m6 AND filed_on > @m12),0) b, COALESCE(SUM(filed_on <= @m12 AND filed_on > @m24),0) c, COALESCE(SUM(filed_on <= @m24),0) d FROM v WHERE status = 'pending'`, { ...p, m6: addMonths(p.today, -6), m12: addMonths(p.today, -12), m24: addMonths(p.today, -24) }),
  ]);
  const by = new Map(done.map((m) => [m.month, m]));
  const months = Array.from({ length: 12 }, (_, i) => { const month = addMonths(from, i).slice(0, 7); return by.get(month) ?? { month, on_time: 0, late: 0 }; });
  return { states: states!, months, courts, ages: ages! };
}

/** What the case form can suggest from the cases already here. */
export async function caseHints(u: User) {
  const p = await base(u);
  const [villages, officers, advocates, s] = await Promise.all([
    all<{ x: string }>(`${VIEW} SELECT DISTINCT village x FROM v WHERE village <> '' ORDER BY x`, p),
    all<{ department_id: number; officer: string }>(`${VIEW} SELECT department_id, officer FROM v WHERE officer <> '' GROUP BY department_id, officer ORDER BY COUNT(*) DESC`, p),
    all<{ court: string; advocate: string }>(`${VIEW} SELECT court, advocate FROM v WHERE advocate <> '' GROUP BY court, advocate ORDER BY COUNT(*) DESC`, p),
    settings(),
  ]);
  return { villages: villages.map((r) => r.x), officers: officers.map((r) => ({ ...r })), advocates: advocates.map((r) => ({ ...r })), reminder_days: s.reminder_days };
}

export async function directionsList(u: User, which: "overdue" | "open" | "done", since?: string): Promise<DirectionRow[]> {
  const cond = which === "overdue" ? "x.status='open' AND x.due_on < @today" : which === "open" ? "x.status='open'" : "x.status='done' AND x.done_on >= @since";
  const p = { ...(await base(u)), since: since ?? "0000" };
  return all<DirectionRow>(`${VIEW} SELECT x.*, v.case_no, v.department_id, v.dept_name, v.dept_name_hi, v.petitioner, v.respondent, v.next_hearing, v.case_type FROM directions x JOIN v ON v.id = x.case_id WHERE ${cond} ORDER BY ${which === "done" ? "x.done_on DESC" : "x.due_on"}, x.id`, p);
}
/** The latest report request on each open direction, by direction. */
export async function reportsByDirection(u: User): Promise<Map<number, ReportRow>> {
  const rows = await all<ReportRow>(`${VIEW} SELECT r.*, v.case_no, v.department_id, x.text, x.responsible FROM report_requests r JOIN directions x ON x.id = r.direction_id JOIN v ON v.id = r.case_id
    WHERE x.status = 'open' AND r.id IN (SELECT MAX(id) FROM report_requests GROUP BY direction_id) ORDER BY r.due_on`, await base(u));
  return new Map(rows.map((r) => [r.direction_id, r]));
}
export async function getReport(u: User, id: number) {
  return one<ReportRow>(`${VIEW} SELECT r.*, v.case_no, v.department_id, x.text, x.responsible FROM report_requests r JOIN directions x ON x.id = r.direction_id JOIN v ON v.id = r.case_id WHERE r.id = @id`, { ...(await base(u)), id });
}
/** What each responsible officer has pending, and how many directions were completed on or before the date since a given day. */
export const officerRecord = async (u: User, since: string) =>
  all<OfficerRow>(`${VIEW} SELECT x.responsible, SUM(x.status='open') open, SUM(x.status='open' AND x.due_on < @today) overdue, MIN(CASE WHEN x.status='open' AND x.due_on < @today THEN x.due_on END) oldest,
      SUM(x.status='done' AND x.done_on >= @since) done, SUM(x.status='done' AND x.done_on >= @since AND x.done_on <= x.due_on) on_time
    FROM directions x JOIN v ON v.id = x.case_id GROUP BY x.responsible HAVING open + done > 0 ORDER BY overdue DESC, oldest, open DESC, x.responsible`, { ...(await base(u)), since });

export const hearingsBetween = async (u: User, from: string, to: string) =>
  all<CaseRow>(`${VIEW} SELECT * FROM v WHERE next_hearing BETWEEN @from AND @to ORDER BY next_hearing, id`, { ...(await base(u)), from, to });

/** Hearings already held, from the hearing record. */
export const heldBetween = async (u: User, from: string, to: string) =>
  all<{ id: number; case_no: string; date: string; petitioner: string; respondent: string; court: string }>(`${VIEW} SELECT v.id, v.case_no, h.date, v.petitioner, v.respondent, v.court FROM hearings h JOIN v ON v.id = h.case_id WHERE h.date BETWEEN @from AND @to ORDER BY h.date, h.id`, { ...(await base(u)), from, to });

export async function activity(u: User, from: string) {
  const p = { ...(await base(u)), from };
  const [filed, disposed] = await Promise.all([
    all<CaseRow>(`${VIEW} SELECT * FROM v WHERE filed_on >= @from AND filed_on <= @today ORDER BY filed_on DESC`, p),
    all<CaseRow & { decided: string }>(`${VIEW} SELECT v.*, MAX(e.date) decided FROM v JOIN events e ON e.case_id = v.id AND e.kind='disposed' WHERE v.status='disposed' AND e.date >= @from GROUP BY v.id ORDER BY decided DESC`, p),
  ]);
  return { filed, disposed };
}

export const recipients = () => all<Recipient>("SELECT r.*, d.name dept_name, d.name_hi dept_name_hi FROM recipients r LEFT JOIN departments d ON d.id = r.department_id WHERE r.active = 1 ORDER BY r.escalation DESC, r.id");
export const recentAlerts = async (u: User) =>
  all<AlertRow>(`${VIEW} SELECT MAX(a.id) id, a.case_id, v.case_no, a.kind, GROUP_CONCAT(a.channel) channel, a.recipient, a.message, a.message_en, a.message_hi, a.for_date,
      CASE WHEN SUM(a.status = 'failed') THEN 'failed' WHEN SUM(a.status <> 'sent') = 0 THEN 'sent' ELSE 'recorded' END status, MAX(a.created_at) created_at
    FROM alerts a LEFT JOIN v ON v.id = a.case_id WHERE (a.case_id IS NULL AND @scope IS NULL) OR v.id IS NOT NULL
    GROUP BY a.for_date, a.case_id, a.kind, a.recipient, a.message
    ORDER BY a.for_date DESC, a.kind <> 'digest', a.kind <> 'ask', a.kind <> 'overdue', a.kind <> 'due', MIN(a.id) LIMIT 200`, await base(u));

/** Contempt risk is a plain rule, so an officer can always see why a case was flagged. */
export function riskOf(c: CaseRow): { level: Risk; reasons: string[] } {
  const t = today();
  const contempt = c.case_type === "CONC" && c.status === "pending";
  const reasons: string[] = [];
  if (c.overdue_directions) reasons.push("A court direction is past its date");
  if (contempt) reasons.push("A contempt petition is already pending");
  if (!c.overdue_directions && c.next_due && daysBetween(t, c.next_due) <= 7) reasons.push("A direction falls due within 7 days");
  if (c.reply_status === "pending" && c.reply_due && c.reply_due < t) reasons.push("The reply is past its date");
  const level: Risk = c.overdue_directions || (contempt && c.open_directions) ? "high" : reasons.length ? "medium" : "low";
  return { level, reasons };
}
export async function settings() {
  const s = Object.fromEntries((await all<{ key: string; value: string }>("SELECT key, value FROM settings")).map((r) => [r.key, r.value]));
  return { officer_scope: s.officer_scope ?? "own", reminder_days: Number(s.reminder_days) || 7, message_lang: s.message_lang === "en" ? "en" as const : "hi" as const };
}
