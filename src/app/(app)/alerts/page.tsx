import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton, Modal, RunReminders } from "@/components/client";
import { Send } from "@/components/send";
import { RecipientForm } from "@/components/recipient-form";
import { Chip, Empty, PageHead, Section } from "@/components/ui";
import { removeRecipient, sendRemindersNow } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { fmt } from "@/lib/dates";
import { digest } from "@/lib/digest";
import { getT } from "@/lib/lang";
import { departments, recentAlerts, recipients, settings } from "@/lib/queries";
import { gatewaysReady } from "@/lib/reminders";
import type { AlertRow } from "@/lib/types";

export const metadata: Metadata = { title: "Alerts" };
const CH: Record<string, string> = { sms: "SMS", email: "Email", whatsapp: "WhatsApp" };
export default async function Alerts() {
  const u = await requireUser();
  const { lang, t } = await getT();
  const admin = u.role === "admin";
  const byMessage = new Map<string, { a: AlertRow; to: string[]; names: string[]; failed: boolean }>();
  for (const x of await recentAlerts(u)) {
    const a = { ...x, message: (lang === "hi" ? x.message_hi : x.message_en) ?? x.message };
    const key = `${a.for_date}|${a.message}`, to = `${t(a.recipient)} (${a.channel.split(",").map((c) => t(CH[c])).join(", ")})`;
    const g = byMessage.get(key);
    if (g) { g.to.push(to); g.names.push(a.recipient); g.failed ||= a.status === "failed"; } else byMessage.set(key, { a, to: [to], names: [a.recipient], failed: a.status === "failed" });
  }
  const rows = [...byMessage.values()], people = u.role === "officer" ? [] : await recipients(), depts = await departments();
  const ready = gatewaysReady(), none = !ready.sms && !ready.email && !ready.whatsapp;
  const d = await digest(u, lang);
  return (
    <>
      <PageHead title={t("Alerts")} sub={t("Reminders start {n} days before each hearing and repeat every morning until the date.", { n: (await settings()).reminder_days })}>{admin && <RunReminders action={sendRemindersNow} />}</PageHead>
      {none && u.role !== "officer" && <p className="rounded-lg bg-accent-bg px-4 py-3">{t("Press Send to pass a message on from your own WhatsApp or email. Nothing goes out by itself until a messaging service is connected.")}</p>}
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[3_1_33.75rem] flex-col gap-6">
          <Section title={t("Messages")}>
            {rows.length ? (
              <ul className="max-h-[40rem] divide-y divide-line overflow-auto" tabIndex={0} aria-label={t("Messages")}>
                {rows.map(({ a, to, names, failed }) => (
                  <li key={a.id} className="flex flex-wrap items-start gap-x-5 gap-y-1.5 py-3.5 first:pt-1">
                    <div className="flex-[1_1_20rem]"><p className={a.kind === "digest" ? "line-clamp-3 whitespace-pre-line" : ""}>{a.message}</p><p className="mt-0.5 text-sm text-mute">{to.join(", ")} · {fmt(a.for_date, lang)}{a.case_id && a.case_no && <> · <Link className="link" href={`/cases/${a.case_id}`}>{t("Open case")}</Link></>}</p></div>
                    <span className="flex flex-wrap items-center gap-x-4 sm:flex-col sm:items-end"><Chip tone={failed ? "red" : a.kind === "overdue" ? "red" : "plain"} icon={failed ? "warn" : a.kind === "overdue" ? "warn" : a.status === "sent" ? "check" : "doc"}>{failed ? t("Not delivered") : a.kind === "digest" ? t("Morning message") : a.kind === "ask" ? t("Report asked") : a.kind === "overdue" ? t("Overdue order") : a.status === "sent" ? t("Sent") : t("Not sent yet")}</Chip>
                      {u.role !== "officer" && a.status !== "sent" && (
                        <Modal small label={t("Send")} title={t("Send this message")}>
                          <p className="max-h-60 overflow-auto rounded-lg bg-accent-bg px-4 py-3 whitespace-pre-line">{a.message}</p>
                          <ul className="divide-y divide-line">{[...new Set(names)].map((name) => { const p = people.find((x) => x.name === name); return <li key={name} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="font-medium">{t(name)}</span><Send text={a.message} phone={p?.phone} email={p?.email} t={t} /></li>; })}</ul>
                          <p className="text-sm text-mute">{t("Opens your own WhatsApp or email with the message filled in. It goes only when you press send there.")}</p>
                        </Modal>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            ) : <Empty>{t("No message has been prepared yet.")}</Empty>}
          </Section>
        </div>
        <div className="flex min-w-0 flex-[2_1_22.5rem] flex-col gap-6">
          <Section title={t("Morning message")} sub={t("For WhatsApp")} aside={<Send text={d.text} t={t} />}><p className="rounded-[0.625rem] bg-accent-bg px-4 py-3.5 whitespace-pre-line">{d.text}</p></Section>
          {u.role !== "officer" && (
            <Section title={t("Who receives alerts")} aside={admin ? <Modal small label={t("Add person")} title={t("Add person")}><RecipientForm depts={depts} t={t} lang={lang} /></Modal> : undefined}>
              <ul className="divide-y divide-line">
                {people.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0"><p className="font-medium">{t(p.name)}</p><p className="text-sm text-mute">{p.escalation ? t("Overdue orders only") : p.department_id ? (lang === "hi" ? p.dept_name_hi : p.dept_name) : t("All departments")} · {p.digest ? `${t("Morning message")} · ` : ""}{[p.sms && t("SMS"), p.email_on && t("Email"), p.whatsapp && t("WhatsApp")].filter(Boolean).join(", ")}</p></div>
                    {admin && <div className="flex gap-4"><Modal small label={t("Edit")} title={p.name}><RecipientForm r={p} depts={depts} t={t} lang={lang} /></Modal><ActionButton className="min-h-11 font-semibold text-mute hover:text-red" confirm={t("Stop sending alerts to {name}?", { name: p.name })} action={removeRecipient.bind(null, p.id)}>{t("Remove")}</ActionButton></div>}
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </div>
    </>
  );
}
