import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Download } from "@/components/client";
import { ImportForm } from "@/components/import-form";
import { Icon, PageHead, Section } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/lang";

export const metadata: Metadata = { title: "Import from Excel" };
export default async function Import() {
  if ((await requireUser()).role !== "admin") redirect("/cases");
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-7">
      <div><Link href="/cases" className="link inline-flex min-h-8 items-center gap-1.5"><Icon name="back" size={17} />{t("Case register")}</Link><PageHead title={t("Import from Excel")} sub={t("Bring in the register you already keep, up to 2,000 cases at a time.")} /></div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Section title={t("1. Fill the template")}>
        <p className="text-mute">{t("Copy your cases under its headings. Columns marked * are needed. A sheet downloaded with Export to Excel has the same headings.")}</p>
        <Download className="btn self-start" href="/api/import-template">{t("Download template")}</Download>
      </Section>
      <Section title={t("2. Check and import")}>
        <p className="text-mute">{t("The file is checked first. Nothing is saved until every row is correct and you confirm.")}</p>
        <ImportForm />
      </Section>
      </div>
    </div>
  );
}
