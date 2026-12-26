"use server";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit, endSession, requireAdmin, requireUser, startSession } from "./auth";
import { DEMO, now, one, run, save, type Stmt } from "./db";
import { fmt, isIsoDate, today } from "./dates";
import { readPages, sniff } from "./files";
import { hashPassword, verifyPassword } from "./password";
import { departments, getCase, getDocument, getReport } from "./queries";
import { notifyReportAsked, ranToday, runReminders } from "./reminders";
import { readRegister, type RowError } from "./import";
import { aiFeatures } from "./ai";
import { sentence } from "./message";
import { resetStatements } from "./seed";
import { CASE_TYPES, COURTS, DOC_KINDS, STAGES } from "./types";

export type FormState = { error?: string; ok?: string } | null;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const refresh = () => revalidatePath("/", "layout");
const date = z.string().refine(isIsoDate, "Enter a valid date.");
const firstError = (e: z.ZodError) => e.issues[0]?.message ?? "Check the form and try again.";

// ---------------------------------------------------------------- sign in
const attempts = new Map<string, { n: number; until: number }>();
const DUMMY = hashPassword(randomUUID());

export async function login(_: FormState, f: FormData): Promise<FormState> {
  const username = str(f, "username").toLowerCase();
  const a = attempts.get(username);
  if (a && a.n >= 5 && a.until > Date.now()) return { error: "Too many wrong attempts. Try again after 5 minutes." };
  const u = await one<{ id: number; password_hash: string }>("SELECT id, password_hash FROM users WHERE username = @username AND active = 1", { username });
  // The check takes the same time whether or not the username exists.
  if (!verifyPassword(String(f.get("password") ?? ""), u?.password_hash ?? DUMMY) || !u) {
    if (attempts.size > 5000) attempts.clear();
    attempts.set(username, { n: (a && a.until > Date.now() ? a.n : 0) + 1, until: Date.now() + 300_000 });
    return { error: "The username or password is not correct." };
  }
  attempts.delete(username);
  await startSession(u.id);
  redirect("/");
}
/** The demonstration has one account, which can do everything. */
export async function demoLogin() {
  if (!DEMO) return;
  const u = await one<{ id: number }>("SELECT id FROM users WHERE username = 'admin' AND active = 1");
  if (!u) return;
  await startSession(u.id);
  // The day's messages are ready for whoever opens it first.
  after(async () => { if (!(await ranToday())) await runReminders(); });
  redirect("/");
}
export async function logout() {
  await endSession();
  redirect("/login");
}
export async function setLang(lang: "en" | "hi") {
  (await cookies()).set("lang", lang === "hi" ? "hi" : "en", { path: "/", maxAge: 31536000, sameSite: "lax" });
  refresh();
}

// ---------------------------------------------------------------- cases
const CaseInput = z.object({
  case_no: z.string().min(3, "Enter the case number.").max(60),
  case_type: z.string().refine((x) => x in CASE_TYPES, "Choose a case type."),
  petitioner: z.string().min(2, "Enter the petitioner's name.").max(200),
  respondent: z.string().min(2, "Enter the respondent's name.").max(200),
  court: z.string().refine((x) => COURTS.includes(x), "Choose a court."),
  department_id: z.coerce.number().int().positive("Choose a department."),
  village: z.string().max(80),
  subject: z.string().min(4, "Enter what the case is about.").max(300),
  land: z.string().max(120),
  filed_on: date,
  stage: z.string().refine((x) => STAGES.includes(x) && x !== "Disposed", "Choose a stage."),
  next_hearing: z.union([z.literal(""), date]),
  reply_status: z.enum(["none", "pending", "filed"]),
  reply_due: z.union([z.literal(""), date]),
  officer: z.string().max(120),
  advocate: z.string().max(120),
});

export async function saveCase(id: number | null, _: FormState, f: FormData): Promise<FormState> {
  const u = await requireAdmin();
  const p = CaseInput.safeParse(Object.fromEntries(Object.keys(CaseInput.shape).map((k) => [k, str(f, k)])));
  if (!p.success) return { error: firstError(p.error) };
  const v = { ...p.data, case_no: p.data.case_no.toUpperCase() };
  if (v.filed_on > today()) return { error: "The filing date cannot be in the future." };
  if (v.next_hearing && v.next_hearing < v.filed_on) return { error: "The next hearing cannot be before the filing date." };
  const clash = await one<{ id: number }>("SELECT id FROM cases WHERE case_no = @no", { no: v.case_no });
  if (clash && clash.id !== id) return { error: "This case number is already in the register." };
  const year = Number(v.case_no.match(/(\d{4})(?!.*\d{4})/)?.[1] ?? v.filed_on.slice(0, 4));
  const row = { ...v, year, land: v.land || null, next_hearing: v.next_hearing || null, reply_due: v.reply_status === "pending" ? v.reply_due || null : null, at: now() };
  let target = id;
  if (id) {
    const old = await getCase(u, id);
    if (!old) return { error: "This case was not found." };
    await save([{ sql: `UPDATE cases SET case_no=@case_no, case_type=@case_type, year=@year, petitioner=@petitioner, respondent=@respondent, court=@court, department_id=@department_id, village=@village, subject=@subject, land=@land, filed_on=@filed_on, stage=${old.status === "disposed" ? "stage" : "@stage"}, next_hearing=@next_hearing, reply_status=@reply_status, reply_due=@reply_due, officer=@officer, advocate=@advocate, updated_at=@at WHERE id=@id`, args: { ...row, id } },
      ...(old.next_hearing !== row.next_hearing ? [event(id, u.id, "edit", "Next hearing date changed", `${fmt(old.next_hearing, "en")} to ${fmt(row.next_hearing, "en")}`)] : [])]);
    await audit(u, "Changed case", v.case_no);
  } else {
    target = (await save([{ sql: `INSERT INTO cases (case_no, case_type, year, petitioner, respondent, court, department_id, village, subject, land, filed_on, stage, next_hearing, reply_status, reply_due, officer, advocate, created_at, updated_at)
      VALUES (@case_no,@case_type,@year,@petitioner,@respondent,@court,@department_id,@village,@subject,@land,@filed_on,@stage,@next_hearing,@reply_status,@reply_due,@officer,@advocate,@at,@at)`, args: row }, event(v.case_no, u.id, "filed", "Case filed", v.subject, null, v.filed_on)]))[0].id;
    await audit(u, "Added case", v.case_no);
  }
  refresh();
  redirect(`/cases/${target}`);
}
/** The line in the case history. The case can be given by its number and the paper by its stored name, when both are saved in the same step. */
function event(caseId: number | string, userId: number, kind: string, title: string, detail = "", doc: number | string | null = null, on = today()): Stmt {
  const c = typeof caseId === "string" ? "(SELECT id FROM cases WHERE case_no=@caseId)" : "@caseId", d = typeof doc === "string" ? "(SELECT id FROM documents WHERE stored_name=@doc)" : "@doc";
  return { sql: `INSERT INTO events (case_id, date, kind, title, detail, document_id, user_id, created_at) VALUES (${c},@on,@kind,@title,@detail,${d},@userId,@at)`, args: { caseId, on, kind, title, detail, doc, userId, at: now() } };
}

export interface ImportState { error?: string; errors?: RowError[]; total?: number; ready?: number; known?: number; saved?: number }
/** Checks the whole file every time, and saves all of its new cases together or none of them. */
export async function importCases(f: FormData): Promise<ImportState> {
  const u = await requireAdmin();
  const file = f.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose an Excel file." };
  if (file.size > 4 * 1024 * 1024) return { error: "The Excel file is larger than 4 MB." };
  const bytes = await file.arrayBuffer(), sig = new Uint8Array(bytes.slice(0, 2));
  if (sig[0] !== 0x50 || sig[1] !== 0x4b) return { error: "This file could not be read. Save it as an Excel workbook (.xlsx) and try again." };
  const r = await readRegister(bytes);
  if (r.problem) return { error: r.problem };
  if (r.errors.length) return { errors: r.errors.slice(0, 100), total: r.errors.length };
  if (f.get("save") !== "1" || !r.cases.length) return { ready: r.cases.length, known: r.known.length };
  await save(r.cases.flatMap((c) => [
    { sql: `INSERT INTO cases (case_no, case_type, year, petitioner, respondent, court, department_id, village, subject, land, filed_on, stage, status, next_hearing, reply_status, reply_due, officer, advocate, created_at, updated_at)
        VALUES (@case_no,@case_type,@year,@petitioner,@respondent,@court,@department_id,@village,@subject,@land,@filed_on,@stage,@status,@next_hearing,@reply_status,@reply_due,@officer,@advocate,@at,@at)`, args: { ...c, at: now() } },
    event(c.case_no, u.id, "filed", "Case filed", c.subject, null, c.filed_on),
    ...(c.direction ? [{ sql: "INSERT INTO directions (case_id, text, responsible, due_on, created_at) VALUES ((SELECT id FROM cases WHERE case_no=@no),@text,@who,@due,@at)", args: { no: c.case_no, text: c.direction, who: c.officer, due: c.direction_due, at: now() } }] : []),
  ]));
  await audit(u, "Imported cases", String(r.cases.length));
  refresh();
  return { saved: r.cases.length, known: r.known.length };
}

export async function recordHearing(caseId: number, _: FormState, f: FormData): Promise<FormState> {
  const u = await requireAdmin();
  const c = await getCase(u, caseId);
  if (!c) return { error: "This case was not found." };
  const on = str(f, "date"), outcome = str(f, "outcome"), next = str(f, "next_date"), note = str(f, "note").slice(0, 1000);
  if (!isIsoDate(on) || on > today()) return { error: "Enter the date the hearing took place. It cannot be in the future." };
  if (!["adjourned", "reply_time", "reply_filed", "reserved", "disposed"].includes(outcome)) return { error: "Choose what happened at the hearing." };
  if (outcome !== "disposed" && outcome !== "reserved" && !next) return { error: "Enter the next hearing date." };
  if (next && (!isIsoDate(next) || next <= on)) return { error: "The next hearing must be after this one." };
  const title = { adjourned: "Adjourned", reply_time: "More time given for reply", reply_filed: "Reply filed", reserved: "Order reserved", disposed: "Case disposed of" }[outcome]!;
  // A decided case stays open while any direction in it is still to be carried out.
  const closes = outcome === "disposed" && c.open_directions === 0;
  await save([
    { sql: "INSERT INTO hearings (case_id, date, outcome, note, next_date, user_id, created_at) VALUES (@caseId,@on,@outcome,@note,@next,@uid,@at)", args: { caseId, on, outcome, note, next: next || null, uid: u.id, at: now() } },
    { sql: "UPDATE cases SET next_hearing=@next, stage=@stage, status=@status, reply_status=@reply, reply_due=@due, updated_at=@at WHERE id=@caseId", args: {
      caseId, at: now(), next: outcome === "disposed" ? null : next || null, status: closes ? "disposed" : "pending",
      stage: closes ? "Disposed" : outcome === "disposed" ? "Compliance" : outcome === "reserved" ? "Order reserved" : outcome === "reply_time" ? "Reply" : outcome === "reply_filed" ? "Arguments" : c.stage,
      reply: outcome === "reply_time" ? "pending" : outcome === "reply_filed" ? "filed" : c.reply_status, due: outcome === "reply_time" ? next || null : outcome === "reply_filed" ? null : c.reply_due,
    } },
    event(caseId, u.id, outcome === "disposed" ? "disposed" : "hearing", title, [note, next && outcome !== "disposed" ? `Next date ${fmt(next, "en", "long")}.` : ""].filter(Boolean).join(" "), null, on),
  ]);
  await audit(u, "Recorded hearing", c.case_no);
  refresh();
  return { ok: "Hearing recorded." };
}
export async function markReplyFiled(caseId: number) {
  const u = await requireAdmin();
  const c = await getCase(u, caseId);
  if (!c || c.reply_status !== "pending") return;
  await save([{ sql: "UPDATE cases SET reply_status='filed', reply_due=NULL, stage=CASE WHEN stage IN ('Notice','Reply') THEN 'Arguments' ELSE stage END, updated_at=@at WHERE id=@caseId", args: { caseId, at: now() } }, event(caseId, u.id, "reply", "Reply filed")]);
  await audit(u, "Marked reply filed", c.case_no);
  refresh();
}
export async function closeCase(caseId: number) {
  const u = await requireAdmin();
  const c = await getCase(u, caseId);
  if (!c || c.status === "disposed" || c.open_directions) return;
  await save([{ sql: "UPDATE cases SET status='disposed', stage='Disposed', next_hearing=NULL, updated_at=@at WHERE id=@caseId", args: { caseId, at: now() } }, event(caseId, u.id, "disposed", "Case disposed of", "All directions completed.")]);
  await audit(u, "Closed case", c.case_no);
  refresh();
}
export async function addInstruction(caseId: number, _: FormState, f: FormData): Promise<FormState> {
  const u = await requireUser();
  if (u.role === "officer") return { error: "Only the SDM or an administrator can add an instruction." };
  const c = await getCase(u, caseId);
  const text = str(f, "text");
  if (!c) return { error: "This case was not found." };
  if (text.length < 3 || text.length > 1000) return { error: "Write the note in 3 to 1,000 characters." };
  await save([event(caseId, u.id, "instruction", u.role === "sdm" ? "Instruction from the SDM" : "Office note", text)]);
  await audit(u, "Added instruction", c.case_no);
  refresh();
  return { ok: "Added to the case history." };
}

// ---------------------------------------------------------------- papers
export async function addDocument(caseId: number, _: FormState, f: FormData): Promise<FormState> {
  const u = await requireAdmin();
  const c = await getCase(u, caseId);
  if (!c) return { error: "This case was not found." };
  const file = f.get("file"), kind = str(f, "kind"), on = str(f, "doc_date");
  if (!(file instanceof File) || !file.size) return { error: "Choose a file." };
  if (file.size > 4 * 1024 * 1024) return { error: "The file is larger than 4 MB." };
  if (!(kind in DOC_KINDS)) return { error: "Choose the type of paper." };
  if (!isIsoDate(on) || on > today()) return { error: "Enter the date on the paper. It cannot be in the future." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniff(bytes);
  if (!type) return { error: "Only PDF, JPG and PNG files can be added." };
  let pages: string[] = [];
  if (type.mime === "application/pdf") {
    try { pages = await readPages(bytes); } catch { return { error: "This PDF could not be opened. It may be damaged or locked with a password." }; }
  }
  const stored = `${randomUUID()}.${type.ext}`;
  const title = str(f, "title").slice(0, 160) || DOC_KINDS[kind];
  const [{ id: docId }] = await save([
    { sql: "INSERT INTO documents (case_id, kind, title, doc_date, file_name, stored_name, mime, page_count, user_id, created_at) VALUES (@caseId,@kind,@title,@on,@name,@stored,@mime,@n,@uid,@at)", args: { caseId, kind, title, on, name: file.name.slice(0, 200), stored, mime: type.mime, n: Math.max(pages.length, 1), uid: u.id, at: now() } },
    { sql: "INSERT INTO files (name, data) VALUES (@stored, @bytes)", args: { stored, bytes } },
    ...pages.flatMap((text, i) => (text.trim() ? [{ sql: "INSERT INTO document_pages (document_id, page, text) VALUES ((SELECT id FROM documents WHERE stored_name=@stored),@page,@text)", args: { stored, page: i + 1, text } }] : [])),
    event(caseId, u.id, kind === "order" ? "order" : "document", `${DOC_KINDS[kind]} added`, title === DOC_KINDS[kind] ? "" : title, stored, on),
  ]);
  await audit(u, "Added paper", `${c.case_no}, ${title}`);
  refresh();
  redirect(kind === "order" && aiFeatures() ? `/cases/${caseId}/review/${docId}` : `/cases/${caseId}`);
}

// ---------------------------------------------------------------- directions
const DirInput = z.object({ text: z.string().min(5, "Write what the court directed.").max(1000), responsible: z.string().min(2, "Enter who is responsible.").max(160), due_on: date });

export async function addDirections(caseId: number, reviewed: number | null, _: FormState, f: FormData): Promise<FormState> {
  const u = await requireAdmin();
  const c = await getCase(u, caseId);
  if (!c) return { error: "This case was not found." };
  // A reviewed order is fixed; a direction typed by hand may name the order and page it comes from.
  const docId = reviewed ?? (Number(str(f, "document_id")) || null);
  const source = docId ? await getDocument(u, docId) : null;
  if (docId && source?.case.id !== caseId) return { error: "This paper was not found." };
  const rows: (z.infer<typeof DirInput> & { page: number | null })[] = [];
  for (let i = 0; i < Math.min(Number(str(f, "count")) || 1, 20); i++) {
    if (reviewed && f.get(`use_${i}`) !== "on") continue;
    const p = DirInput.safeParse({ text: str(f, `text_${i}`), responsible: str(f, `responsible_${i}`), due_on: str(f, `due_on_${i}`) });
    if (!p.success) return { error: firstError(p.error) };
    const page = Number(str(f, `page_${i}`)) || null;
    if (source && (!page || !Number.isInteger(page) || page < 1 || page > source.doc.page_count)) return { error: "Enter the page of the order where this direction appears." };
    rows.push({ ...p.data, page: source ? page : null });
  }
  if (!rows.length) return { error: "Select at least one direction, or go back to the case." };
  await save([
    ...rows.flatMap((r) => [
      { sql: "INSERT INTO directions (case_id, text, responsible, due_on, document_id, page, created_at) VALUES (@caseId,@text,@responsible,@due_on,@docId,@page,@at)", args: { ...r, caseId, docId, at: now() } },
      event(caseId, u.id, "direction", "Direction to be complied with", `${r.text}. Due ${fmt(r.due_on, "en", "long")}.`, docId),
    ]),
    { sql: "UPDATE cases SET status='pending', stage='Compliance', updated_at=@at WHERE id=@caseId", args: { caseId, at: now() } },
  ]);
  await audit(u, "Added directions", `${c.case_no}, ${rows.length}`);
  refresh();
  if (reviewed) redirect(`/cases/${caseId}`);
  return { ok: "Direction added." };
}
export async function completeDirection(id: number, _: FormState, f: FormData): Promise<FormState> {
  const u = await requireAdmin();
  const d = await one<{ case_id: number; text: string; status: string }>("SELECT case_id, text, status FROM directions WHERE id=@id", { id });
  const c = d && (await getCase(u, d.case_id));
  if (!d || !c || d.status !== "open") return { error: "This direction was not found." };
  const on = str(f, "done_on"), note = str(f, "note").slice(0, 500);
  if (!isIsoDate(on) || on > today()) return { error: "Enter the date it was completed. It cannot be in the future." };
  if (note.length < 3) return { error: "Write how it was completed, such as the order or dispatch number." };
  await save([{ sql: "UPDATE directions SET status='done', done_on=@on, done_note=@note WHERE id=@id", args: { id, on, note } }, event(c.id, u.id, "done", "Direction completed", `${d.text}. ${note}`, null, on)]);
  await audit(u, "Completed direction", c.case_no);
  refresh();
  return { ok: "Marked as completed." };
}

// ---------------------------------------------------------------- reports asked by the SDM
export async function askReport(directionId: number, _: FormState, f: FormData): Promise<FormState> {
  const u = await requireUser();
  if (u.role === "officer") return { error: "Only the SDM or an administrator can ask for a report." };
  const d = await one<{ case_id: number; text: string; status: string }>("SELECT case_id, text, status FROM directions WHERE id=@id", { id: directionId });
  const c = d && (await getCase(u, d.case_id));
  if (!d || !c || d.status !== "open") return { error: "This direction was not found." };
  const due = str(f, "due_on"), note = str(f, "note").slice(0, 500);
  if (!isIsoDate(due) || due < today()) return { error: "Choose the date by which the report should come." };
  if (await one("SELECT 1 FROM report_requests WHERE direction_id=@id AND answered_on IS NULL", { id: directionId })) return { error: "A report has already been asked for and is awaited." };
  const [{ id }] = await save([
    { sql: "INSERT INTO report_requests (case_id, direction_id, note, asked_by, asked_on, due_on) VALUES (@c,@d,@note,@by,@on,@due)", args: { c: c.id, d: directionId, note, by: u.name, on: today(), due } },
    event(c.id, u.id, "instruction", "Report asked for", [/[.।]$/.test(d.text) ? d.text : `${d.text}.`, `To be given by ${fmt(due, "en", "long")}.`, note].filter(Boolean).join(" ")),
  ]);
  await audit(u, "Asked for report", c.case_no);
  await notifyReportAsked({ id, case_id: c.id, case_no: c.case_no, department_id: c.department_id, text: d.text, due_on: due, note });
  refresh();
  return { ok: "Report asked for." };
}
/** An officer may answer for their own department only. The SDM's office may record an answer it received, in the officer's name. The case record itself is not changed. */
export async function answerReport(id: number, _: FormState, f: FormData): Promise<FormState> {
  const u = await requireUser();
  const r = await getReport(u, id);
  if (!r || (u.role === "officer" && u.department_id !== r.department_id)) return { error: "This request was not found." };
  if (r.answered_on) return { error: "This report has already been given." };
  const answer = str(f, "answer"), expected = str(f, "expected_on"), on = str(f, "done_on");
  // The office may record that the work is finished, which closes the order as well.
  const done = str(f, "done") === "1" && u.role === "admin";
  if (answer.length < 3 || answer.length > 1000) return { error: "Write what the officer said, in 3 to 1,000 characters." };
  if (done && (!isIsoDate(on) || on > today())) return { error: "Enter the date it was completed. It cannot be in the future." };
  if (!done && (expected || u.role === "officer") && (!isIsoDate(expected) || expected < today())) return { error: "Enter the date by which it will be completed." };
  const by = !done && expected ? expected : null;
  await save([
    { sql: "UPDATE report_requests SET answer=@answer, expected_on=@by, answered_by=@who, answered_on=@today WHERE id=@id AND answered_on IS NULL", args: { id, answer, by, who: u.role === "officer" ? u.name : r.responsible, today: today() } },
    event(r.case_id, u.id, "report", "Report from the department", by ? `${sentence(answer)} Expected to be completed by ${fmt(by, "en", "long")}.` : answer),
    ...(done ? [{ sql: "UPDATE directions SET status='done', done_on=@on, done_note=@note WHERE id=@d AND status='open'", args: { d: r.direction_id, on, note: answer.slice(0, 500) } }, event(r.case_id, u.id, "done", "Direction completed", r.text, null, on)] : []),
  ]);
  if (done) await audit(u, "Completed direction", r.case_no);
  await audit(u, "Gave report", r.case_no);
  refresh();
  return { ok: "Report saved." };
}

// ---------------------------------------------------------------- alerts
export async function sendRemindersNow(): Promise<FormState> {
  const u = await requireAdmin();
  const r = await runReminders();
  await audit(u, "Prepared reminders", `${r.created} messages`);
  refresh();
  return { ok: r.created ? `${r.created}` : "0" };
}
const RecipientInput = z.object({ name: z.string().min(2, "Enter a name.").max(120), designation: z.string().max(120), phone: z.string().max(20).regex(/^[+\d\s-]*$/, "Enter a valid phone number."), email: z.union([z.literal(""), z.email("Enter a valid email address.")]) });
export async function saveRecipient(id: number | null, _: FormState, f: FormData): Promise<FormState> {
  const u = await requireAdmin();
  const p = RecipientInput.safeParse(Object.fromEntries(["name", "designation", "phone", "email"].map((k) => [k, str(f, k)])));
  if (!p.success) return { error: firstError(p.error) };
  const on = (k: string) => (f.get(k) === "on" ? 1 : 0);
  const row = { ...p.data, dept: Number(str(f, "department_id")) || null, sms: on("sms"), em: on("email_on"), wa: on("whatsapp"), esc: on("escalation"), dig: on("digest") };
  if ((row.sms || row.wa) && !row.phone) return { error: "Enter a phone number for SMS or WhatsApp." };
  if (row.em && !row.email) return { error: "Enter an email address for email alerts." };
  if (!row.sms && !row.em && !row.wa) return { error: "Choose at least one way to send alerts." };
  if (id) await run("UPDATE recipients SET name=@name, designation=@designation, phone=@phone, email=@email, department_id=@dept, sms=@sms, email_on=@em, whatsapp=@wa, escalation=@esc, digest=@dig WHERE id=@id", { ...row, id });
  else await run("INSERT INTO recipients (name, designation, phone, email, department_id, sms, email_on, whatsapp, escalation, digest) VALUES (@name,@designation,@phone,@email,@dept,@sms,@em,@wa,@esc,@dig)", row);
  await audit(u, id ? "Changed alert recipient" : "Added alert recipient", row.name);
  refresh();
  return { ok: "Saved." };
}
export async function removeRecipient(id: number) {
  const u = await requireAdmin();
  const r = await one<{ name: string }>("SELECT name FROM recipients WHERE id=@id", { id });
  if (!r) return;
  await run("UPDATE recipients SET active=0 WHERE id=@id", { id });
  await audit(u, "Removed alert recipient", r.name);
  refresh();
}

// ---------------------------------------------------------------- settings
export async function saveSettings(_: FormState, f: FormData): Promise<FormState> {
  const u = await requireAdmin();
  const days = Number(str(f, "reminder_days"));
  if (!Number.isInteger(days) || days < 1 || days > 30) return { error: "Choose between 1 and 30 days." };
  await run("UPDATE settings SET value=@v WHERE key='reminder_days'", { v: String(days) });
  await run("UPDATE settings SET value=@v WHERE key='officer_scope'", { v: str(f, "officer_scope") === "all" ? "all" : "own" });
  await run("UPDATE settings SET value=@v WHERE key='message_lang'", { v: str(f, "message_lang") === "en" ? "en" : "hi" });
  await audit(u, "Changed settings", "");
  refresh();
  return { ok: "Saved." };
}
export async function addUser(_: FormState, f: FormData): Promise<FormState> {
  const u = await requireAdmin();
  const p = z.object({
    name: z.string().min(2, "Enter a name.").max(120), username: z.string().regex(/^[a-z0-9._-]{3,40}$/, "Use 3 to 40 small letters, numbers, dots or dashes for the username."),
    password: z.string().min(10, "Use at least 10 characters for the password.").max(200), role: z.enum(["sdm", "admin", "officer"]), department_id: z.string(),
  }).safeParse({ name: str(f, "name"), username: str(f, "username").toLowerCase(), password: String(f.get("password") ?? ""), role: str(f, "role"), department_id: str(f, "department_id") });
  if (!p.success) return { error: firstError(p.error) };
  const v = p.data, dept = Number(v.department_id) || null;
  if (v.role === "officer" && !dept) return { error: "Choose a department for a department officer." };
  if (await one("SELECT 1 FROM users WHERE username=@x", { x: v.username })) return { error: "This username is already in use." };
  await run("INSERT INTO users (name, username, password_hash, role, designation, department_id) VALUES (@name,@username,@hash,@role,@des,@dept)", { name: v.name, username: v.username, hash: hashPassword(v.password), role: v.role, dept: v.role === "officer" ? dept : null, des: { sdm: "Sub-Divisional Magistrate", admin: "Administrator", officer: "Department officer" }[v.role] });
  await audit(u, "Added user", v.username);
  refresh();
  return { ok: "User added." };
}
export async function setUserActive(id: number, active: boolean) {
  const u = await requireAdmin();
  if (id === u.id) return;
  await run("UPDATE users SET active=@a WHERE id=@id", { id, a: active ? 1 : 0 });
  if (!active) await run("DELETE FROM sessions WHERE user_id=@id", { id });
  await audit(u, active ? "Turned on user" : "Turned off user", String(id));
  refresh();
}
export async function resetDemo() {
  await requireAdmin();
  if (!DEMO) return;
  await save(resetStatements(await departments()));
  redirect("/login");
}
