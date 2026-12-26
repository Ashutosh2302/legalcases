import type { Metadata } from "next";
import Link from "next/link";
import { Download, PrintButton } from "@/components/client";
import { OfficerTable } from "@/components/officer-table";
import { Empty } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { addDays, daysBetween, fmt } from "@/lib/dates";
import { DEMO } from "@/lib/db";
import { getT } from "@/lib/lang";
import { activity, directionsList, hearingsBetween, officerRecord, overview, reportsByDirection } from "@/lib/queries";
import { READY } from "@/components/ui";

export const metadata: Metadata = { title: "Reports" };
export default async function Reports({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const u = await requireUser();
  const { lang, t } = await getT();
  const month = (await searchParams).period === "month";
  const span = month ? 30 : 7;
  const o = await overview(u), from = addDays(o.today, -span), to = addDays(o.today, span);
  const act = await activity(u, from), ahead = await hearingsBetween(u, o.today, to), done = await directionsList(u, "done", from);
  const officers = await officerRecord(u, addDays(o.today, -90)), reports = await reportsByDirection(u);
  const sum = (k: "pending" | "week" | "action" | "overdue") => o.depts.reduce((n, d) => n + d[k], 0);
  const cell = "border-b border-line py-2 pr-4 align-top last:pr-0", head = "border-b border-ink py-2 pr-4 text-left text-sm font-semibold last:pr-0";
  return (
    <>
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={t("Report period")} className="flex gap-2"><Link href="/reports" aria-current={month ? undefined : "page"} className={`btn ${month ? "" : "btn-main"}`}>{t("Weekly")}</Link><Link href="/reports?period=month" aria-current={month ? "page" : undefined} className={`btn ${month ? "btn-main" : ""}`}>{t("Monthly")}</Link></nav>
        <div className="flex flex-wrap gap-2.5"><Download href="/api/export?tab=pending">{t("Export to Excel")}</Download><PrintButton /></div>
      </div>
      <article className="card mx-auto flex w-full max-w-[53.75rem] flex-col gap-8 p-6 sm:p-12 print:max-w-none print:gap-5 print:text-[10pt]">
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-4"><div><p className="font-semibold text-accent">{t(month ? "Monthly review" : "Weekly review")} · {fmt(o.today, lang, "long")}</p><h1 className="mt-1 text-[1.625rem]!">{t("Court cases, Dabra Tehsil")}</h1></div>{DEMO && <span className="text-mute">{t("Sample data")}</span>}</header>
        <dl className="grid grid-cols-2 gap-5 sm:grid-cols-4">{([["Pending cases", o.pending], ["Hearings in 7 days", o.week], ["Action needed", o.action], ["Orders overdue", o.overdue]] as const).map(([k, v]) => <div key={k} className="flex flex-col-reverse"><dt>{t(k)}</dt><dd className="text-[2rem] leading-tight font-semibold">{v}</dd></div>)}</dl>

        <section><h2 className="mb-2">{t("Orders past the compliance date")}</h2>
          {o.overdueList.length ? <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className={head}>{t("Case")}</th><th className={head}>{t("What the court directed")}</th><th className={head}>{t("Responsible")}</th><th className={`${head} text-right`}>{t("Days overdue")}</th></tr></thead><tbody>{o.overdueList.map((d) => <tr key={d.id}><td className={`${cell} whitespace-nowrap font-semibold`}><Link href={`/cases/${d.case_id}`}>{d.case_no}</Link></td><td className={cell}>{t(d.text)}{reports.get(d.id)?.answered_on && <span className="mt-1 block text-sm text-mute">{t("Officer’s report")}: {t(reports.get(d.id)!.answer ?? "")}{reports.get(d.id)!.expected_on && ` ${t("Will be completed by {d}", { d: fmt(reports.get(d.id)!.expected_on, lang, "long") })}${lang === "hi" ? "।" : "."}`}</span>}</td><td className={cell}>{t(d.responsible)}</td><td className={`${cell} text-right tabular-nums`}>{daysBetween(d.due_on, o.today)}</td></tr>)}</tbody></table></div> : <Empty>{t("No court order is past its date.")}</Empty>}
        </section>

        <section><h2 className="mb-2">{t("Position by department")}</h2>
          <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className={head}>{t("Department")}</th>{["Pending", "7 days", "Action", "Overdue"].map((x) => <th key={x} className={`${head} text-right`}>{t(x)}</th>)}</tr></thead><tbody>
            {o.depts.map((d) => <tr key={d.id}><td className={cell}>{lang === "hi" ? d.name_hi : d.name}</td>{[d.pending, d.week, d.action, d.overdue].map((n, i) => <td key={i} className={`${cell} text-right tabular-nums`}>{n || "–"}</td>)}</tr>)}
            {o.depts.length > 1 && <tr className="font-semibold"><td className="py-2">{t("Total")}</td>{[sum("pending"), sum("week"), sum("action"), sum("overdue")].map((n, i) => <td key={i} className="py-2 pr-4 text-right tabular-nums last:pr-0">{n}</td>)}</tr>}
          </tbody></table></div>
        </section>

        {officers.length > 0 && <section><h2 className="mb-2">{t("Record of each officer")}</h2><OfficerTable rows={officers} today={o.today} t={t} /><p className="mt-2 text-sm text-mute">{t("Completed directions are counted over the last 90 days")}</p></section>}

        <section><h2 className="mb-2">{t("Hearings in the next {n} days", { n: span })}</h2>
          {ahead.length ? <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className={head}>{t("Date")}</th><th className={head}>{t("Case")}</th><th className={head}>{t("Court")}</th><th className={head}>{t("Department")}</th><th className={head}>{t("Readiness")}</th></tr></thead><tbody>{ahead.map((c) => <tr key={c.id}><td className={`${cell} whitespace-nowrap`}>{fmt(c.next_hearing, lang, "short")}</td><td className={`${cell} whitespace-nowrap font-semibold`}><Link href={`/cases/${c.id}`}>{c.case_no}</Link></td><td className={cell}>{t(c.court)}</td><td className={cell}>{lang === "hi" ? c.dept_name_hi : c.dept_name}</td><td className={cell}>{t(READY[c.readiness].label)}</td></tr>)}</tbody></table></div> : <Empty>{t("No hearing is listed in this period.")}</Empty>}
        </section>

        <section><h2 className="mb-2">{t("In the last {n} days", { n: span })}</h2>
          <ul className="flex flex-col gap-2">
            <li><b className="font-semibold">{t("New cases")}: {act.filed.length}</b>{act.filed.length > 0 && <span className="text-mute"> ({act.filed.map((c) => c.case_no).join(", ")})</span>}</li>
            <li><b className="font-semibold">{t("Cases decided")}: {act.disposed.length}</b>{act.disposed.length > 0 && <span className="text-mute"> ({act.disposed.map((c) => c.case_no).join(", ")})</span>}</li>
            <li><b className="font-semibold">{t("Directions completed")}: {done.length}</b>{done.length > 0 && <span className="text-mute"> ({done.map((c) => c.case_no).join(", ")})</span>}</li>
          </ul>
        </section>
        <footer className="border-t border-line pt-4 text-sm text-mute">{t("Prepared for the SDM, Dabra")}</footer>
      </article>
    </>
  );
}
