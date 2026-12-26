import { ActionForm, Modal } from "@/components/client";
import { answerReport, askReport } from "@/lib/actions";
import { courtDay, fmt, today, type Lang } from "@/lib/dates";
import type { T } from "@/lib/i18n";
import type { ReportRow, User } from "@/lib/types";

type Props = { u: User; r?: ReportRow; t: T; lang: Lang };

/** The next step on an open direction: ask for a report, see that one is awaited, or give it. */
export function ReportStep({ u, r, t, lang, direction }: Props & { direction: { id: number; text: string; responsible: string } }) {
  const waiting = r && !r.answered_on, T = today();
  if (waiting && u.role !== "sdm") {
    if (u.role === "officer" && u.department_id !== r.department_id) return null;
    return (
      <Modal small label={t("Give report")} title={t("Give report to the SDM")}>
        <p className="font-medium">{r.text}</p>
        {r.note && <p className="rounded-lg bg-ground px-3.5 py-2.5">{r.note}</p>}
        <ActionForm action={answerReport.bind(null, r.id)} submit={t("Send report")}>
          <label className="field">{t("What has been done, and what is left")}<textarea className="input" name="answer" rows={4} maxLength={1000} required /></label>
          <label className="field max-w-60">{t("Will be completed by")}<input className="input" type="date" name="expected_on" min={T} required /></label>
        </ActionForm>
      </Modal>
    );
  }
  if (waiting) return <span className={`text-sm font-semibold whitespace-nowrap ${r.due_on < T ? "text-red" : "text-mute"}`}>{t(r.due_on < T ? "Report was due {d}" : "Report due {d}", { d: fmt(r.due_on, lang, "short") })}</span>;
  if (u.role === "officer") return null;
  return (
    <Modal small label={t(r ? "Ask again" : "Ask for report")} title={t("Ask for a report")}>
      <div><p className="font-medium">{direction.text}</p><p className="mt-0.5 text-sm text-mute">{t(direction.responsible)}</p></div>
      <ActionForm action={askReport.bind(null, direction.id)} submit={t("Ask for report")}>
        <label className="field max-w-60">{t("Report by")}<input className="input" type="date" name="due_on" min={T} defaultValue={courtDay(T, 1)} required /></label>
        <label className="field">{t("Note (optional)")}<textarea className="input" name="note" rows={3} maxLength={500} /></label>
        <p className="text-sm text-mute">{t("A message to the department is prepared at once, and the request is kept in the case history.")}</p>
      </ActionForm>
    </Modal>
  );
}

/** The officer's own words, shown beside the order they answer for. */
export function ReportAnswer({ r, t, lang }: Omit<Props, "u">) {
  if (!r?.answered_on) return null;
  return (
    <div className="w-full border-l-2 border-bar pl-3.5">
      <p>{r.answer}</p>
      <p className="mt-0.5 text-sm text-mute">{t(r.answered_by ?? "")}, {fmt(r.answered_on, lang, "short")} · <span className={r.expected_on && r.expected_on < today() ? "font-semibold text-red" : "font-semibold text-ink"}>{t("Will be completed by {d}", { d: fmt(r.expected_on, lang, "long") })}</span></p>
    </div>
  );
}
