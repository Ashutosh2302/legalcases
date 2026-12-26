import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CaseForm } from "@/components/case-form";
import { Icon, PageHead } from "@/components/ui";
import { saveCase } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { today } from "@/lib/dates";
import { getT } from "@/lib/lang";
import { caseHints, departments } from "@/lib/queries";

export const metadata: Metadata = { title: "Add case" };
export default async function NewCase() {
  const u = await requireUser();
  if (u.role !== "admin") redirect("/cases");
  const { t } = await getT();
  return <><div><Link href="/cases" className="link inline-flex min-h-8 items-center gap-1.5"><Icon name="back" size={17} />{t("Case register")}</Link><PageHead title={t("Add case")} sub={t("Officer, advocate and case type are suggested as you fill in the form.")} /></div><CaseForm action={saveCase.bind(null, null)} depts={await departments()} hints={await caseHints(u)} today={today()} /></>;
}
