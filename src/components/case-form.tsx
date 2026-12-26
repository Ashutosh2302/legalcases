"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import type { FormState } from "@/lib/actions";
import { addDays, daysBetween, fmt, isIsoDate } from "@/lib/dates";
import { CASE_TYPES, COURTS, STAGES, type CaseRow, type Department } from "@/lib/types";
import { away } from "@/lib/words";
import { ActionForm, useT } from "./client";
import { Chip, Icon, type IconName } from "./ui";

export interface CaseHints { villages: string[]; officers: { department_id: number; officer: string }[]; advocates: { court: string; advocate: string }[]; reminder_days: number }
type Values = Partial<Record<keyof CaseRow, string>>;
const NEEDED = ["case_no", "case_type", "petitioner", "respondent", "court", "filed_on", "subject", "department_id"] as const;

export function CaseForm({ action, c, depts, hints, today }: { action: (s: FormState, f: FormData) => Promise<FormState>; c?: CaseRow; depts: Department[]; hints: CaseHints; today: string }) {
  const { t, lang } = useT();
  const box = useRef<HTMLDivElement>(null);
  // What the form filled in by itself. It is replaced only while nobody has changed it.
  const filled = useRef<Record<string, string>>({});
  const [v, setV] = useState<Values>(() => Object.fromEntries([...NEEDED, "next_hearing", "reply_status", "reply_due", "stage", "officer"].map((k) => [k, String(c?.[k as keyof CaseRow] ?? "")])));

  const read = (e: React.FormEvent) => {
    const form = box.current!.closest("form")!, name = (e.target as HTMLInputElement).name;
    const el = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
    const fill = (n: string, value?: string) => { if (value && (!el(n).value || el(n).value === filled.current[n])) { el(n).value = value; filled.current[n] = value; } };
    if (name === "case_no") { const p = el("case_no").value.trim().toUpperCase().match(/^[A-Z]+/)?.[0]; if (p && p in CASE_TYPES) fill("case_type", p); }
    if (name === "department_id") fill("officer", hints.officers.find((x) => String(x.department_id) === el("department_id").value)?.officer);
    if (name === "court") fill("advocate", hints.advocates.find((x) => x.court === el("court").value)?.advocate);
    setV(Object.fromEntries(new FormData(form)) as Values);
  };

  const text = (name: keyof CaseRow, label: string, opt: { required?: boolean; type?: string; max?: string; hint?: string; wide?: boolean; list?: string[] } = {}) => (
    <label className={`field ${opt.wide ? "sm:col-span-2" : ""}`}><span>{t(label)}{opt.required && <span className="text-red" aria-hidden="true"> *</span>}</span><input className="input" name={name} type={opt.type ?? "text"} max={opt.max} required={opt.required} placeholder={opt.hint} defaultValue={String(c?.[name] ?? "")} list={opt.list && `${name}-list`} autoComplete="off" />{opt.list && <datalist id={`${name}-list`}>{opt.list.map((x) => <option key={x} value={x} />)}</datalist>}</label>
  );
  const pick = (name: keyof CaseRow, label: string, items: [string, string][], blank?: string) => (
    <label className="field"><span>{t(label)}{blank && <span className="text-red" aria-hidden="true"> *</span>}</span><select className="input" name={name} required defaultValue={String(c?.[name] ?? (blank ? "" : items[0][0]))}>{blank && <option value="" disabled>{t(blank)}</option>}{items.map(([x, l]) => <option key={x} value={x}>{l}</option>)}</select></label>
  );
  const group = (icon: IconName, title: string, sub: string, children: React.ReactNode) => (
    <fieldset className="card min-w-0 p-5 sm:p-6"><legend className="sr-only">{t(title)}</legend>
      <div className="mb-5 flex items-center gap-3.5" aria-hidden="true"><span className="grid size-10 shrink-0 place-items-center rounded-[0.625rem] bg-accent-bg text-accent"><Icon name={icon} /></span><span><span className="block text-lg leading-snug font-semibold">{t(title)}</span><span className="block text-sm text-mute">{t(sub)}</span></span></div>
      <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );

  const left = NEEDED.filter((k) => !v[k]?.trim()).length, next = isIsoDate(v.next_hearing) ? v.next_hearing : null, due = v.reply_status === "pending" && isIsoDate(v.reply_due) ? v.reply_due : null;
  const dept = depts.find((d) => String(d.id) === v.department_id);
  const remind = next && (addDays(next, -hints.reminder_days) > today ? fmt(addDays(next, -hints.reminder_days), lang, "long") : t("Tomorrow"));
  const line = (label: string, value?: React.ReactNode) => <div className="flex justify-between gap-4 py-2.5"><dt className="shrink-0 text-mute">{t(label)}</dt><dd className={`min-w-0 text-right font-medium ${value ? "" : "text-mute"}`}>{value || "–"}</dd></div>;
  return (
    <ActionForm action={action} submit={c ? t("Save changes") : t("Add case")} className="block">
      {(footer) => (
        <div ref={box} onChange={read} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21.25rem] xl:grid-cols-[minmax(0,1fr)_23.75rem]">
          <div className="flex min-w-0 flex-col gap-6">
            {group("doc", "Case", "As written on the notice or petition", <>
              {text("case_no", "Case number", { required: true, hint: "WP/12345/2026" })}
              {pick("case_type", "Case type", Object.entries(CASE_TYPES).map(([k, x]) => [k, t(x)]), "Choose")}
              {text("petitioner", "Petitioner", { required: true })}
              {text("respondent", "Respondent", { required: true })}
              {pick("court", "Court", COURTS.map((x) => [x, t(x)]), "Choose")}
              {text("filed_on", "Filed on", { type: "date", required: true, max: today })}
              {text("subject", "What the case is about", { required: true, wide: true })}
            </>)}
            {group("home", "Department and place", "Who answers for it, and where the land is", <>
              {pick("department_id", "Department", depts.map((d) => [String(d.id), lang === "hi" ? d.name_hi : d.name]), "Choose")}
              {text("officer", "Officer in charge", { list: [...new Set(hints.officers.map((x) => x.officer))] })}
              {text("village", "Village", { list: hints.villages })}
              {text("land", "Land", { hint: "Khasra 214/2, 0.84 ha" })}
              {text("advocate", "Government advocate", { wide: true, list: [...new Set(hints.advocates.map((x) => x.advocate))] })}
            </>)}
            {group("calendar", "Next steps", "The dates that reminders are counted from", <>
              {pick("stage", "Stage", STAGES.filter((s) => s !== "Disposed").map((s) => [s, t(s)]))}
              {text("next_hearing", "Next hearing", { type: "date" })}
              {pick("reply_status", "Reply", [["none", t("Not needed yet")], ["pending", t("Pending")], ["filed", t("Filed")]])}
              {text("reply_due", "Reply due on", { type: "date" })}
            </>)}
          </div>
          <aside className="flex flex-col gap-5 lg:sticky lg:top-6">
            <section className="card flex flex-col gap-4 p-5 sm:p-6">
              <div><p className="text-sm text-mute">{t("In the register")}</p><p className="mt-0.5 text-xl font-semibold break-words">{v.case_no?.trim().toUpperCase() || t("New case")}</p><p className="text-mute">{v.petitioner?.trim() || t("Petitioner")} v. {v.respondent?.trim() || t("Respondent")}</p></div>
              <dl className="divide-y divide-line border-y border-line">
                {line("Court", v.court && t(v.court))}
                {line("Department", dept && (lang === "hi" ? dept.name_hi : dept.name))}
                {line("Next hearing", next && <>{fmt(next, lang)}<span className="block text-sm font-normal text-mute">{away(daysBetween(today, next), t)}</span></>)}
                {line("Status", v.reply_status === "pending" ? <Chip tone="amber">{t("Reply pending")}</Chip> : <Chip tone="plain">{t("Ready")}</Chip>)}
              </dl>
              <div>
                <p className="mb-2 font-semibold">{t("After you save")}</p>
                <ul className="flex flex-col gap-2 text-sm text-mute">
                  {[["bell", next && next >= today ? t("Hearing reminders start: {d}", { d: remind! }) : t("Add a hearing date to start reminders.")], ...(due ? [["clock", t("Reply is due on {d}", { d: fmt(due, lang, "long") })]] : []), ["doc", t("Papers and court directions are added on the case page.")]].map(([icon, x]) => <li key={x} className="flex gap-2.5"><Icon name={icon as IconName} size={17} className="mt-0.5 shrink-0 text-accent" />{x}</li>)}
                </ul>
              </div>
              {!c && <div><div className="h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-good transition-[width] duration-300" style={{ width: `${((NEEDED.length - left) / NEEDED.length) * 100}%` }} /></div><p className="mt-1.5 text-sm text-mute" aria-live="polite">{left ? t(left === 1 ? "1 required detail left" : "{n} required details left", { n: left }) : t("All required details are filled in.")}</p></div>}
              <div className="flex flex-col gap-3 [&_button]:w-full [&>div]:w-full">{footer}</div>
            </section>
            {!c && <Link href="/cases/import" className="card lift flex items-center gap-3.5 p-4"><span className="grid size-10 shrink-0 place-items-center rounded-[0.625rem] bg-accent-bg text-accent"><Icon name="upload" /></span><span className="flex-1"><span className="block font-semibold">{t("Have many cases?")}</span><span className="block text-sm text-mute">{t("Bring them in together from Excel.")}</span></span><Icon name="arrow" className="text-accent" /></Link>}
          </aside>
        </div>
      )}
    </ActionForm>
  );
}
