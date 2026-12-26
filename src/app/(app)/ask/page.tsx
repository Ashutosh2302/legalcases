import type { Metadata } from "next";
import { Ask } from "@/components/client";
import { Icon, PageHead, Soon, type IconName } from "@/components/ui";
import { aiEnabled, aiFeatures } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/lang";

export function generateMetadata(): Metadata { return { title: aiFeatures() ? "Ask the files" : "AI features" }; }
const PLANNED: [IconName, string, string][] = [
  ["ask", "Ask the case", "Ask a question in Hindi or English and get the answer with the page it came from."],
  ["check", "Smart order reading", "Finds each direction in a court order, the officer responsible and the due date, for you to check."],
  ["doc", "Reading scanned orders", "Turns scanned and photographed orders into text that can be read and searched."],
];
export default async function AskPage() {
  await requireUser();
  const { t } = await getT();
  if (!aiFeatures()) return (
    <div className="flex w-full flex-col gap-7">
      <PageHead title={t("AI features")} sub={t("Planned for the next phase. They are not in use yet.")} />
      <ul className="grid gap-6 md:grid-cols-3">
        {PLANNED.map(([icon, title, text]) => (
          <li key={title} className="card flex flex-col items-start gap-4 p-6"><span className="flex w-full items-start justify-between"><span className="grid size-12 place-items-center rounded-xl bg-accent-bg text-accent"><Icon name={icon} size={24} /></span><Soon>{t("Coming soon")}</Soon></span><span><h2>{t(title)}</h2><p className="mt-1.5 text-mute">{t(text)}</p></span></li>
        ))}
      </ul>
    </div>
  );
  return (
    <div className="flex w-full max-w-3xl flex-col gap-7">
      <PageHead title={t("Ask the files")} sub={t("Ask about any case in Hindi or English. Each answer shows the page it came from.")} />
      <section className="card p-5 sm:p-6"><Ask examples={[t("Which orders are past their date?"), t("Which hearings are this week?"), t("Who has to pay compensation for the Bilaua bypass?"), t("What did the court say about the shop near the bus stand?")]} /></section>
      <p className="text-sm text-mute">{aiEnabled() ? t("Answers are written by AI from your case papers. Check the page shown before relying on one.") : t("Answers come from keyword search on this server. No case paper is sent outside.")}</p>
    </div>
  );
}
