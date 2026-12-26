import { ActionForm } from "@/components/client";
import { saveRecipient } from "@/lib/actions";
import type { Lang } from "@/lib/dates";
import type { T } from "@/lib/i18n";
import type { Department, Recipient } from "@/lib/types";

export function RecipientForm({ r, depts, t, lang }: { r?: Recipient; depts: Department[]; t: T; lang: Lang }) {
  const box = (name: "sms" | "email_on" | "whatsapp" | "escalation" | "digest", label: string, on: boolean) => <label className="flex min-h-11 items-center gap-2.5 font-medium"><input type="checkbox" name={name} defaultChecked={r ? !!r[name] : on} className="size-5 accent-accent" />{t(label)}</label>;
  return (
    <ActionForm action={saveRecipient.bind(null, r?.id ?? null)} submit={t("Save")}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field">{t("Name")}<input className="input" name="name" defaultValue={r?.name} required /></label>
        <label className="field">{t("Designation")}<input className="input" name="designation" defaultValue={r?.designation} /></label>
        <label className="field">{t("Phone")}<input className="input" name="phone" type="tel" defaultValue={r?.phone} /></label>
        <label className="field">{t("Email")}<input className="input" name="email" type="email" defaultValue={r?.email} /></label>
      </div>
      <label className="field">{t("Cases to send")}<select className="input" name="department_id" defaultValue={r?.department_id ?? ""}><option value="">{t("All departments")}</option>{depts.map((d) => <option key={d.id} value={d.id}>{lang === "hi" ? d.name_hi : d.name}</option>)}</select></label>
      <div className="flex flex-wrap gap-x-6">{box("sms", "SMS", true)}{box("email_on", "Email", false)}{box("whatsapp", "WhatsApp", false)}</div>
      <div>{box("digest", "Send the morning message every day", false)}{box("escalation", "Send only overdue court orders", false)}</div>
    </ActionForm>
  );
}
