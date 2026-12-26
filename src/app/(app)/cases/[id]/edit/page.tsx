import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CaseForm } from "@/components/case-form";
import { PageHead } from "@/components/ui";
import { saveCase } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { today } from "@/lib/dates";
import { getT } from "@/lib/lang";
import { departments, getCase } from "@/lib/queries";

export const metadata: Metadata = { title: "Edit case" };
export default async function EditCase({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const id = Number((await params).id);
  if (u.role !== "admin") redirect(`/cases/${id}`);
  const c = await getCase(u, id);
  if (!c) notFound();
  const { lang, t } = await getT();
  return <><PageHead title={t("Edit case")} sub={c.case_no} /><CaseForm action={saveCase.bind(null, id)} c={c} depts={await departments()} t={t} lang={lang} today={today()} /></>;
}
