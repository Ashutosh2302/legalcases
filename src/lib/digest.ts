import "server-only";
import { fmt, type Lang } from "./dates";
import { headline } from "./headline";
import { tr } from "./i18n";
import { overview } from "./queries";
import type { User } from "./types";
import { late } from "./words";
import { daysBetween } from "./dates";

/** The office-wide morning message, for the people marked to receive it. */
export const morningText = async (lang: Lang) => (await digest({ id: 0, name: "", name_hi: "", username: "", role: "sdm", designation: "", department_id: null, active: 1 }, lang)).text;

/** The morning message, short enough to read on a phone lock screen and a glance below it. */
export async function digest(u: User, lang: Lang) {
  const t = tr(lang);
  const o = await overview(u);
  const h = headline(o, lang, t);
  const week = o.horizon.filter((c) => c.next_hearing! <= o.soon);
  const text = [
    `${t("Court cases, Dabra Tehsil")}, ${fmt(o.today, lang, "long")}`,
    `${h.title}${lang === "hi" ? "।" : "."}`,
    ...o.overdueList.map((d) => `• ${d.case_no}: ${late(daysBetween(d.due_on, o.today), t)}`),
    ...(week.length ? ["", t("Hearings in the next 7 days:"), ...week.map((c) => `• ${fmt(c.next_hearing, lang, "short")}: ${c.case_no}, ${t(c.court)}${c.reply_status === "pending" ? ` (${t("Reply pending")})` : ""}`)] : []),
  ].join("\n");
  return { o, h, week, text };
}
