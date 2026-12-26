import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Icon, PageHead, READY, Ready } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { addDays, addMonths, fmt, today, weekday } from "@/lib/dates";
import { getT } from "@/lib/lang";
import { hearingsBetween, heldBetween } from "@/lib/queries";

export const metadata: Metadata = { title: "Hearing calendar" };
export default async function Calendar({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const u = await requireUser();
  const { lang, t } = await getT();
  const T = today();
  const m = (await searchParams).month;
  const first = `${m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : T.slice(0, 7)}-01`;
  const last = addDays(addMonths(first, 1), -1);
  const start = addDays(first, -((weekday(first) + 6) % 7));
  const cells = Array.from({ length: Math.ceil(((weekday(first) + 6) % 7 + Number(last.slice(8))) / 7) * 7 }, (_, i) => addDays(start, i));
  const shown = await hearingsBetween(u, cells[0], cells[cells.length - 1]), held = await heldBetween(u, cells[0], cells[cells.length - 1]);
  const cases = shown.filter((c) => c.next_hearing! >= first && c.next_hearing! <= last), past = held.filter((h) => h.date >= first && h.date <= last);
  const go = (n: number) => `/calendar?month=${addMonths(first, n).slice(0, 7)}`;
  return (
    <>
      <PageHead title={fmt(first, lang, "month")} sub={`${t(cases.length === 1 ? "1 hearing listed" : "{n} hearings listed", { n: cases.length })}${past.length ? `, ${t("{n} already held", { n: past.length })}` : ""}`}>
        <Link className="btn px-3" href={go(-1)} aria-label={t("Previous month")}><Icon name="back" /></Link><Link className="btn" href="/calendar">{t("This month")}</Link><Link className="btn px-3" href={go(1)} aria-label={t("Next month")}><Icon name="arrow" /></Link>
      </PageHead>
      <section className="card hidden overflow-hidden md:block">
        <div className="grid grid-cols-7 border-b border-line2">{cells.slice(0, 7).map((d) => <span key={d} className="px-3 py-2 text-[13px] font-semibold text-mute">{fmt(d, lang, "weekday")}</span>)}</div>
        <ol className="grid grid-cols-7">
          {cells.map((d, i) => {
            const on = shown.filter((c) => c.next_hearing === d), out = d < first || d > last;
            return (
              <li key={d} className={`flex min-h-28 min-w-0 flex-col gap-1 border-line p-2 ${i % 7 ? "border-l" : ""} ${i > 6 ? "border-t" : ""} ${out || weekday(d) === 0 ? "bg-ground" : ""}`}>
                <span className={`grid size-7 place-items-center rounded-full text-sm font-semibold ${d === T ? "bg-accent text-white" : out ? "text-[#6a717a] font-normal" : ""}`}>{Number(d.slice(8))}</span>
                {on.map((c) => <Link key={c.id} href={`/cases/${c.id}`} title={`${c.petitioner} v. ${c.respondent}, ${t(READY[c.readiness].label)}`} className="flex items-center gap-1.5 rounded px-1 py-0.5 text-[13px] font-medium hover:bg-accent-bg"><span className={`size-2 shrink-0 rounded-full ${{ red: "bg-red", amber: "bg-amber-mark", plain: "bg-grey-mark" }[READY[c.readiness].tone]}`} /><span className="truncate">{c.case_no}</span></Link>)}
                {held.filter((h) => h.date === d).map((h) => <Link key={`h${h.id}`} href={`/cases/${h.id}`} title={`${h.petitioner} v. ${h.respondent}, ${t("Held")}`} className="flex items-center gap-1.5 rounded px-1 py-0.5 text-[13px] text-mute hover:bg-accent-bg"><span className="size-2 shrink-0 rounded-full border border-[#8a9097]" /><span className="truncate">{h.case_no}</span></Link>)}
              </li>
            );
          })}
        </ol>
      </section>
      <ul className="hidden flex-wrap gap-x-6 text-sm text-mute md:flex">{[["bg-red", "Compliance overdue"], ["bg-amber-mark", "Reply or compliance pending"], ["bg-grey-mark", "Ready"], ["border border-[#8a9097]", "Held"]].map(([c, l]) => <li key={l} className="flex items-center gap-2"><span className={`size-2.5 rounded-full ${c}`} />{t(l)}</li>)}</ul>
      <ul className="card divide-y divide-line md:hidden">
        {cases.map((c) => <li key={c.id}><Link href={`/cases/${c.id}`} className="flex gap-4 px-4 py-3.5"><span className="w-10 text-[13px] leading-tight text-mute"><b className="block text-[22px] font-semibold text-ink">{Number(c.next_hearing!.slice(8))}</b>{fmt(c.next_hearing, lang, "weekday")}</span><span className="flex flex-col items-start gap-1"><b className="font-semibold">{c.case_no}</b><span className="text-sm text-mute">{t(c.court)}</span><Ready value={c.readiness} t={t} /></span></Link></li>)}
        {!cases.length && <li className="px-4"><Empty>{t("No hearing is listed in this month.")}</Empty></li>}
      </ul>
    </>
  );
}
