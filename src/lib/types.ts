export type Role = "sdm" | "admin" | "officer";
export type Readiness = "overdue" | "reply" | "due" | "ready" | "closed";
export type Risk = "high" | "medium" | "low";

export interface User { id: number; name: string; name_hi: string; username: string; role: Role; designation: string; department_id: number | null; active: number }
export interface Department { id: number; name: string; name_hi: string }
export interface CaseRow {
  id: number; case_no: string; case_type: string; year: number; petitioner: string; respondent: string; court: string;
  department_id: number; dept_name: string; dept_name_hi: string; village: string; subject: string; land: string | null;
  filed_on: string; stage: string; status: "pending" | "disposed"; next_hearing: string | null; reply_status: "none" | "pending" | "filed";
  reply_due: string | null; officer: string; advocate: string; linked_case_id: number | null; created_at: string;
  next_due: string | null; open_directions: number; overdue_directions: number; readiness: Readiness;
}
export interface Direction {
  id: number; case_id: number; text: string; responsible: string; due_on: string; status: "open" | "done"; done_on: string | null; done_note: string | null;
  document_id: number | null; page: number | null;
}
export interface DirectionRow extends Direction { case_no: string; department_id: number; dept_name: string; dept_name_hi: string; petitioner: string; respondent: string; next_hearing: string | null; case_type: string }
/** The latest report the SDM asked for on a direction, and the officer's answer. */
export interface ReportRow { id: number; case_id: number; direction_id: number; note: string; asked_by: string; asked_on: string; due_on: string; answer: string | null; expected_on: string | null; answered_by: string | null; answered_on: string | null; case_no: string; department_id: number; text: string; responsible: string }
export interface OfficerRow { responsible: string; open: number; overdue: number; oldest: string | null; done: number; on_time: number }
export interface Doc { id: number; case_id: number; kind: string; title: string; doc_date: string; file_name: string | null; stored_name: string | null; mime: string | null; page_count: number }
export interface EventRow { id: number; case_id: number; date: string; kind: string; title: string; detail: string; document_id: number | null; user_name: string | null; page_count: number | null; doc_title: string | null }
export interface Recipient { id: number; name: string; designation: string; phone: string; email: string; department_id: number | null; sms: number; email_on: number; whatsapp: number; escalation: number; digest: number; active: number; dept_name: string | null; dept_name_hi: string | null }
export interface AlertRow { id: number; case_id: number | null; case_no: string | null; kind: string; channel: string; recipient: string; message: string; message_en: string | null; message_hi: string | null; for_date: string; status: string; created_at: string }

export const CASE_TYPES: Record<string, string> = {
  WP: "Writ petition", WA: "Writ appeal", CONC: "Contempt petition", RCSA: "Civil suit", SA: "Second appeal",
  APPEAL: "Revenue appeal", REVISION: "Revenue revision", MISC: "Miscellaneous petition",
};
export const COURTS = ["High Court, Gwalior", "Civil Court, Dabra", "District Court, Gwalior", "Commissioner, Gwalior", "Board of Revenue, Gwalior", "Supreme Court"];
export const STAGES = ["Notice", "Reply", "Arguments", "Order reserved", "Compliance", "Disposed"];
export const DOC_KINDS: Record<string, string> = { petition: "Petition", reply: "Reply", order: "Court order", compliance: "Compliance report", other: "Other paper" };
