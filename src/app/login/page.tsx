import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm, LangToggle } from "@/components/client";
import { Icon } from "@/components/ui";
import { demoLogin, login } from "@/lib/actions";
import { currentUser } from "@/lib/auth";
import { DEMO, db } from "@/lib/db";
import { getT } from "@/lib/lang";

export const metadata: Metadata = { title: "Sign in" };

export default async function Login() {
  await db();
  if (await currentUser()) redirect("/");
  const { t } = await getT();
  return (
    <main className="mx-auto flex min-h-dvh max-w-[1080px] flex-col px-5 py-8 sm:px-8">
      <div className="flex items-center justify-between gap-4"><p className="leading-snug"><span className="block text-base font-bold">{t("Court Case Monitoring")}</span><span className="text-sm text-mute">{t("Dabra Tehsil")}</span></p><LangToggle /></div>
      <div className="my-auto grid items-center gap-x-20 gap-y-10 py-10 lg:grid-cols-[1fr_400px]">
      <section>
        <h1 className="max-w-[17ch] text-[40px]! leading-[1.2]! max-sm:text-[30px]!">{t("Know every hearing and every court order before its date")}</h1>
        <ul className="mt-8 flex max-w-[460px] flex-col gap-5 max-lg:hidden">
          {([["warn", "See what is late", "Overdue court orders come first, with the officer responsible."], ["bell", "Ask for a report in one click", "The officer answers with a completion date, and it stays on record."], ["doc", "Go to court prepared", "A one-page brief for every hearing, ready to print."]] as const).map(([icon, a, b]) => <li key={a} className="flex gap-4"><Icon name={icon} size={22} className="mt-0.5 text-accent" /><span><span className="block text-base font-semibold">{t(a)}</span><span className="text-mute">{t(b)}</span></span></li>)}
        </ul>
      </section>
      <div className="flex flex-col gap-8">
      <ActionForm action={login} submit={t("Sign in")}>
        <label className="field">{t("Username")}<input className="input" name="username" autoComplete="username" autoCapitalize="none" required /></label>
        <label className="field">{t("Password")}<input className="input" name="password" type="password" autoComplete="current-password" required /></label>
      </ActionForm>
      {DEMO && (
        <section className="flex flex-col gap-3 border-t border-line pt-6">
          <h2 className="text-base">{t("Open the demonstration as")}</h2>
          <div className="card divide-y divide-line">
            {[["sdm", "SDM", "Sees every department"], ["admin", "Administrator", "Adds and updates cases"], ["officer", "Department officer", "Sees Nagar Palika cases only"]].map(([id, name, what]) => (
              <form key={id} action={demoLogin}><input type="hidden" name="username" value={id} /><button className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-ground"><span><span className="block font-semibold">{t(name)}</span><span className="text-sm text-mute">{t(what)}</span></span><Icon name="arrow" className="text-accent" /></button></form>
            ))}
          </div>
          <p className="text-sm text-mute">{t("All cases, names and orders shown are fictional samples.")}</p>
        </section>
      )}
      </div>
      </div>
    </main>
  );
}
