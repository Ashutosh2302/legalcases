"use client";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { importCases, type ImportState } from "@/lib/actions";
import { FileInput, useT } from "./client";
import { Icon } from "./ui";

export function ImportForm() {
  const { t } = useT();
  const form = useRef<HTMLFormElement>(null);
  const [s, setS] = useState<ImportState | null>(null);
  const [busy, go] = useTransition();
  const send = (save: boolean) => {
    const f = new FormData(form.current!);
    if (save) f.set("save", "1");
    go(async () => { const r = await importCases(f); setS(r); if (r.saved) form.current?.reset(); });
  };
  const ready = !!s && !s.error && !s.errors?.length && !s.saved && !!s.ready;
  return (
    <form ref={form} className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); send(false); }}>
      <label className="field">{t("Excel file")}<FileInput accept=".xlsx" onPick={() => setS(null)} /></label>
      <div aria-live="polite" className="flex flex-col gap-3">
        {s?.error && <p role="alert" className="rounded-lg bg-red-bg px-3 py-2.5 font-medium text-red">{t(s.error)}</p>}
        {!!s?.errors?.length && (
          <div className="rounded-lg border border-line2">
            <p className="border-b border-line bg-red-bg px-4 py-2.5 font-semibold text-red">{t(s.total === 1 ? "1 problem to correct. Nothing was saved." : "{n} problems to correct. Nothing was saved.", { n: s.total ?? 0 })}</p>
            <ul className="max-h-80 divide-y divide-line overflow-auto" tabIndex={0} aria-label={t("Problems in the file")}>{s.errors.map((e, i) => <li key={i} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 px-4 py-2"><span className="text-mute">{t("Row {n}", { n: e.row })}</span><span>{t(e.message)}{e.value && <b className="font-semibold">{`: ${t(e.value)}`}</b>}</span></li>)}</ul>
          </div>
        )}
        {ready && <p className="flex items-start gap-2.5 rounded-lg bg-accent-bg px-4 py-3 font-medium"><Icon name="check" className="mt-0.5 text-accent" /><span>{t(s.ready === 1 ? "1 new case is ready to import." : "{n} new cases are ready to import.", { n: s.ready! })}{!!s.known && ` ${t(s.known === 1 ? "1 case is already in the register and will not change." : "{n} cases are already in the register and will not change.", { n: s.known })}`}</span></p>}
        {s && !s.error && !s.errors?.length && !s.saved && !s.ready && <p className="text-mute">{t("Every case in this file is already in the register.")}</p>}
        {!!s?.saved && <p role="status" className="flex items-start gap-2.5 rounded-lg bg-accent-bg px-4 py-3 font-medium"><Icon name="check" className="mt-0.5 text-accent" /><span>{t(s.saved === 1 ? "1 case imported." : "{n} cases imported.", { n: s.saved })} <Link className="link" href="/cases?sort=newest">{t("Open the register")}</Link></span></p>}
      </div>
      <div className="flex flex-wrap gap-2.5">
        {ready ? <button type="button" className="btn btn-main" disabled={busy} onClick={() => send(true)}>{busy ? t("Saving") : t(s.ready === 1 ? "Import 1 case" : "Import {n} cases", { n: s.ready! })}</button> : <button className="btn btn-main" disabled={busy}>{busy ? t("Checking") : t("Check file")}</button>}
      </div>
    </form>
  );
}
