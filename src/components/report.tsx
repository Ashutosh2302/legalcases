import { ActionForm, Modal } from "@/components/client";
import { Send } from "./send";
import { answerReport, askReport } from "@/lib/actions";
import { courtDay, fmt, today, type Lang } from "@/lib/dates";
import type { T } from "@/lib/i18n";
import { askMessage, contacts } from "@/lib/reminders";
import type { ReportRow, User } from "@/lib/types";

type Props = { u: User; r?: ReportRow; t: T; lang: Lang };

/** The next step on an open direction: ask for a report, see that one is awaited, or give it. */
export async function ReportStep({ u, r, t, lang, direction }: Props & { direction: { id: number; text: string; responsible: string } }) {
  const waiting = r && !r.answered_on, T = today();
  if (waiting && u.role === "officer") {
    if (u.department_id !== r.department_id) return null;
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
  if (waiting) {
    const [message, people] = await Promise.all([askMessage(r), contacts(r.department_id)]);
    return (
      <span className="flex flex-wrap items-center gap-x-4 sm:flex-col sm:items-end">
        <span className={`text-sm font-semibold whitespace-nowrap ${r.due_on < T ? "text-red" : "text-mute"}`}>{t(r.due_on < T ? "Report was due {d}" : "Report due {d}", { d: fmt(r.due_on, lang, "short") })}</span>
        <Modal small label={t("Send or record answer")} title={t("Report asked for")}>
          <section className="flex flex-col gap-3">
            <p className="rounded-lg bg-accent-bg px-4 py-3">{message}</p>
            <p className="text-sm text-mute">{people[0] ? t("Send to {name} from your own phone or email.", { name: t(people[0].name) }) : t("Send it from your own phone or email.")}</p>
            <Send text={message} phone={people[0]?.phone} email={people[0]?.email} t={t} copy />
          </section>
          <section className="flex flex-col gap-3 border-t border-line pt-5">
            <h3 className="font-semibold">{t("When the officer replies")}</h3>
            <ActionForm action={answerReport.bind(null, r.id)} submit={t("Save answer")}>
              <label className="field">{t("What the officer reported")}<textarea className="input" name="answer" rows={3} maxLength={1000} required /></label>
              <label className="field max-w-60">{t("Will be completed by")}<input className="input" type="date" name="expected_on" min={T} required /></label>
            </ActionForm>
          </section>
        </Modal>
      </span>
    );
  }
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
