import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CaseForm } from "@/components/case-form";
import { Icon, PageHead } from "@/components/ui";
import { saveCase } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { today } from "@/lib/dates";
import { getT } from "@/lib/lang";
import { caseHints, departments, getCase } from "@/lib/queries";

export const metadata: Metadata = { title: "Edit case" };
export default async function EditCase({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const id = Number((await params).id);
  if (u.role !== "admin") redirect(`/cases/${id}`);
  const c = await getCase(u, id);
  if (!c) notFound();
  const { t } = await getT();
  return <><div><Link href={`/cases/${id}`} className="link inline-flex min-h-8 items-center gap-1.5"><Icon name="back" size={17} />{c.case_no}</Link><PageHead title={t("Edit case")} sub={`${c.petitioner} v. ${c.respondent}`} /></div><CaseForm action={saveCase.bind(null, id)} c={{ ...c }} depts={await departments()} hints={await caseHints(u)} today={today()} /></>;
}
