"use client";
import { useRef, useState, useTransition } from "react";
import { answerReport, askReport } from "@/lib/actions";
import { askText } from "@/lib/message";
import { ActionForm, useT } from "./client";
import { Icon } from "./ui";
import { mailLink, whatsappLink } from "./send";

type Person = { phone?: string; email?: string };

/** One press opens the message in WhatsApp or email and records that the report was asked for. */
export function AskForm({ direction, officer, person, first, due: start }: { direction: { id: number; case_no: string; text: string }; officer: string; person?: Person; first: string; due: string }) {
  const { t, lang } = useT();
  const [due, setDue] = useState(start), [error, setError] = useState(""), [copied, setCopied] = useState(false), [busy, go] = useTransition();
  // Two quick presses must not open the message twice.
  const sending = useRef(false);
  const bad = !due || due < first;
  const text = askText({ ...direction, due_on: bad ? start : due }, lang);
  const send = (open: () => void | Promise<void>) => {
    if (sending.current) return;
    if (bad) return setError("Choose the date by which the report should come.");
    setError("");
    sending.current = true;
    const opened = open();
    go(async () => {
      try {
        await opened;
        const f = new FormData();
        f.set("due_on", due);
        const r = await askReport(direction.id, null, f);
        if (r?.error) setError(r.error);
      } catch { setError("The request was not saved. Check the connection and press again."); }
      sending.current = false;
    });
  };
  return (
    <div className="flex flex-col gap-4">
      <label className="field max-w-60">{t("Reply needed by")}<input className="input" type="date" min={first} value={due} onChange={(e) => setDue(e.target.value)} required /></label>
      <div className="flex flex-col gap-1.5"><span className="text-sm font-semibold text-mute">{t("Message to {name}", { name: officer })}</span><p className="rounded-lg bg-accent-bg px-4 py-3">{text}</p></div>
      {error && <p role="alert" className="rounded-lg bg-red-bg px-3 py-2.5 font-medium text-red">{t(error)}</p>}
      <div className="flex flex-wrap gap-2.5">
        <button type="button" className="btn btn-main" disabled={busy} onClick={() => send(() => { window.open(whatsappLink(text, person?.phone), "_blank", "noopener"); })}>{t("Send on WhatsApp")}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => send(() => { window.location.href = mailLink(text, t("Court cases, Dabra Tehsil"), person?.email); })}>{t("Email")}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => send(async () => { await navigator.clipboard.writeText(text); setCopied(true); await new Promise((r) => setTimeout(r, 900)); })}><Icon name={copied ? "check" : "copy"} />{copied ? t("Copied") : t("Copy message")}</button>
      </div>
    </div>
  );
}

/** What the officer said. If the work is finished, the order is closed at the same time. */
export function ReplyForm({ id, today, canClose }: { id: number; today: string; canClose: boolean }) {
  const { t } = useT();
  const [done, setDone] = useState(false);
  return (
    <ActionForm action={answerReport.bind(null, id)} submit={t("Save reply")}>
      <label className="field">{t("What did the officer say?")}<textarea className="input" name="answer" rows={3} maxLength={1000} required autoFocus /></label>
      {canClose && (
        <fieldset className="grid grid-cols-2 gap-2.5"><legend className="sr-only">{t("Is the work finished?")}</legend>
          {([["0", "Still in progress"], ["1", "Work is finished"]] as const).map(([v, l]) => (
            <label key={v} className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2 font-semibold ${done === (v === "1") ? "border-accent bg-accent-bg text-accent" : "border-line2 bg-white"}`}><input type="radio" name="done" value={v} checked={done === (v === "1")} onChange={() => setDone(v === "1")} className="size-4 accent-accent" />{t(l)}</label>
          ))}
        </fieldset>
      )}
      {done
        ? <label key="on" className="field max-w-60">{t("Completed on")}<input className="input" type="date" name="done_on" max={today} defaultValue={today} required /></label>
        : <label key="by" className="field max-w-60">{t("Will be completed by (optional)")}<input className="input" type="date" name="expected_on" min={today} /></label>}
    </ActionForm>
  );
}
