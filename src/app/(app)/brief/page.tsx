import type { Metadata } from "next";
import Link from "next/link";
import { CopyButton } from "@/components/client";
import { Empty, Icon, Ready } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { fmt } from "@/lib/dates";
import { digest } from "@/lib/digest";
import { getT } from "@/lib/lang";
import type { Readiness } from "@/lib/types";

export const metadata: Metadata = { title: "Morning brief" };
export default async function Brief() {
  const u = await requireUser();
  const { lang, t } = await getT();
  const { o, h, text } = await digest(u, lang);
  const order: Record<Readiness, number> = { overdue: 0, reply: 1, due: 2, ready: 3, closed: 4 };
  const first = o.horizon.filter((c) => c.next_hearing! <= o.soon).sort((a, b) => order[a.readiness] - order[b.readiness] || a.next_hearing!.localeCompare(b.next_hearing!));
  const unlisted = o.overdueList.filter((d) => !first.some((c) => c.id === d.case_id));
  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-6">
      <header><p className="text-mute">{fmt(o.today, lang, "day")}</p><h1 className="mt-1 text-[26px]!">{h.title}</h1><p className="mt-2 text-base text-mute">{h.sub}</p></header>
      <section>
        <h2 className="mb-3">{t("Look at these first")}</h2>
        <ul className="card divide-y divide-line">
          {unlisted.map((d) => <li key={`d${d.id}`}><Link href={`/cases/${d.case_id}`} className="grid grid-cols-[44px_minmax(0,1fr)] gap-3.5 px-4 py-3.5"><Icon name="warn" className="mt-1 text-red" /><span className="flex flex-col items-start gap-1"><b className="text-base font-semibold">{d.case_no}</b><span className="text-sm text-mute">{d.text}</span><Ready value="overdue" t={t} /></span></Link></li>)}
          {first.map((c) => <li key={c.id}><Link href={`/cases/${c.id}`} className="grid grid-cols-[44px_minmax(0,1fr)] gap-3.5 px-4 py-3.5"><span className="text-[13px] leading-tight text-mute"><b className="block text-[22px] font-semibold text-ink">{Number(c.next_hearing!.slice(8))}</b>{fmt(c.next_hearing, lang, "mon")}</span><span className="flex flex-col items-start gap-1"><b className="text-base font-semibold">{c.case_no}</b><span className="text-sm text-mute">{lang === "hi" ? c.dept_name_hi : c.dept_name} · {t(c.court)}</span><Ready value={c.readiness} t={t} /></span></Link></li>)}
          {!first.length && !unlisted.length && <li className="px-4"><Empty>{t("Nothing needs attention today.")}</Empty></li>}
        </ul>
      </section>
      <div className="flex flex-wrap gap-2.5"><Link href="/compliance" className="btn btn-main flex-1"><Icon name="check" />{t("Compliance")}</Link><CopyButton text={text} /></div>
    </div>
  );
}
