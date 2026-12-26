import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/client";
import { Icon } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { DEMO } from "@/lib/db";
import { daysBetween, fmt, today } from "@/lib/dates";
import { getT } from "@/lib/lang";
import { getCaseFile, reportsByDirection, riskOf } from "@/lib/queries";
import { CASE_TYPES } from "@/lib/types";
import { away, late } from "@/lib/words";

export const metadata: Metadata = { title: "Hearing brief" };

/** One A4 page with what the officer attending the hearing needs. Everything on it comes from the register. */
export default async function HearingBrief({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const file = await getCaseFile(u, Number((await params).id));
  if (!file) notFound();
  const { lang, t } = await getT();
  const { case: c, directions, documents, events, linked } = file;
  const T = today(), reports = await reportsByDirection(u), risk = riskOf(c);
  const order = documents.find((d) => d.kind === "order");
  // A contempt or connected matter is argued on the order in the earlier case, so that order is carried too.
  const earlier = linked ? ((await getCaseFile(u, linked.id))?.documents ?? []).filter((d) => d.kind === "order").slice(0, 2) : [];
  const papers = [...documents.slice(0, 6), ...earlier];
  const history = events.filter((e) => e.kind !== "edit" && e.date <= T).slice(0, 6);
  const facts: [string, string][] = [
    ["Case", `${c.case_no}, ${t(CASE_TYPES[c.case_type])}`], ["Subject", c.subject], ["Department", lang === "hi" ? c.dept_name_hi : c.dept_name], ["Village and land", [c.village, c.land].filter(Boolean).join(", ") || "–"],
    ["Officer in charge", t(c.officer) || "–"], ["Government advocate", t(c.advocate) || "–"], ["Filed on", fmt(c.filed_on, lang, "long")], ["Stage", t(c.stage)],
  ];
  return (
    <>
      <div className="no-print flex flex-wrap items-center justify-between gap-3"><Link href={`/cases/${c.id}`} className="link inline-flex min-h-11 items-center gap-1.5"><Icon name="back" size={17} />{c.case_no}</Link><PrintButton /></div>
      <article className="card mx-auto flex w-full max-w-[53.75rem] flex-col gap-6 p-6 sm:p-12 print:max-w-none print:gap-4 print:text-[10pt]">
        <header className="grid gap-x-8 gap-y-3 border-b border-ink pb-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end print:grid-cols-[minmax(0,1fr)_auto]">
          <div><p className="font-semibold text-accent">{t("Hearing brief")} · {t(c.court)}</p><h1 className="mt-1 text-[1.5rem]!">{c.petitioner} v. {c.respondent}</h1></div>
          <div className="sm:text-right print:text-right"><p className="text-sm text-mute">{t("Next hearing")}{DEMO && ` · ${t("Sample data")}`}</p><p className="text-lg font-semibold">{c.next_hearing ? fmt(c.next_hearing, lang, "full") : t("Not listed")}</p>{c.next_hearing && <p className="text-sm text-mute">{away(daysBetween(T, c.next_hearing), t)}</p>}</div>
        </header>
        <dl className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2 print:grid-cols-2 print:gap-y-1">{facts.map(([k, v]) => <div key={k} className="print:grid print:grid-cols-[118px_minmax(0,1fr)] print:items-baseline"><dt className="text-tiny text-mute">{t(k)}</dt><dd className="font-medium">{v}</dd></div>)}</dl>

        <section><h2 className="mb-1.5">{t("Position today")}</h2>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {c.reply_status !== "none" && <li>{c.reply_status === "pending" ? `${t("Reply pending")}${c.reply_due ? `, ${t("Due {d}", { d: fmt(c.reply_due, lang, "long") })}` : ""}` : t("The reply is filed.")}</li>}
            {risk.reasons.map((r) => <li key={r} className={risk.level === "high" ? "font-semibold text-red" : "font-semibold"}>{t(r)}</li>)}
            {c.reply_status === "none" && !risk.reasons.length && <li>{t("No deadline is at risk")}</li>}
            {linked && <li>{t("Linked case")}: {linked.case_no}</li>}
          </ul>
        </section>

        <section><h2 className="mb-1.5">{t("What the court directed, and where it stands")}</h2>
          {directions.length ? <ol className="divide-y divide-line border-y border-line">{directions.map((d) => {
            const n = daysBetween(T, d.due_on), r = reports.get(d.id);
            return <li key={d.id} className="py-2.5 break-inside-avoid print:py-1.5"><div className="flex flex-wrap justify-between gap-x-5"><p className="flex-[1_1_18.75rem] font-medium">{t(d.text)}</p><p className={`font-semibold ${d.status === "open" && n < 0 ? "text-red" : ""}`}>{d.status === "done" ? t("Completed {d}", { d: fmt(d.done_on, lang) }) : n < 0 ? late(-n, t) : t("Due {d}", { d: fmt(d.due_on, lang) })}</p></div><p className="text-sm text-mute">{t(d.responsible)}{d.page ? ` · ${t("Order, page {n}", { n: d.page })}` : ""}{d.done_note ? ` · ${t(d.done_note)}` : ""}</p>{r?.answered_on && <p className="mt-1">{t("Officer’s report")}: {t(r.answer ?? "")}{r.expected_on && ` ${t("Will be completed by {d}", { d: fmt(r.expected_on, lang, "long") })}${lang === "hi" ? "।" : "."}`}</p>}</li>;
          })}</ol> : <p className="text-mute">{t("The court has not given any direction in this case.")}</p>}
        </section>

        <div className="grid gap-6 sm:grid-cols-2 print:grid-cols-2 print:gap-5">
          <section><h2 className="mb-1.5">{t("What has happened so far")}</h2><ol className="flex flex-col gap-1.5 print:gap-0.5">{history.map((e) => <li key={e.id} className="grid grid-cols-[5.75rem_minmax(0,1fr)] gap-x-3"><span className="text-sm leading-6 text-mute">{fmt(e.date, lang)}</span><span>{t(e.title)}</span></li>)}</ol></section>
          <section><h2 className="mb-1.5">{t("Papers to carry")}</h2>
            {papers.length ? <ul className="flex flex-col gap-1.5">{papers.map((d) => <li key={d.id} className="flex items-start gap-2.5"><span aria-hidden="true" className="mt-1 size-4 shrink-0 rounded-[0.1875rem] border border-[#8a9097]" /><span>{t(d.title)}, {fmt(d.doc_date, lang)}{d.id === order?.id && <span className="text-mute"> · {t("Latest order")}</span>}{d.case_id !== c.id && <span className="text-mute"> · {linked?.case_no}</span>}</span></li>)}</ul> : <p className="text-mute">{t("No paper has been added yet.")}</p>}
          </section>
        </div>
        <section className="break-inside-avoid"><h2>{t("Notes at the hearing")}</h2><div aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className="h-8 border-b border-line2" />)}</div></section>
        <footer className="text-sm text-mute">{t("Prepared from the case register on {d}", { d: fmt(T, lang, "long") })}</footer>
      </article>
    </>
  );
}
