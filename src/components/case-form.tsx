import { ActionForm } from "@/components/client";
import type { FormState } from "@/lib/actions";
import type { Lang } from "@/lib/dates";
import type { T } from "@/lib/i18n";
import { CASE_TYPES, COURTS, STAGES, type CaseRow, type Department } from "@/lib/types";

export function CaseForm({ action, c, depts, t, lang, today }: { action: (s: FormState, f: FormData) => Promise<FormState>; c?: CaseRow; depts: Department[]; t: T; lang: Lang; today: string }) {
  const text = (name: keyof CaseRow, label: string, opt: { required?: boolean; type?: string; max?: string; hint?: string; wide?: boolean } = {}) => (
    <label className={`field ${opt.wide ? "sm:col-span-2" : ""}`}>{t(label)}<input className="input" name={name} type={opt.type ?? "text"} max={opt.max} required={opt.required} placeholder={opt.hint} defaultValue={String(c?.[name] ?? "")} /></label>
  );
  const pick = (name: keyof CaseRow, label: string, items: [string, string][], blank?: string) => (
    <label className="field">{t(label)}<select className="input" name={name} required defaultValue={String(c?.[name] ?? (blank ? "" : items[0][0]))}>{blank && <option value="" disabled>{t(blank)}</option>}{items.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
  );
  const group = (title: string, children: React.ReactNode) => <fieldset className="card grid gap-4 p-5 sm:grid-cols-2 sm:p-6"><legend className="float-left mb-1 text-lg font-semibold sm:col-span-2">{t(title)}</legend>{children}</fieldset>;
  return (
    <ActionForm action={action} submit={c ? t("Save changes") : t("Add case")} className="flex max-w-3xl flex-col gap-6">
      {group("Case", <>
        {text("case_no", "Case number", { required: true, hint: "WP/12345/2026" })}
        {pick("case_type", "Case type", Object.entries(CASE_TYPES).map(([k, v]) => [k, t(v)]), "Choose")}
        {text("petitioner", "Petitioner", { required: true })}
        {text("respondent", "Respondent", { required: true })}
        {pick("court", "Court", COURTS.map((x) => [x, t(x)]), "Choose")}
        {text("filed_on", "Filed on", { type: "date", required: true, max: today })}
        {text("subject", "What the case is about", { required: true, wide: true })}
      </>)}
      {group("Department and place", <>
        {pick("department_id", "Department", depts.map((d) => [String(d.id), lang === "hi" ? d.name_hi : d.name]), "Choose")}
        {text("officer", "Officer in charge")}
        {text("village", "Village")}
        {text("land", "Land", { hint: "Khasra 214/2, 0.84 ha" })}
        {text("advocate", "Government advocate", { wide: true })}
      </>)}
      {group("Next steps", <>
        {pick("stage", "Stage", STAGES.filter((s) => s !== "Disposed").map((s) => [s, t(s)]))}
        {text("next_hearing", "Next hearing", { type: "date" })}
        {pick("reply_status", "Reply", [["none", t("Not needed yet")], ["pending", t("Pending")], ["filed", t("Filed")]])}
        {text("reply_due", "Reply due on", { type: "date" })}
      </>)}
    </ActionForm>
  );
}
