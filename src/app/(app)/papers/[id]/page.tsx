import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon, PageHead, Ready, Section } from "@/components/ui";
import { ScrollTo } from "@/components/client";
import { requireUser } from "@/lib/auth";
import { fmt } from "@/lib/dates";
import { DEMO } from "@/lib/db";
import { getLang, getT } from "@/lib/lang";
import { getCaseFile, getDocument } from "@/lib/queries";

export const metadata: Metadata = { title: "Paper" };
export default async function Paper({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const u = await requireUser();
  const d = await getDocument(u, Number((await params).id));
  if (!d) notFound();
  const { t } = await getT();
  const lang = await getLang();
  const at = Number((await searchParams).page) || 0;
  const { doc, case: c, pages } = d;
  const isImage = !!doc.mime?.startsWith("image/"), others = ((await getCaseFile(u, c.id))?.documents ?? []).filter((x) => x.id !== doc.id);
  return (
    <>
      {at > 1 && <ScrollTo id={`page-${at}`} />}
      <div className="flex flex-col gap-2">
        <Link href={`/cases/${c.id}`} className="link inline-flex min-h-8 items-center gap-1.5 self-start"><Icon name="back" size={17} />{c.case_no}</Link>
        <PageHead title={t(doc.title)} sub={`${fmt(doc.doc_date, lang, "long")} · ${c.petitioner} v. ${c.respondent}`}>
          {doc.stored_name && <a className="btn" href={`/api/files/${doc.id}`} target="_blank"><Icon name="download" />{t("Open original file")}</a>}
        </PageHead>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21.25rem] xl:grid-cols-[minmax(0,1fr)_23.75rem]">
        <div className="flex min-w-0 flex-col gap-5">
          {isImage && <img src={`/api/files/${doc.id}`} alt={t(doc.title)} className="card w-full" />}
          {/* A reference opens on its page; the pages stay in order. */}
          {pages.map((p) => (
            <article key={p.page} id={`page-${p.page}`} className={`card scroll-mt-6 p-6 sm:p-10 ${p.page === at ? "border-accent!" : ""}`}>
              <p className="mb-5 flex justify-between text-sm text-mute"><span>{t("Page {n}", { n: p.page })}</span>{DEMO && !doc.stored_name && <span>{t("Fictional sample, not a court record")}</span>}</p>
              <p className="max-w-[72ch] text-base leading-relaxed whitespace-pre-line">{p.text}</p>
            </article>
          ))}
          {!pages.length && !isImage && <p className="card p-6 text-mute">{t("This file has no readable text. It may be a scan or a photo.")}</p>}
        </div>
        <aside className="flex flex-col gap-6 max-lg:order-first lg:sticky lg:top-6">
          {pages.length > 1 && <Section title={t("Pages")}><nav aria-label={t("Pages")} className="flex flex-wrap gap-2">{pages.map((p) => <a key={p.page} href={`#page-${p.page}`} className={`btn min-w-11 px-3 ${p.page === at ? "btn-main" : ""}`}>{p.page}</a>)}</nav></Section>}
          <div className="max-lg:hidden"><Section title={t("Case details")}>
            <dl className="divide-y divide-line">{[["Case number", c.case_no], ["Court", t(c.court)], ["Department", lang === "hi" ? c.dept_name_hi : c.dept_name], ["Next hearing", c.next_hearing ? fmt(c.next_hearing, lang, "long") : ""], ["Status", <Ready key="s" value={c.readiness} t={t} />]].map(([k, x]) => <div key={k as string} className="flex justify-between gap-4 py-2.5"><dt className="shrink-0 text-mute">{t(k as string)}</dt><dd className="text-right font-medium">{x || "–"}</dd></div>)}</dl>
          </Section></div>
          {others.length > 0 && <div className="max-lg:hidden"><Section title={t("Other papers in this case")}><ul className="flex flex-col">{others.map((x) => <li key={x.id}><Link href={`/papers/${x.id}`} className="-mx-2 flex min-h-12 items-center gap-3 rounded-lg px-2 hover:bg-ground"><Icon name="doc" className="shrink-0 text-accent" /><span><span className="block font-medium">{t(x.title)}</span><span className="block text-sm text-mute">{fmt(x.doc_date, lang)}</span></span></Link></li>)}</ul></Section></div>}
        </aside>
      </div>
    </>
  );
}
