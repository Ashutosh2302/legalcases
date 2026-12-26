import { all, now, one, run, setting } from "./db";
import { addDays, daysBetween, fmt, today, type Lang } from "./dates";
import { morningText } from "./digest";
import { tr } from "./i18n";
import type { Recipient } from "./types";

type Row = { id: number; case_no: string; court: string; department_id: number; next_hearing: string; reply_status: string };
type Dir = { id: number; case_id: number; case_no: string; text: string; due_on: string; department_id: number };

const HOOK: Record<string, string | undefined> = { sms: process.env.SMS_WEBHOOK_URL, email: process.env.EMAIL_WEBHOOK_URL, whatsapp: process.env.WHATSAPP_WEBHOOK_URL };
export const gatewaysReady = () => ({ sms: !!HOOK.sms, email: !!HOOK.email, whatsapp: !!HOOK.whatsapp });

async function deliver(channel: string, to: string, message: string): Promise<"recorded" | "sent" | "failed"> {
  const url = HOOK[channel];
  if (!url) return "recorded";
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ to, message }), signal: AbortSignal.timeout(10_000) });
    return r.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

const sentence = (s: string) => (/[.।]$/.test(s) ? s : `${s}.`);
type Tally = { created: number; sent: number; failed: number };
/** Messages go out in the language chosen in Settings. Hindi unless changed. */
export const messageLang = async (): Promise<Lang> => ((await setting("message_lang")) === "en" ? "en" : "hi");
const active = () => all<Recipient>("SELECT * FROM recipients WHERE active = 1");
const forDept = (people: Recipient[], d: number) => people.filter((p) => !p.escalation && (p.department_id === null || p.department_id === d));

async function notify(key: string, caseId: number | null, kind: string, message: string, to: Recipient[], result: Tally = { created: 0, sent: 0, failed: 0 }): Promise<Tally> {
  const t = today();
  for (const p of to) {
    for (const [channel, on, address] of [["sms", p.sms, p.phone], ["email", p.email_on, p.email], ["whatsapp", p.whatsapp, p.phone]] as const) {
      if (!on || !address) continue;
      const dedupe = `${t}|${key}|${p.id}|${channel}`;
      // Claim the message first, so two runs at once cannot both send it.
      const isNew = (await run("INSERT OR IGNORE INTO alerts (dedupe, case_id, kind, channel, recipient_id, recipient, message, for_date, status, created_at) VALUES (@dedupe,@caseId,@kind,@channel,@pid,@name,@message,@t,'sending',@at)", { dedupe, caseId, kind, channel, pid: p.id, name: p.name, message, t, at: now() })).changes;
      if (!isNew && !(await run("UPDATE alerts SET status='sending' WHERE dedupe=@dedupe AND (status='failed' OR (status='sending' AND created_at < @stale))", { dedupe, stale: new Date(Date.now() - 600_000).toISOString() })).changes) continue;
      const status = await deliver(channel, address, message);
      await run("UPDATE alerts SET status=@status WHERE dedupe=@dedupe", { status, dedupe });
      if (isNew) result.created++;
      if (status === "sent") result.sent++;
      if (status === "failed") result.failed++;
    }
  }
  return result;
}

type Asked = { id: number; case_id: number; case_no: string; department_id: number; text: string; due_on: string; note: string };
export async function askMessage(r: Asked): Promise<string> {
  const lang = await messageLang(), t = tr(lang);
  return [t("{no}: The SDM has asked for a report by {date}.", { no: r.case_no, date: fmt(r.due_on, lang, "long") }), `${sentence(r.text)}`, r.note].filter(Boolean).join(" ");
}
/** The people who receive messages for a department. */
export const contacts = async (department: number) => forDept(await active(), department);
/** Tells the department at once that the SDM wants a report. */
export async function notifyReportAsked(r: Asked) {
  return notify(`ask:${r.id}`, r.case_id, "ask", await askMessage(r), forDept(await active(), r.department_id));
}

/**
 * Prepares the day's messages: every hearing in the coming week, every direction due within a
 * week, an escalation for each overdue direction, and one morning summary. Safe to run repeatedly:
 * a person gets one message per matter, per channel, per day. A failed message is tried again on the next run.
 */
export async function runReminders(): Promise<Tally> {
  const day = today(), lang = await messageLang(), t = tr(lang);
  const until = addDays(day, Number(await setting("reminder_days")) || 7);
  const people = await active();
  const hearings = await all<Row>("SELECT id, case_no, court, department_id, next_hearing, reply_status FROM cases WHERE status='pending' AND next_hearing BETWEEN @day AND @until ORDER BY next_hearing", { day, until });
  const dirs = await all<Dir>("SELECT x.id, x.case_id, c.case_no, x.text, x.due_on, c.department_id FROM directions x JOIN cases c ON c.id = x.case_id WHERE x.status='open' AND x.due_on <= @until ORDER BY x.due_on", { until });
  const result: Tally = { created: 0, sent: 0, failed: 0 };

  await notify("digest", null, "digest", await morningText(lang), people.filter((p) => p.digest), result);
  for (const d of dirs) {
    const n = daysBetween(d.due_on, day), date = fmt(d.due_on, lang, "long");
    if (n > 0) await notify(`over:${d.id}`, d.case_id, "overdue", `${t(n === 1 ? "{no}: A court direction is 1 day overdue." : "{no}: A court direction is {n} days overdue.", { no: d.case_no, n })} ${sentence(d.text)} ${t("It was due on {date}.", { date })}`, [...people.filter((p) => p.escalation), ...forDept(people, d.department_id)], result);
    else await notify(`due:${d.id}`, d.case_id, "due", `${d.case_no}: ${sentence(d.text)} ${t("Due on {date}.", { date })}`, forDept(people, d.department_id), result);
  }
  const waiting = await all<{ id: number; case_id: number; case_no: string; department_id: number; due_on: string }>("SELECT r.id, r.case_id, c.case_no, c.department_id, r.due_on FROM report_requests r JOIN cases c ON c.id = r.case_id JOIN directions x ON x.id = r.direction_id WHERE r.answered_on IS NULL AND x.status='open' AND r.due_on < @day", { day });
  for (const r of waiting) await notify(`await:${r.id}`, r.case_id, "ask", t("{no}: The report asked for by the SDM was due on {date} and has not come.", { no: r.case_no, date: fmt(r.due_on, lang, "long") }), forDept(people, r.department_id), result);
  for (const c of hearings) {
    const n = daysBetween(day, c.next_hearing), date = fmt(c.next_hearing, lang, "long"), court = t(c.court);
    const text = t(n === 0 ? "{no} is listed today, {date}, at {court}." : n === 1 ? "{no} is listed tomorrow, {date}, at {court}." : "{no} is listed in {n} days, on {date}, at {court}.", { no: c.case_no, n, date, court });
    await notify(`hear:${c.id}`, c.id, "hearing", c.reply_status === "pending" ? `${text} ${t("The reply is still pending.")}` : text, forDept(people, c.department_id), result);
  }
  await run("INSERT INTO settings (key, value) VALUES ('last_reminder_run', @v) ON CONFLICT(key) DO UPDATE SET value = @v", { v: now() });
  await run("INSERT INTO settings (key, value) VALUES ('last_reminder_day', @v) ON CONFLICT(key) DO UPDATE SET value = @v", { v: day });
  return result;
}
export const ranToday = async () => (await one<{ value: string }>("SELECT value FROM settings WHERE key='last_reminder_day'"))?.value === today();
