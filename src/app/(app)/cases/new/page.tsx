import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CaseForm } from "@/components/case-form";
import { PageHead } from "@/components/ui";
import { saveCase } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { today } from "@/lib/dates";
import { getT } from "@/lib/lang";
import { departments } from "@/lib/queries";

export const metadata: Metadata = { title: "Add case" };
export default async function NewCase() {
  if ((await requireUser()).role !== "admin") redirect("/cases");
  const { lang, t } = await getT();
  return <><PageHead title={t("Add case")} /><CaseForm action={saveCase.bind(null, null)} depts={await departments()} t={t} lang={lang} today={today()} /></>;
}
