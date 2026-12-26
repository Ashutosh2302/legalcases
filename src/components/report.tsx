import { ActionForm, Modal } from "@/components/client";
import { AskForm, ReplyForm } from "./report-forms";
import { Send } from "./send";
import { answerReport } from "@/lib/actions";
import { courtDay, fmt, today, type Lang } from "@/lib/dates";
import type { T } from "@/lib/i18n";
import { askText } from "@/lib/message";
import { contacts } from "@/lib/reminders";
import type { ReportRow, User } from "@/lib/types";

type Props = { u: User; r?: ReportRow; t: T; lang: Lang };

/** The next step on an open direction: ask for a report, see that one is awaited, or give it. */
export async function ReportStep({ u, r, t, lang, direction, drawer }: Props & { drawer?: boolean; direction: { id: number; text: string; responsible: string; case_no: string; department_id: number } }) {
  const waiting = r && !r.answered_on, T = today();
  if (waiting && u.role === "officer") {
    if (u.department_id !== r.department_id) return null;
    return (
      <Modal small label={t("Give report")} title={t("Give report to the SDM")}>
        <p className="font-medium">{t(r.text)}</p>
        {r.note && <p className="rounded-lg bg-ground px-3.5 py-2.5">{r.note}</p>}
        <ActionForm action={answerReport.bind(null, r.id)} submit={t("Send report")}>
          <label className="field">{t("What has been done, and what is left")}<textarea className="input" name="answer" rows={4} maxLength={1000} required /></label>
          <label className="field max-w-60">{t("Will be completed by")}<input className="input" type="date" name="expected_on" min={T} required /></label>
        </ActionForm>
      </Modal>
    );
  }
  if (u.role === "officer") return null;
  const officer = t(direction.responsible);
  if (waiting) {
    const [person] = await contacts(r.department_id), message = askText(r, lang);
    return (
      <span className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${drawer ? "w-full" : ""}`}>
        <span className={`text-sm font-semibold ${drawer ? "w-full" : ""} ${r.due_on < T ? "text-red" : "text-mute"}`}>{t(r.due_on < T ? "No reply yet. It was due {d}" : "Waiting for a reply, due {d}", { d: fmt(r.due_on, lang, "short") })}</span>
        <Modal label={t("Record reply")} title={t("Reply from {name}", { name: officer })}><ReplyForm id={r.id} today={T} canClose={u.role === "admin"} /></Modal>
        <Modal small label={t("Send again")} title={t("Send the request again")}>
          <p className="rounded-lg bg-accent-bg px-4 py-3">{message}</p>
          <Send text={message} phone={person?.phone} email={person?.email} t={t} copy />
        </Modal>
      </span>
    );
  }
  const [person] = await contacts(direction.department_id);
  return (
    <Modal label={t(r ? "Ask again" : "Ask for report")} title={t("Ask {name} for a report", { name: officer })}>
      <AskForm direction={{ id: direction.id, case_no: direction.case_no, text: direction.text }} officer={officer} person={person && { phone: person.phone, email: person.email }} first={T} due={courtDay(T, 1)} />
    </Modal>
  );
}

/** The officer's own words, shown beside the order they answer for. */
export function ReportAnswer({ r, t, lang }: Omit<Props, "u">) {
  if (!r?.answered_on) return null;
  return (
    <div className="w-full border-l-2 border-bar pl-3.5">
      <p>{t(r.answer ?? "")}</p>
      <p className="mt-0.5 text-sm text-mute">{t(r.answered_by ?? "")}, {fmt(r.answered_on, lang, "short")}{r.expected_on && <> · <span className={r.expected_on < today() ? "font-semibold text-red" : "font-semibold text-ink"}>{t("Will be completed by {d}", { d: fmt(r.expected_on, lang, "long") })}</span></>}</p>
    </div>
  );
}
