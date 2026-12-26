import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Modal } from "@/components/client";
import { OfficerTable } from "@/components/officer-table";
import { ReportAnswer, ReportStep } from "@/components/report";
import { Chip, Empty, PageHead, Section } from "@/components/ui";
import { completeDirection } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { addDays, daysBetween, fmt, today } from "@/lib/dates";
import { getT } from "@/lib/lang";
import { directionsList, officerRecord, reportsByDirection } from "@/lib/queries";
import type { DirectionRow } from "@/lib/types";
import { away, late } from "@/lib/words";

export const metadata: Metadata = { title: "Compliance" };
export default async function Compliance() {
  const u = await requireUser();
  const { lang, t } = await getT();
  const T = today(), soon = addDays(T, 7);
  const open = await directionsList(u, "open"), done = await directionsList(u, "done", addDays(T, -90));
  const reports = await reportsByDirection(u), officers = await officerRecord(u, addDays(T, -90));
  // While a reply is awaited, Record reply can also close the order.
  const awaited = (id: number) => { const r = reports.get(id); return !!r && !r.answered_on; };
  const list = (rows: DirectionRow[], none: string) => rows.length ? (
    <ul className="divide-y divide-line">
      {rows.map((d) => {
        const n = daysBetween(T, d.due_on);
        return (
          <li key={d.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-4 first:pt-1 last:pb-0">
            <div className="flex-[1_1_17.5rem]"><p className="text-base font-medium">{t(d.text)}</p><p className="mt-0.5 text-sm text-mute"><Link className="link" href={`/cases/${d.case_id}`}>{d.case_no}</Link> · {lang === "hi" ? d.dept_name_hi : d.dept_name} · {t(d.responsible)} · {t(d.status === "done" ? "Completed {d}" : "Due {d}", { d: fmt(d.status === "done" ? d.done_on : d.due_on, lang) })}{d.done_note ? ` · ${t(d.done_note)}` : ""}</p></div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 sm:flex-col sm:items-end">{d.status === "done" ? <Chip tone="plain">{t("Done")}</Chip> : n < 0 ? <Chip tone="red">{late(-n, t)}</Chip> : <Chip tone={n <= 7 ? "amber" : "plain"} icon="clock">{away(n, t)}</Chip>}
            <div className="flex flex-wrap items-center gap-x-5">{d.status === "open" && (d.due_on <= soon || reports.has(d.id)) && <ReportStep u={u} r={reports.get(d.id)} direction={d} t={t} lang={lang} />}
            {u.role === "admin" && d.status === "open" && !awaited(d.id) && <Modal small label={t("Mark done")} title={t("Mark as completed")}><ActionForm action={completeDirection.bind(null, d.id)} submit={t("Mark as completed")}><p>{t(d.text)}</p><label className="field">{t("Completed on")}<input className="input" type="date" name="done_on" defaultValue={T} max={T} required /></label><label className="field">{t("How it was completed")}<textarea className="input" name="note" rows={3} required placeholder={t("Order or dispatch number")} /></label></ActionForm></Modal>}</div>
            </div>
            <ReportAnswer r={reports.get(d.id)} t={t} lang={lang} />
          </li>
        );
      })}
    </ul>
  ) : <Empty>{none}</Empty>;
  const overdue = open.filter((d) => d.due_on < T), near = open.filter((d) => d.due_on >= T && d.due_on <= soon), later = open.filter((d) => d.due_on > soon);
  return (
    <>
      <PageHead title={t("Compliance")} sub={t("What the courts have directed, and by when.")} />
      <Section title={t("Past the date")} sub={String(overdue.length)}>{list(overdue, t("No court order is past its date."))}</Section>
      {officers.length > 0 && <Section title={t("Record of each officer")} sub={t("Completed directions are counted over the last 90 days")}><OfficerTable rows={officers} today={T} t={t} /></Section>}
      <Section title={t("Due within 7 days")} sub={String(near.length)}>{list(near, t("Nothing falls due this week."))}</Section>
      <Section title={t("Due later")} sub={String(later.length)}>{list(later, t("Nothing else is pending."))}</Section>
      <Section title={t("Completed in the last 90 days")} sub={String(done.length)}>{list(done, t("Nothing has been completed yet."))}</Section>
    </>
  );
}
