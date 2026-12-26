import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ActionForm } from "@/components/client";
import { PageHead } from "@/components/ui";
import { addDirections } from "@/lib/actions";
import { aiEnabled, aiFeatures, readOrderWithClaude } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { fmt } from "@/lib/dates";
import { findDirections, type Found } from "@/lib/extract";
import { getT } from "@/lib/lang";
import { getDocument } from "@/lib/queries";

export const metadata: Metadata = { title: "Check the order" };

export default async function Review({ params }: { params: Promise<{ id: string; doc: string }> }) {
  if (!aiFeatures()) notFound();
  const u = await requireUser();
  const p = await params;
  const id = Number(p.id);
  if (u.role !== "admin") redirect(`/cases/${id}`);
  const d = await getDocument(u, Number(p.doc));
  if (!d || d.case.id !== id) notFound();
  const { lang, t } = await getT();
  let found: Found[] = findDirections(d.pages, d.doc.doc_date);
  if (aiEnabled() && d.pages.length) {
    try { found = await readOrderWithClaude(d.pages, d.doc.doc_date); } catch (e) { console.error("AI order reading failed, using rules:", e instanceof Error ? e.message : e); }
  }
  return (
    <>
      <PageHead title={t("Check the directions in this order")} sub={`${d.case.case_no} · ${t(d.doc.title)}, ${fmt(d.doc.doc_date, lang, "long")}`}><Link className="btn" href={`/papers/${d.doc.id}`}>{t("Open the order")}</Link><Link className="btn" href={`/cases/${id}`}>{t("Skip")}</Link></PageHead>
      {found.length ? (
        <ActionForm action={addDirections.bind(null, id, d.doc.id)} submit={t("Add to compliance")} className="flex max-w-3xl flex-col gap-5">
          <p className="text-base text-mute">{t("Compare each one with the order before adding it. Time limits are counted from the date of the order. Change the date if the court counts from receipt of the certified copy.")}</p>
          <input type="hidden" name="count" value={found.length} />
          {found.map((x, i) => (
            <fieldset key={i} className="card flex flex-col gap-4 p-5">
              <legend className="sr-only">{t("Direction {n}", { n: i + 1 })}</legend>
              <div className="flex flex-wrap items-center justify-between gap-3"><label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" name={`use_${i}`} defaultChecked className="size-5 accent-accent" />{t("Direction {n}", { n: i + 1 })}</label><Link className="link text-sm" href={`/papers/${d.doc.id}?page=${x.page}`} target="_blank">{t("Page {n}", { n: x.page })}: “{x.basis}”</Link></div>
              <input type="hidden" name={`page_${i}`} value={x.page} />
              <label className="field">{t("What the court directed")}<textarea className="input" name={`text_${i}`} rows={3} defaultValue={x.text} /></label>
              <div className="grid gap-4 sm:grid-cols-2"><label className="field">{t("Responsible")}<input className="input" name={`responsible_${i}`} defaultValue={x.responsible || d.case.officer} /></label><label className="field">{t("Due on")}<input className="input" type="date" name={`due_on_${i}`} defaultValue={x.due_on} /></label></div>
            </fieldset>
          ))}
        </ActionForm>
      ) : (
        <section className="card flex max-w-3xl flex-col gap-3 p-6"><p className="text-base">{d.pages.length ? t("No direction with a time limit was found in this order.") : t("This file has no readable text. It may be a scan or a photo.")}</p><p className="text-mute">{t("Read the order, then add any direction from the case page.")}</p><Link className="btn btn-main self-start" href={`/cases/${id}`}>{t("Go to the case")}</Link></section>
      )}
    </>
  );
}
