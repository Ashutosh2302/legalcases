import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon, PageHead } from "@/components/ui";
import { ScrollTo } from "@/components/client";
import { requireUser } from "@/lib/auth";
import { fmt } from "@/lib/dates";
import { DEMO } from "@/lib/db";
import { getLang, getT } from "@/lib/lang";
import { getDocument } from "@/lib/queries";

export const metadata: Metadata = { title: "Paper" };
export default async function Paper({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const u = await requireUser();
  const d = await getDocument(u, Number((await params).id));
  if (!d) notFound();
  const { t } = await getT();
  const lang = await getLang();
  const at = Number((await searchParams).page) || 0;
  const { doc, case: c, pages } = d;
  return (
    <>
      {at > 1 && <ScrollTo id={`page-${at}`} />}
      <div className="flex flex-col gap-2">
        <Link href={`/cases/${c.id}`} className="link inline-flex min-h-8 items-center gap-1.5 self-start"><Icon name="back" size={17} />{c.case_no}</Link>
        <PageHead title={t(doc.title)} sub={`${fmt(doc.doc_date, lang, "long")} · ${c.petitioner} v. ${c.respondent}`}>
          {doc.stored_name && <a className="btn" href={`/api/files/${doc.id}`} target="_blank"><Icon name="download" />{t("Open original file")}</a>}
        </PageHead>
      </div>
      {doc.mime?.startsWith("image/") && <img src={`/api/files/${doc.id}`} alt={t(doc.title)} className="card max-w-3xl" />}
      {pages.length > 1 && <nav aria-label={t("Pages")} className="flex flex-wrap gap-2">{pages.map((p) => <a key={p.page} href={`#page-${p.page}`} className={`btn min-w-11 px-3 ${p.page === at ? "btn-main" : ""}`}>{p.page}</a>)}</nav>}
      <div className="flex max-w-3xl flex-col gap-5">
        {/* A reference opens on its page; the pages stay in order. */}
        {pages.map((p) => (
          <article key={p.page} id={`page-${p.page}`} className={`card scroll-mt-6 p-6 sm:p-10 ${p.page === at ? "border-accent!" : ""}`}>
            <p className="mb-5 flex justify-between text-sm text-mute"><span>{t("Page {n}", { n: p.page })}</span>{DEMO && !doc.stored_name && <span>{t("Fictional sample, not a court record")}</span>}</p>
            <p className="text-base leading-relaxed whitespace-pre-line">{p.text}</p>
          </article>
        ))}
        {!pages.length && !doc.mime?.startsWith("image/") && <p className="text-mute">{t("This file has no readable text. It may be a scan or a photo.")}</p>}
      </div>
    </>
  );
}
