import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm, LangToggle } from "@/components/client";
import { CaseMap, type Pin } from "@/components/land-map";
import { Brand, Icon } from "@/components/ui";
import { demoLogin, login } from "@/lib/actions";
import { currentUser } from "@/lib/auth";
import { DEMO, db } from "@/lib/db";
import { addDays, courtDay, today } from "@/lib/dates";
import { getT } from "@/lib/lang";

export const metadata: Metadata = { title: "Sign in" };

export default async function Login() {
  await db();
  if (await currentUser()) redirect("/");
  const { lang, t } = await getT();
  const form = (
    <ActionForm action={login} submit={t("Sign in")}>
      <label className="field">{t("Username")}<input className="input" name="username" autoComplete="username" autoCapitalize="none" required /></label>
      <label className="field">{t("Password")}<input className="input" name="password" type="password" autoComplete="current-password" required /></label>
    </ActionForm>
  );
  const T = today(), year = (days: number) => addDays(T, -days).slice(0, 4);
  // Three of the sample cases, as they stand in the register.
  const pins: Pin[] = [
    { no: `CONC/1184/${year(37)}`, place: "Lohgarh, Khasra 214/2", date: courtDay(T, 1), tone: "red", label: "Compliance overdue" },
    { no: `WP/22051/${year(52)}`, place: "Bilaua, Khasra 12/6", date: courtDay(T, 3), tone: "amber", label: "Reply pending" },
    { no: `APPEAL/146/${year(96)}`, place: "Tekanpur, Khasra 305", date: courtDay(T, 4), tone: "plain", label: "Ready" },
  ];
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-[radial-gradient(90%_80%_at_85%_35%,#dcebe7_0%,#eef4f1_45%,#fafaf9_80%)]">
      <div className="mx-auto flex w-full max-w-[85rem] flex-1 flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between gap-4"><Brand t={t} /><LangToggle /></div>
        <div className="my-auto grid items-center gap-x-6 gap-y-8 py-10 lg:grid-cols-[minmax(0,28.75rem)_minmax(0,1fr)]">
          <section className="rise relative z-10 flex flex-col gap-7">
            <h1 className="text-[2.875rem]! leading-[1.12]! tracking-[-0.03em]! max-sm:text-[2.0625rem]!">{t("Know every hearing and every court order before its date")}</h1>
            {DEMO ? (
              <>
                <p className="text-[1.0625rem] text-mute">{t("Full access, and no password. Add cases, record hearings, ask for reports and print. Everything you do is saved.")}</p>
                <form action={demoLogin}><button className="btn btn-main min-h-14 px-7 text-base max-sm:w-full">{t("Open the demonstration")}<Icon name="arrow" /></button></form>
                <p className="text-sm text-mute">{t("The cases, names and orders already in it are fictional samples. Please do not enter real case details.")}</p>
                <details><summary className="inline-flex min-h-11 items-center font-semibold text-accent">{t("Sign in with a username")}</summary><div className="card mt-2 p-5">{form}</div></details>
              </>
            ) : <div className="card p-6">{form}</div>}
          </section>
          <div className="lg:-mr-24 xl:-mr-16"><CaseMap pins={pins} lang={lang} t={t} /></div>
        </div>
        <ul className="rise grid gap-x-10 gap-y-5 border-t border-accent/15 pt-6 sm:grid-cols-3">
          {([["warn", "See what is late", "Overdue court orders come first, with the officer responsible."], ["bell", "Ask for a report in one click", "The officer answers with a completion date, and it stays on record."], ["doc", "Go to court prepared", "A one-page brief for every hearing, ready to print."]] as const).map(([icon, a, b]) => <li key={a} className="flex gap-3.5"><Icon name={icon} size={20} className="mt-0.5 shrink-0 text-accent" /><span><span className="block font-semibold">{t(a)}</span><span className="text-sm text-mute">{t(b)}</span></span></li>)}
        </ul>
      </div>
    </main>
  );
}
