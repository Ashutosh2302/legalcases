import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton, ActionForm, Ask, FileInput, Modal } from "@/components/client";
import { ReportAnswer, ReportStep } from "@/components/report";
import { Chip, Empty, Icon, Section, Soon } from "@/components/ui";
import { addDirections, addDocument, addInstruction, closeCase, completeDirection, markReplyFiled, recordHearing } from "@/lib/actions";
import { aiFeatures } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { daysBetween, fmt, today } from "@/lib/dates";
import { getT } from "@/lib/lang";
import { getCaseFile, reportsByDirection, riskOf } from "@/lib/queries";
import { CASE_TYPES, DOC_KINDS } from "@/lib/types";
import { away, late } from "@/lib/words";

type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const f = await getCaseFile(await requireUser(), Number((await params).id));
  return { title: f?.case.case_no ?? "Case" };
}

export default async function CasePage({ params }: Props) {
  const u = await requireUser();
  const file = await getCaseFile(u, Number((await params).id));
  if (!file) notFound();
  const { lang, t } = await getT();
  const { case: c, directions, documents, events, linked } = file;
  const T = today(), admin = u.role === "admin", open = c.status === "pending";
  const risk = riskOf(c), reports = await reportsByDirection(u);
  const dept = lang === "hi" ? c.dept_name_hi : c.dept_name;
  const ai = aiFeatures(), orders = documents.filter((d) => d.kind === "order");
  const dirFields = (
    <>
      <input type="hidden" name="count" value="1" />
      <label className="field">{t("What the court directed")}<textarea className="input" name="text_0" rows={3} required /></label>
      <div className="grid gap-4 sm:grid-cols-2"><label className="field">{t("Responsible")}<input className="input" name="responsible_0" defaultValue={c.officer} required /></label><label className="field">{t("Due on")}<input className="input" type="date" name="due_on_0" required /></label></div>
      {orders.length > 0 && <div className="grid gap-4 sm:grid-cols-[1fr_7.5rem]"><label className="field">{t("Court order")}<select className="input" name="document_id" defaultValue=""><option value="">{t("None")}</option>{orders.map((d) => <option key={d.id} value={d.id}>{t(d.title)}, {fmt(d.doc_date, lang)}</option>)}</select></label><label className="field">{t("Page")}<input className="input" type="number" name="page_0" min={1} inputMode="numeric" /></label></div>}
    </>
  );
  const facts: [string, React.ReactNode][] = [
    ["Department", dept], ["Village", c.village || "–"], ["Land", c.land || "–"], ["Court", t(c.court)], ["Filed on", fmt(c.filed_on, lang, "long")], ["Stage", t(c.stage)],
    ["Officer in charge", t(c.officer) || "–"], ["Government advocate", t(c.advocate) || "–"],
  ];
  return (
    <>
      <header className="flex flex-col gap-2">
        <Link href="/cases" className="link no-print inline-flex min-h-8 items-center gap-1.5 self-start"><Icon name="back" size={17} />{t("Case register")}</Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex-[1_1_26.25rem]"><p className="text-base font-semibold text-mute">{c.case_no} · {t(CASE_TYPES[c.case_type])}</p><h1 className="mt-0.5">{c.petitioner} v. {c.respondent}</h1><p className="mt-1 text-base text-mute">{c.subject}</p></div>
          <div className="no-print flex flex-wrap gap-2.5">
            {open && <Link className="btn" href={`/cases/${c.id}/brief`}><Icon name="print" />{t("Hearing brief")}</Link>}
          {admin && (
            <>
              <Link className="btn" href={`/cases/${c.id}/edit`}><Icon name="edit" />{t("Edit")}</Link>
              <Modal label={t("Add document")} icon="upload" title={t("Add a document")}>
                <ActionForm action={addDocument.bind(null, c.id)} submit={t("Add document")}>
                  <label className="field">{t("File, up to 4 MB")}<FileInput accept="application/pdf,image/jpeg,image/png" /></label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="field">{t("Type of paper")}<select className="input" name="kind" defaultValue="order">{Object.entries(DOC_KINDS).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}</select></label>
                    <label className="field">{t("Date on the paper")}<input className="input" type="date" name="doc_date" max={T} defaultValue={T} required /></label>
                  </div>
                  <label className="field">{t("Title (optional)")}<input className="input" name="title" /></label>
                  <p className="text-sm text-mute">{t(ai ? "When you add a court order, its directions and deadlines are picked out for you to check." : "After adding a court order, enter its directions and dates with Add direction.")}</p>
                </ActionForm>
              </Modal>
              {open && (
                <Modal main label={t("Record hearing")} icon="plus" title={t("Record a hearing")}>
                  <ActionForm action={recordHearing.bind(null, c.id)} submit={t("Save hearing")}>
                    <label className="field">{t("What happened")}<select className="input" name="outcome" defaultValue="adjourned"><option value="adjourned">{t("Adjourned")}</option><option value="reply_filed">{t("Reply filed")}</option><option value="reply_time">{t("More time given for reply")}</option><option value="reserved">{t("Order reserved")}</option><option value="disposed">{t("Case disposed of")}</option></select></label>
                    <div className="grid gap-4 sm:grid-cols-2"><label className="field">{t("Hearing date")}<input className="input" type="date" name="date" max={T} defaultValue={T} required /></label><label className="field">{t("Next hearing")}<input className="input" type="date" name="next_date" /></label></div>
                    <label className="field">{t("Note")}<textarea className="input" name="note" rows={3} /></label>
                  </ActionForm>
                </Modal>
              )}
            </>
          )}
          </div>
        </div>
      </header>

      <section className="card grid gap-x-8 gap-y-5 p-5 sm:grid-cols-3 sm:p-6">
        <Fact label={t("Next hearing")} value={c.next_hearing ? fmt(c.next_hearing, lang, "day") : t(open ? "Not listed" : "Case disposed of")} note={c.next_hearing ? `${away(daysBetween(T, c.next_hearing), t)} · ${t(c.court)}` : t(c.court)} />
        {c.reply_status === "pending" && !c.overdue_directions
          ? <Fact label={t("Reply")} value={t("Pending")} tone="amber" note={c.reply_due ? t("Due {d}", { d: fmt(c.reply_due, lang, "long") }) : t("No date recorded")}>{admin && <ActionButton className="link min-h-9" action={markReplyFiled.bind(null, c.id)}>{t("Mark reply as filed")}</ActionButton>}</Fact>
          : <Fact label={t("Compliance due")} value={c.next_due ? fmt(c.next_due, lang, "long") : t("Nothing pending")} tone={c.overdue_directions ? "red" : undefined} note={c.next_due ? (c.overdue_directions ? late(daysBetween(c.next_due, T), t) : away(daysBetween(T, c.next_due), t)) : t("No open direction from the court")} />}
        <Fact label={t("Contempt risk")} value={t({ high: "High", medium: "Medium", low: "Low" }[risk.level])} tone={risk.level === "high" ? "red" : risk.level === "medium" ? "amber" : undefined} note={risk.reasons.length ? risk.reasons.map((r) => t(r)).join(". ") + "." : t("No deadline is at risk")} />
      </section>

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[3_1_33.75rem] flex-col gap-6">
          <Section title={t("Directions and compliance")} aside={admin && open ? <Modal small label={t("Add direction")} title={t("Add a direction")}><ActionForm action={addDirections.bind(null, c.id, null)} submit={t("Add direction")}>{dirFields}</ActionForm></Modal> : undefined}>
            {directions.length ? (
              <ul className="divide-y divide-line">
                {directions.map((d) => {
                  const n = daysBetween(T, d.due_on);
                  return (
                    <li key={d.id} className="flex flex-wrap items-start gap-x-5 gap-y-2 py-4 first:pt-1 last:pb-0">
                      <div className="flex-[1_1_20rem]"><p className={`font-medium ${d.status === "done" ? "text-mute" : ""}`}>{t(d.text)}</p><p className="mt-0.5 text-sm text-mute">{t(d.responsible)} · {d.status === "done" ? t("Completed {d}", { d: fmt(d.done_on, lang) }) : t("Due {d}", { d: fmt(d.due_on, lang) })}{d.done_note ? `. ${t(d.done_note)}` : ""}{d.document_id && <> · <Link className="link" href={`/papers/${d.document_id}?page=${d.page ?? 1}`}>{t("Order, page {n}", { n: d.page ?? 1 })}</Link></>}</p></div>
                      <div className="flex flex-wrap items-center gap-x-4">
                        {d.status === "done" ? <Chip tone="plain">{t("Done")}</Chip> : n < 0 ? <Chip tone="red">{late(-n, t)}</Chip> : <Chip tone={n <= 7 ? "amber" : "plain"} icon="clock">{away(n, t)}</Chip>}
                        {d.status === "open" && <ReportStep u={u} r={reports.get(d.id)} direction={{ ...d, case_no: c.case_no, department_id: c.department_id }} t={t} lang={lang} />}
                        {admin && d.status === "open" && !(reports.get(d.id) && !reports.get(d.id)!.answered_on) && (
                          <Modal small label={t("Mark done")} title={t("Mark as completed")}>
                            <ActionForm action={completeDirection.bind(null, d.id)} submit={t("Mark as completed")}>
                              <p>{t(d.text)}</p>
                              <label className="field">{t("Completed on")}<input className="input" type="date" name="done_on" defaultValue={T} max={T} required /></label>
                              <label className="field">{t("How it was completed")}<textarea className="input" name="note" rows={3} required placeholder={t("Order or dispatch number")} /></label>
                            </ActionForm>
                          </Modal>
                        )}
                      </div>
                      <ReportAnswer r={reports.get(d.id)} t={t} lang={lang} />
                    </li>
                  );
                })}
              </ul>
            ) : <Empty>{t("The court has not given any direction in this case.")}</Empty>}
            {admin && open && c.stage === "Compliance" && !c.open_directions && <div className="flex flex-wrap items-center gap-4 border-t border-line pt-4"><span className="text-mute">{t("All directions are completed.")}</span><ActionButton action={closeCase.bind(null, c.id)} confirm={t("Close this case as disposed of?")}>{t("Close case")}</ActionButton></div>}
          </Section>

          <Section title={t("Case history")} sub={t("Stays with the case when officers are transferred")}>
            <ol>
              {events.map((e, i) => (
                <li key={e.id} className="grid grid-cols-[0.875rem_minmax(0,1fr)] gap-x-4 sm:grid-cols-[6.25rem_0.875rem_minmax(0,1fr)]">
                  <span className="hidden pt-px text-sm text-mute sm:block">{fmt(e.date, lang)}</span>
                  <span className="flex flex-col items-center" aria-hidden="true"><span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${e.kind === "instruction" ? "bg-amber-mark" : i === 0 ? "bg-accent" : "bg-grey-mark"}`} />{i < events.length - 1 && <span className="w-px flex-1 bg-line" />}</span>
                  <div className="flex flex-col gap-0.5 pb-5">
                    <span className="text-sm text-mute sm:hidden">{fmt(e.date, lang)}</span>
                    <span className="font-semibold">{t(e.title)}{e.case_id !== c.id && linked && <span className="font-normal text-mute"> · {linked.case_no}</span>}</span>
                    {e.detail && <span className="text-mute">{e.detail}</span>}
                    {e.document_id && e.doc_title && <Link href={`/papers/${e.document_id}`} className="link inline-flex items-center gap-1.5 self-start text-sm"><Icon name="doc" size={15} />{t(e.doc_title)}, {t(e.page_count === 1 ? "1 page" : "{n} pages", { n: e.page_count ?? 1 })}</Link>}
                    {e.user_name && <span className="text-tiny text-mute">{t("Entered by {name}", { name: t(e.user_name) })}</span>}
                  </div>
                </li>
              ))}
            </ol>
          </Section>
        </div>

        <div className="flex min-w-0 flex-[2_1_21.25rem] flex-col gap-6">
          {ai && <div className="no-print"><Section title={t("Ask this case")} sub={t("Answers come from the case papers")}>
            <Ask caseId={c.id} examples={[c.case_type === "CONC" ? t("Within how many days was the name to be restored?") : t("What did the court direct?"), t("When is the next hearing?")]} />
          </Section></div>}
          {u.role !== "officer" && open && (
            <div className="no-print"><Section title={t(u.role === "sdm" ? "Give an instruction" : "Add a note")}>
              <ActionForm action={addInstruction.bind(null, c.id)} submit={t("Save note")} reset><textarea className="input" name="text" rows={3} aria-label={t("Note")} placeholder={t("For example: bring the original record to the next hearing.")} required /></ActionForm>
            </Section></div>
          )}
          <Section title={t("Case details")}>
            <dl className="grid grid-cols-2 gap-x-5 gap-y-3.5">
              {facts.map(([k, v]) => <div key={k}><dt className="text-tiny text-mute">{t(k)}</dt><dd className="font-medium">{v}</dd></div>)}
              {linked && <div className="col-span-2"><dt className="text-tiny text-mute">{t("Linked case")}</dt><dd><Link className="link" href={`/cases/${linked.id}`}>{linked.case_no}</Link></dd></div>}
            </dl>
          </Section>
          <Section title={t("Papers")}>
            {documents.length ? <ul className="divide-y divide-line">{documents.map((d) => <li key={d.id}><Link href={`/papers/${d.id}`} className="flex items-center gap-3 py-2.5 hover:text-accent"><Icon name="doc" className="text-mute" /><span className="min-w-0"><span className="block truncate font-medium">{t(d.title)}</span><span className="text-sm text-mute">{fmt(d.doc_date, lang)} · {t(d.page_count === 1 ? "1 page" : "{n} pages", { n: d.page_count })}</span></span></Link></li>)}</ul> : <Empty>{t("No paper has been added yet.")}</Empty>}
          </Section>
          {!ai && <Link href="/ask" className="card no-print flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-4 hover:border-line2 sm:px-6"><Icon name="ask" className="text-mute" /><span className="font-semibold">{t("Ask this case")}</span><span className="ml-auto"><Soon>{t("Coming soon")}</Soon></span></Link>}
        </div>
      </div>
    </>
  );
}
function Fact({ label, value, note, tone, children }: { label: string; value: string; note: string; tone?: "red" | "amber"; children?: React.ReactNode }) {
  return <div className="flex flex-col gap-0.5"><span className="text-sm text-mute">{label}</span><span className={`flex items-center gap-2 text-[1.375rem] leading-snug font-semibold ${tone === "red" ? "text-red" : tone === "amber" ? "text-amber" : ""}`}>{tone && <Icon name={tone === "red" ? "warn" : "clock"} size={22} />}{value}</span><span className="text-mute">{note}</span>{children && <span>{children}</span>}</div>;
}
