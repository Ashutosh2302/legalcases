import type { Metadata } from "next";
import Link from "next/link";
import { Send } from "@/components/send";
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
    <div className="mx-auto grid w-full max-w-[30rem] items-start gap-x-8 gap-y-6 lg:max-w-none lg:grid-cols-[minmax(0,1fr)_25rem]">
      <header className="lg:col-span-2"><p className="text-mute">{fmt(o.today, lang, "day")}</p><h1 className="mt-1 text-[1.625rem]!">{h.title}</h1><p className="mt-2 text-base text-mute">{h.sub}</p></header>
      <section>
        <h2 className="mb-3">{t("Look at these first")}</h2>
        <ul className="card divide-y divide-line">
          {unlisted.map((d) => <li key={`d${d.id}`}><Link href={`/cases/${d.case_id}`} className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-3.5 px-4 py-3.5"><Icon name="warn" className="mt-1 text-red" /><span className="flex flex-col items-start gap-1"><b className="text-base font-semibold">{d.case_no}</b><span className="text-sm text-mute">{t(d.text)}</span><Ready value="overdue" t={t} /></span></Link></li>)}
          {first.map((c) => <li key={c.id}><Link href={`/cases/${c.id}`} className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-3.5 px-4 py-3.5"><span className="text-tiny leading-tight text-mute"><b className="block text-[1.375rem] font-semibold text-ink">{Number(c.next_hearing!.slice(8))}</b>{fmt(c.next_hearing, lang, "mon")}</span><span className="flex flex-col items-start gap-1"><b className="text-base font-semibold">{c.case_no}</b><span className="text-sm text-mute">{lang === "hi" ? c.dept_name_hi : c.dept_name} · {t(c.court)}</span><Ready value={c.readiness} t={t} /></span></Link></li>)}
          {!first.length && !unlisted.length && <li className="px-4"><Empty>{t("Nothing needs attention today.")}</Empty></li>}
        </ul>
      </section>
      <section className="card flex flex-col gap-4 p-5 lg:sticky lg:top-6 lg:mt-10">
        <h2>{t("Morning message")}</h2>
        <p className="rounded-[0.625rem] bg-accent-bg px-4 py-3.5 whitespace-pre-line max-lg:hidden">{text}</p>
        <Send text={text} t={t} copy />
        <Link href="/compliance" className="btn btn-main"><Icon name="check" />{t("See all court orders")}</Link>
      </section>
    </div>
  );
}
