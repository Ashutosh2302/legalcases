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
    <div className="flex w-full max-w-3xl flex-col gap-7">
      <PageHead title={t("AI features")} sub={t("Planned for the next phase. They are not in use yet.")} />
      <ul className="card divide-y divide-line px-5 sm:px-6">
        {PLANNED.map(([icon, title, text]) => (
          <li key={title} className="flex items-start gap-4 py-5">
            <Icon name={icon} size={22} className="mt-0.5 text-mute" />
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h2 className="text-base font-semibold">{t(title)}</h2><Soon>{t("Coming soon")}</Soon></div><p className="mt-1 text-mute">{t(text)}</p></div>
          </li>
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
