import type { Metadata } from "next";
import Link from "next/link";
import { Bars, Donut, MonthColumns } from "@/components/charts";
import { Modal } from "@/components/client";
import { ReportAnswer, ReportStep } from "@/components/report";
import { Chip, Empty, Icon, READY, Ready, Section } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { addDays, daysBetween, fmt, weekday, type Lang } from "@/lib/dates";
import { headline } from "@/lib/headline";
import type { T } from "@/lib/i18n";
import { getT } from "@/lib/lang";
import { insights, overview, reportsByDirection } from "@/lib/queries";
import type { CaseRow } from "@/lib/types";
import { late } from "@/lib/words";

export const metadata: Metadata = { title: "Overview" };

export default async function Overview() {
  const u = await requireUser();
  const { lang, t } = await getT();
  const o = await overview(u);
  const h = headline(o, lang, t);
  const reports = await reportsByDirection(u);
  const x = await insights(u);
  const onTime = x.months.reduce((n, m) => n + m.on_time, 0), done = onTime + x.months.reduce((n, m) => n + m.late, 0);
  const asks = o.overdueList.map((d) => reports.get(d.id));
  const said = { a: asks.filter((r) => r?.answered_on).length, b: asks.filter((r) => r && !r.answered_on).length, c: asks.filter((r) => !r).length };
  const late7 = new Set(o.overdueList.map((d) => d.id));
  const asked = u.role === "officer" ? [...reports.values()].filter((r) => !r.answered_on && !late7.has(r.direction_id)) : [];
  const week = o.horizon.filter((c) => c.next_hearing! <= o.soon);
  const most = Math.max(1, ...o.depts.map((d) => d.pending));
  const tiles = [
    ["register", "Pending cases", o.pending, t("{n} added in 30 days", { n: o.added }), "/cases", false],
    ["calendar", "Hearings in 7 days", o.week, o.week_reply ? t(o.week_reply === 1 ? "1 reply not yet filed" : "{n} replies not yet filed", { n: o.week_reply }) : t("All replies filed"), "/cases?tab=week", false],
    ["clock", "Action needed", o.action, t("Replies and compliance"), "/cases?tab=action", false],
    ["check", "Compliance due", o.open, o.overdue ? t("{n} already overdue", { n: o.overdue }) : t("None overdue"), "/compliance", o.overdue > 0],
  ] as const;
  return (
    <>
      <section className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex-[1_1_26.25rem]"><p className="text-mute">{fmt(o.today, lang, "full")}</p><h1 className="mt-1 text-[2rem]! max-sm:text-[1.625rem]!">{h.title}</h1><p className="mt-2 text-[1.0625rem] text-mute">{h.sub}</p></div>
          <Link href="/brief" className="btn"><Icon name="phone" />{t("Morning brief")}</Link>
        </div>
        {o.overdueList.length > 0 && (
          <div className="card flex flex-wrap items-center gap-x-6 gap-y-4 p-4 sm:px-6">
            <span className="grid size-11 shrink-0 place-items-center rounded-[0.625rem] bg-red-bg text-red max-sm:hidden"><Icon name="warn" size={22} /></span>
            <div className="min-w-0 flex-[1_1_18.75rem]"><p className="text-base font-semibold">{t("Oldest: {x}", { x: late(daysBetween(o.overdueList[0].due_on, o.today), t) })} · {o.overdueList[0].case_no}</p><p className="text-mute">{t("Reports: {a} received, {b} awaited, {c} not asked", said)}</p></div>
            <Modal drawer main label={t(o.overdueList.length === 1 ? "Review the late order" : "Review {n} late orders", { n: o.overdueList.length })} title={t("Orders past their date")}>
              <ul className="-mt-2 divide-y divide-line">
                {o.overdueList.map((d) => (
                  <li key={d.id} className="flex flex-col items-start gap-2 py-5 first:pt-0">
                    <Chip tone="red">{late(daysBetween(d.due_on, o.today), t)}</Chip>
                    <p className="text-base font-semibold">{t(d.text)}</p>
                    <p className="text-sm text-mute"><Link href={`/cases/${d.case_id}`} className="link">{d.case_no}</Link> · {lang === "hi" ? d.dept_name_hi : d.dept_name} · {t(d.responsible)}<span className="block">{d.next_hearing ? t("Next hearing {d}", { d: fmt(d.next_hearing, lang, "day") }) : t("Was due {d}", { d: fmt(d.due_on, lang, "long") })}</span></p>
                    <ReportAnswer r={reports.get(d.id)} t={t} lang={lang} />
                    <ReportStep drawer u={u} r={reports.get(d.id)} direction={d} t={t} lang={lang} />
                  </li>
                ))}
              </ul>
            </Modal>
          </div>
        )}
      </section>

      {asked.length > 0 && (
        <Section title={t("The SDM has asked for a report")}>
          <ul className="divide-y divide-line">{asked.map((r) => <li key={r.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-3 first:pt-1 last:pb-0"><Link href={`/cases/${r.case_id}`} className="link w-36">{r.case_no}</Link><span className="flex-[1_1_18.75rem]"><span className="block font-medium">{t(r.text)}</span><span className="text-sm text-mute">{t("Report due {d}", { d: fmt(r.due_on, lang, "long") })}</span></span><ReportStep u={u} r={r} direction={{ id: r.direction_id, text: r.text, responsible: r.responsible, case_no: r.case_no, department_id: r.department_id }} t={t} lang={lang} /></li>)}</ul>
        </Section>
      )}

      <section aria-label={t("Key counts")} className="grid grid-cols-2 gap-4 lg:grid-cols-4 max-sm:gap-3">
        {tiles.map(([icon, label, n, note, href, bad]) => (
          <Link key={label} href={href} className="card lift flex flex-col gap-1 p-5 max-sm:p-4">
            <span className="flex items-start justify-between gap-2"><span className="font-semibold">{t(label)}</span><span className={`grid size-9 shrink-0 place-items-center rounded-lg max-sm:hidden ${bad ? "bg-red-bg text-red" : "bg-accent-bg text-accent"}`}><Icon name={icon} size={18} /></span></span><span className="overflow-hidden text-[2.625rem] leading-tight font-semibold tracking-tight"><span className="count block">{n}</span></span><span className={`text-sm ${bad ? "font-semibold text-red" : "text-mute"}`}>{note}</span>
          </Link>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t("How ready the pending cases are")} sub={t("Click a line to see its cases")}>
          <Donut t={t} total={o.pending} label={t("Pending cases")} parts={[
            { label: t("Compliance overdue"), n: x.states.overdue, color: "var(--color-red)", dot: "bg-red", href: "/cases?state=overdue" },
            { label: t("Reply or compliance pending"), n: x.states.waiting, color: "var(--color-amber-mark)", dot: "bg-amber-mark", href: "/cases?state=waiting" },
            { label: t("Ready"), n: x.states.ready, color: "var(--color-good)", dot: "bg-good", href: "/cases?state=ready" },
          ]} />
        </Section>
        <Section title={t("Court orders completed")} sub={t("Last 12 months")} aside={<Link href="/compliance" className="link">{t("Compliance")}</Link>}>
          {done ? <p className="text-mute"><b className="text-[1.75rem] leading-tight font-semibold text-ink">{Math.round((onTime / done) * 100)}%</b> {t("on time: {a} of {b} orders", { a: onTime, b: done })}</p> : <p className="text-mute">{t("No order has been completed yet.")}</p>}
          <MonthColumns months={x.months} lang={lang} t={t} />
        </Section>
      </div>

      <Section title={t("The next 14 days")} sub={t("One block is one hearing")} aside={<Link href="/calendar" className="link">{t("Open calendar")}</Link>}>
        <Horizon cases={o.horizon} from={o.today} lang={lang} t={t} />
      </Section>

      <div className="flex flex-wrap gap-6">
        <div className="min-w-0 flex-[7_1_35rem] *:h-full">
          <Section title={t("Hearings this week")} aside={<Link href="/cases?tab=week" className="link">{t("See all")}</Link>}>
            {week.length ? (
              <div className="-mx-3 overflow-x-auto"><table className="table min-w-[33.75rem]"><thead><tr><th>{t("Date")}</th><th>{t("Case")}</th><th>{t("Department")}</th><th>{t("Readiness")}</th><th className="relative"><span className="sr-only">{t("Hearing brief")}</span></th></tr></thead><tbody>
                {week.map((c) => <tr key={c.id} className="row-link"><td className="whitespace-nowrap">{fmt(c.next_hearing, lang, "short")}</td><td><Link href={`/cases/${c.id}`} className="cover font-semibold">{c.case_no}</Link><span className="block text-tiny text-mute">{t(c.court)}</span></td><td>{lang === "hi" ? c.dept_name_hi : c.dept_name}</td><td><Ready value={c.readiness} t={t} /></td><td className="num"><Link href={`/cases/${c.id}/brief`} className="link relative z-10 inline-flex min-h-9 items-center" aria-label={`${t("Hearing brief")}, ${c.case_no}`}>{t("Brief")}</Link></td></tr>)}
              </tbody></table></div>
            ) : <Empty>{t("No hearing is listed in the next 7 days.")}</Empty>}
          </Section>
        </div>
        <div className="min-w-0 flex-[5_1_25rem] *:h-full">
          <Section title={t("Departments")} aside={<Link href="/reports" className="link">{t("Weekly report")}</Link>}>
            <div className="-mx-3 overflow-x-auto"><table className="table"><thead><tr><th>{t("Department")}</th><th>{t("Pending")}</th><th className="num">{t("Action")}</th><th className="num">{t("Overdue")}</th></tr></thead><tbody>
              {o.depts.map((d) => <tr key={d.id} className="row-link"><td><Link className="cover font-medium" href={`/cases?dept=${d.id}`}>{lang === "hi" ? d.name_hi : d.name}</Link></td><td><span className="flex items-center gap-2.5"><span className="w-5 text-right tabular-nums">{d.pending}</span><span className="w-20"><span className="grow-x block h-2.5 rounded-r bg-bar" style={{ width: `${(d.pending / most) * 100}%` }} /></span></span></td><td className="num">{d.action || "–"}</td><td className={`num ${d.overdue ? "font-bold text-red" : "text-mute"}`}>{d.overdue || "–"}</td></tr>)}
            </tbody></table></div>
          </Section>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t("Pending cases by court")}><Bars rows={x.courts.map((c) => ({ label: t(c.court), n: c.n, href: `/cases?court=${encodeURIComponent(c.court)}` }))} /></Section>
        <Section title={t("How long cases have been pending")} aside={<Link href="/cases?sort=oldest" className="link">{t("Oldest first")}</Link>}><Bars rows={[["Under 6 months", x.ages.a], ["6 to 12 months", x.ages.b], ["1 to 2 years", x.ages.c], ["Over 2 years", x.ages.d]].map(([l, n]) => ({ label: t(l as string), n: n as number }))} /></Section>
      </div>
    </>
  );
}

function Horizon({ cases, from, lang, t }: { cases: CaseRow[]; from: string; lang: Lang; t: T }) {
  const days = Array.from({ length: 14 }, (_, i) => addDays(from, i));
  const color = (c: CaseRow) => ({ red: "bg-red", amber: "bg-amber-mark", plain: "bg-good" })[READY[c.readiness].tone];
  return (
    <>
      <div className="overflow-x-auto lg:overflow-visible"><ol className="grid min-w-[38.75rem] grid-cols-14 gap-2">
        {days.map((d, i) => {
          const today = cases.filter((c) => c.next_hearing === d);
          return (
            <li key={d} className="flex min-w-0 flex-col justify-end gap-2" aria-label={`${fmt(d, lang, "day")}: ${today.length}`}>
              <div className="flex min-h-[4.375rem] flex-col justify-end gap-0.5">
                {today.map((c) => (
                  <Link key={c.id} href={`/cases/${c.id}`} className={`grow-y group relative block h-[1.125rem] rounded ${color(c)} hover:opacity-85`}>
                    <span className="sr-only">{c.case_no}, {t(READY[c.readiness].label)}</span>
                    <span aria-hidden="true" className={`pointer-events-none absolute bottom-full z-20 mb-1.5 hidden w-52 rounded-lg border border-line2 bg-white px-3 py-2 text-left text-sm shadow-md shadow-black/5 group-hover:block group-focus-visible:block ${i > 9 ? "right-0" : "left-0"}`}><b className="block font-semibold">{c.case_no}</b><span className="block text-mute">{t(c.court)}</span><span className="block text-mute">{t(READY[c.readiness].label)}</span></span>
                  </Link>
                ))}
              </div>
              <div className={`flex flex-col pt-2 leading-tight ${i ? "border-t border-line2" : "border-t-[3px] border-accent"} ${weekday(d) === 0 ? "text-[#6a717a]" : ""}`}><span className="text-tiny">{fmt(d, lang, "weekday")}</span><span className="text-[1.0625rem] font-semibold">{Number(d.slice(8))}</span></div>
            </li>
          );
        })}
      </ol></div>
      <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-mute">{[["bg-red", "Compliance overdue"], ["bg-amber-mark", "Reply or compliance pending"], ["bg-good", "Ready"]].map(([c, l]) => <li key={l} className="flex items-center gap-2"><span className={`size-3 rounded-[0.1875rem] ${c}`} />{t(l)}</li>)}</ul>
    </>
  );
}
