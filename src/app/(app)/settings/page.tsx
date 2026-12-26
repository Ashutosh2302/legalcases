import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionButton, ActionForm, Modal } from "@/components/client";
import { PageHead, Section } from "@/components/ui";
import { addUser, resetDemo, saveSettings, setUserActive } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { DEMO, all } from "@/lib/db";
import { fmt } from "@/lib/dates";
import { getT } from "@/lib/lang";
import { departments, settings } from "@/lib/queries";
import type { User } from "@/lib/types";

export const metadata: Metadata = { title: "Settings" };
export default async function Settings() {
  const u = await requireUser();
  if (u.role !== "admin") redirect("/");
  const { lang, t } = await getT();
  const s = await settings(), depts = await departments();
  const users = await all<User & { dept: string | null; dept_hi: string | null }>("SELECT u.id, u.name, u.name_hi, u.username, u.role, u.designation, u.department_id, u.active, d.name dept, d.name_hi dept_hi FROM users u LEFT JOIN departments d ON d.id = u.department_id ORDER BY u.active DESC, u.id");
  const log = await all<{ id: number; user_name: string; action: string; target: string; created_at: string }>("SELECT * FROM audit ORDER BY id DESC LIMIT 25");
  return (
    <div className="flex flex-col gap-7">
      <PageHead title={t("Settings")} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="flex min-w-0 flex-col gap-6">
      <Section title={t("Rules")}>
        <ActionForm action={saveSettings} submit={t("Save")}>
          <fieldset className="flex flex-col gap-1"><legend className="mb-1 font-semibold">{t("Department officers can see")}</legend>
            {[["own", "Only their own department's cases"], ["all", "Cases of every department"]].map(([v, l]) => <label key={v} className="flex min-h-11 items-center gap-3"><input type="radio" name="officer_scope" value={v} defaultChecked={s.officer_scope === v} className="size-5 accent-accent" />{t(l)}</label>)}
          </fieldset>
          <fieldset className="flex flex-col gap-1"><legend className="mb-1 font-semibold">{t("Language of morning alerts")}</legend>
            {[["hi", "Hindi"], ["en", "English"]].map(([v, l]) => <label key={v} className="flex min-h-11 items-center gap-3"><input type="radio" name="message_lang" value={v} defaultChecked={s.message_lang === v} className="size-5 accent-accent" />{t(l)}</label>)}
          </fieldset>
          <label className="field max-w-64">{t("Start reminders this many days before")}<input className="input" type="number" name="reminder_days" min={1} max={30} defaultValue={s.reminder_days} required /></label>
        </ActionForm>
      </Section>
      {DEMO && <Section title={t("Demonstration")}><p className="text-mute">{t("Loads the sample cases again with dates counted from today. Everything entered or uploaded here is removed, and everyone is signed out.")}</p><ActionButton className="btn self-start" action={resetDemo} confirm={t("Remove everything entered and load the sample cases again?")}>{t("Reset sample data")}</ActionButton></Section>}
      </div>
      <div className="flex min-w-0 flex-col gap-6">
      <Section title={t("Users")} aside={
        <Modal small label={t("Add user")} title={t("Add user")}>
          <ActionForm action={addUser} submit={t("Add user")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="field">{t("Name")}<input className="input" name="name" required /></label>
              <label className="field">{t("Username")}<input className="input" name="username" autoCapitalize="none" autoComplete="off" required /></label>
              <label className="field">{t("Role")}<select className="input" name="role" defaultValue="officer"><option value="officer">{t("Department officer")}</option><option value="admin">{t("Administrator")}</option><option value="sdm">{t("SDM")}</option></select></label>
              <label className="field">{t("Department")}<select className="input" name="department_id" defaultValue=""><option value="">{t("None")}</option>{depts.map((d) => <option key={d.id} value={d.id}>{lang === "hi" ? d.name_hi : d.name}</option>)}</select></label>
            </div>
            <label className="field">{t("Password, at least 10 characters")}<input className="input" name="password" type="password" autoComplete="new-password" minLength={10} required /></label>
          </ActionForm>
        </Modal>}>
        <ul className="divide-y divide-line">{users.map((x) => <li key={x.id} className="flex items-center justify-between gap-4 py-2.5"><div><p className={`font-medium ${x.active ? "" : "text-mute"}`}>{(lang === "hi" && x.name_hi) || x.name}</p><p className="text-sm text-mute">{x.username} · {t(x.designation)}{x.dept ? ` · ${lang === "hi" ? x.dept_hi : x.dept}` : ""}{x.active ? "" : ` · ${t("Turned off")}`}</p></div>{x.id !== u.id && <ActionButton className="link min-h-11" action={setUserActive.bind(null, x.id, !x.active)}>{t(x.active ? "Turn off" : "Turn on")}</ActionButton>}</li>)}</ul>
      </Section>
      <Section title={t("Recent changes")} sub={t("Who changed what, and when")}>
        {log.length ? <ul className="divide-y divide-line">{log.map((x) => <li key={x.id} className="flex flex-wrap justify-between gap-x-4 py-2.5"><span>{t(x.action)}{x.target && <span className="text-mute"> · {x.target}</span>}</span><span className="text-sm text-mute">{t(x.user_name)}, {fmt(x.created_at, lang)}</span></li>)}</ul> : <p className="text-mute">{t("No change has been made yet.")}</p>}
      </Section>
      </div>
      </div>
    </div>
  );
}
