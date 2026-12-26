"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, startTransition, useActionState, useContext, useEffect, useId, useRef, useState, useTransition } from "react";
import type { FormState } from "@/lib/actions";
import { fmt, type Lang } from "@/lib/dates";
import { tr } from "@/lib/i18n";
import { logout, setLang } from "@/lib/actions";
import { Brand, Icon, Soon, type IconName } from "./ui";

const Ctx = createContext<Lang>("en");
export const I18n = ({ lang, children }: { lang: Lang; children: React.ReactNode }) => <Ctx value={lang}>{children}</Ctx>;
export function useT() {
  const lang = useContext(Ctx);
  return { lang, t: tr(lang) };
}

const NAV: [string, IconName, string][] = [
  ["/", "home", "Overview"], ["/cases", "register", "Case register"], ["/calendar", "calendar", "Hearing calendar"], ["/compliance", "check", "Compliance"],
  ["/alerts", "bell", "Alerts"], ["/reports", "report", "Reports"], ["/ask", "ask", "Ask the files"],
];
export function Sidebar({ name, detail, admin, ai }: { name: string; detail: string; admin: boolean; ai: boolean }) {
  const { t } = useT();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(path);
  if (seen !== path) { setSeen(path); setOpen(false); }
  const items = admin ? [...NAV, ["/settings", "gear", "Settings"] as [string, IconName, string]] : NAV;
  return (
    <div className="no-print border-line bg-white max-lg:border-b lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:border-r">
      <div className="flex h-full flex-col gap-6 px-3.5 py-3 lg:py-7">
        <div className="flex items-center justify-between px-1.5">
          <Link href="/"><Brand t={t} /></Link>
          <button className="btn px-3 lg:hidden" aria-expanded={open} aria-controls="menu" aria-label={t("Menu")} onClick={() => setOpen(!open)}><Icon name={open ? "close" : "menu"} /></button>
        </div>
        <div id="menu" className={`${open ? "flex" : "hidden"} min-h-0 flex-1 flex-col gap-6 lg:flex`}>
          <nav aria-label={t("Menu")} className="flex flex-col gap-0.5">
            {items.map(([href, icon, label]) => {
              const on = href === "/" ? path === "/" : path.startsWith(href) || (href === "/cases" && path.startsWith("/papers"));
              return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-lg px-3 ${on ? "bg-accent-bg font-semibold text-accent" : "font-medium text-[#454b53] hover:bg-ground"}`}><Icon name={icon} className={on ? "" : "text-[#7a8089]"} />{href === "/ask" && !ai ? <>{t("AI features")}<span className="ml-auto"><Soon>{t("Soon")}</Soon></span></> : t(label)}</Link>;
            })}
          </nav>
          <div className="mt-auto flex items-start justify-between gap-2 border-t border-line px-3 pt-4">
            <div className="min-w-0"><div className="font-semibold">{name}</div><div className="text-tiny text-mute">{detail}</div></div>
            <button onClick={() => startTransition(() => logout())} aria-label={t("Sign out")} title={t("Sign out")} className="-mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-mute hover:bg-ground hover:text-ink"><Icon name="out" /></button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Shows what a colleague has just saved. It waits while a form is open, so nothing being typed is lost. */
export function Live() {
  const router = useRouter();
  useEffect(() => {
    let last: string | null = null, busy = false;
    const look = async () => {
      if (busy || document.hidden || document.querySelector("dialog[open]")) return;
      busy = true;
      try {
        const r = await fetch("/api/changes");
        const mark = r.status === 401 ? "out" : r.ok ? String(await r.json()) : last;
        if (last !== null && mark !== last) router.refresh();
        last = mark;
      } catch { /* offline: try again next time */ } finally { busy = false; }
    };
    void look();
    const timer = setInterval(look, 10_000);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", look); };
  }, [router]);
  return null;
}

export function LangToggle() {
  const { lang } = useT();
  const [busy, go] = useTransition();
  const other = lang === "hi" ? "en" : "hi";
  return <button className="btn" lang={other} disabled={busy} onClick={() => go(() => setLang(other))}>{other === "hi" ? "हिन्दी" : "English"}</button>;
}

type Hit = { id: number; case_no: string; title: string; village: string; dept: string; next: string | null };
export function QuickSearch() {
  const { t, lang } = useT();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [at, setAt] = useState(-1);
  const box = useRef<HTMLInputElement>(null);
  const id = useId();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "/" && !(e.target as HTMLElement).closest("input,textarea,select,[contenteditable]")) { e.preventDefault(); box.current?.focus(); }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (q.trim().length < 2) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: stop.signal });
        if (r.ok) { setHits(await r.json()); setAt(-1); }
      } catch { /* a newer search replaced this one */ }
    }, 150);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [q]);
  const list = q.trim().length < 2 ? null : hits;
  const go = (href: string) => { setQ(""); setHits(null); box.current?.blur(); router.push(href); };
  return (
    <form role="search" className="relative min-w-0 flex-[1_1_16.25rem] sm:max-w-xl" onSubmit={(e) => { e.preventDefault(); if (list && at >= 0 && list[at]) go(`/cases/${list[at].id}`); else if (q.trim()) go(`/cases?tab=all&q=${encodeURIComponent(q.trim())}`); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHits(null); }}>
      <Icon name="search" className="pointer-events-none absolute top-3 left-3 text-mute" />
      <input ref={box} value={q} onChange={(e) => setQ(e.target.value)} role="combobox" aria-expanded={!!list} aria-controls={id} aria-autocomplete="list" aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined}
        aria-label={t("Search cases")} placeholder={t("Search case number, party, village or department")} className="input pl-10" autoComplete="off"
        onKeyDown={(e) => {
          if (e.key === "Escape") { setQ(""); setHits(null); }
          if (list?.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); setAt((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length); }
        }} />
      {list && (
        <ul id={id} role="listbox" className="card absolute inset-x-0 top-full z-30 mt-1.5 max-h-96 overflow-auto p-1.5 shadow-lg shadow-black/5">
          {list.map((h, i) => (
            <li key={h.id} id={`${id}-${i}`} role="option" aria-selected={i === at}>
              <Link href={`/cases/${h.id}`} tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => { setQ(""); setHits(null); }} className={`flex items-baseline justify-between gap-4 rounded-md px-3 py-2 ${i === at ? "bg-accent-bg" : "hover:bg-ground"}`}>
                <span className="min-w-0"><span className="block font-semibold">{h.case_no}</span><span className="block truncate text-sm text-mute">{h.title} · {h.village || h.dept}</span></span>
                <span className="shrink-0 text-sm text-mute">{h.next ? fmt(h.next, lang, "short") : ""}</span>
              </Link>
            </li>
          ))}
          {!list.length && <li className="px-3 py-3 text-mute">{t("No case matches this search.")}</li>}
        </ul>
      )}
    </form>
  );
}

const CloseDialog = createContext<(() => void) | null>(null);
/** Inside a side drawer a step opens in place, so one window never covers another. */
const InDrawer = createContext(false);
export function Modal({ label, icon, main, title, small, drawer, children }: { label: string; icon?: IconName; main?: boolean; title: string; small?: boolean; drawer?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const id = useId(), inline = useContext(InDrawer), typed = useRef(false);
  useEffect(() => { if (open) { typed.current = false; ref.current?.showModal(); } }, [open]);
  const close = () => { if (inline) setOpen(false); else ref.current?.close(); };
  return (
    <>
      <button type="button" className={small ? "link min-h-11 whitespace-nowrap" : `btn ${main ? "btn-main" : ""}`} aria-expanded={inline ? open : undefined} onClick={() => setOpen(inline ? !open : true)}>{icon && <Icon name={icon} />}{label}</button>
      {open && inline && (
        <section aria-labelledby={id} className="rise-in order-last flex w-full flex-col gap-4 rounded-xl border border-line2 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-4"><h3 id={id} className="font-semibold">{title}</h3><button type="button" aria-label={t("Close")} onClick={close} className="-mt-2.5 -mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-mute hover:bg-ground"><Icon name="close" /></button></div>
          <CloseDialog value={close}>{children}</CloseDialog>
        </section>
      )}
      {open && !inline && (
        <dialog ref={ref} onInput={() => { typed.current = true; }} aria-labelledby={id} onClose={() => setOpen(false)} onMouseDown={(e) => { if (e.target === ref.current && !typed.current) close(); }} className={drawer ? "drawer my-0 mr-0 ml-auto h-dvh max-h-none w-[min(35rem,100vw)] max-w-none overflow-y-auto bg-white p-0 text-left text-ink shadow-2xl sm:rounded-l-2xl" : "m-auto w-[min(35rem,calc(100vw-1.5rem))] rounded-xl p-0 text-left text-ink"}>
          <div className="flex flex-col gap-5 p-6">
            <div className="flex items-start justify-between gap-4"><h2 id={id}>{title}</h2><button type="button" aria-label={t("Close")} onClick={close} className="-mt-2 -mr-2 grid size-11 place-items-center rounded-lg text-mute hover:bg-ground"><Icon name="close" /></button></div>
            <InDrawer value={!!drawer}><CloseDialog value={close}>{children}</CloseDialog></InDrawer>
          </div>
        </dialog>
      )}
    </>
  );
}

/** Larger files are stopped here, because the server refuses them before the form is read. */
export function FileInput({ accept, onPick }: { accept: string; onPick?: () => void }) {
  const { t } = useT();
  return <input className="input" type="file" name="file" accept={accept} required onChange={(e) => { const f = e.target.files?.[0]; e.target.setCustomValidity(f && f.size > 4 * 1024 * 1024 ? t("The file is larger than 4 MB.") : ""); e.target.reportValidity(); onPick?.(); }} />;
}
/** Keeps what was typed when the server reports a problem, and closes its dialog when saved. */
export function ActionForm({ action, submit, children, className = "flex flex-col gap-4", reset }: { action: (s: FormState, f: FormData) => Promise<FormState>; submit: string; children: React.ReactNode | ((footer: React.ReactNode) => React.ReactNode); className?: string; reset?: boolean }) {
  const { t } = useT();
  const close = useContext(CloseDialog);
  const form = useRef<HTMLFormElement>(null);
  const [state, run, busy] = useActionState(async (s: FormState, f: FormData) => {
    const r = await action(s, f);
    if (r?.ok) { if (reset) form.current?.reset(); close?.(); }
    return r;
  }, null);
  const footer = (
    <>
      {state?.error && <p role="alert" className="rounded-lg bg-red-bg px-3 py-2.5 font-medium text-red">{t(state.error)}</p>}
      <div className="flex flex-wrap items-center gap-4"><button className="btn btn-main" disabled={busy}>{busy ? t("Saving") : submit}</button>{state?.ok && !close && <span role="status" className="text-mute">{t(state.ok)}</span>}</div>
    </>
  );
  return (
    <form ref={form} className={className} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => run(f)); }}>
      {typeof children === "function" ? children(footer) : <>{children}{footer}</>}
    </form>
  );
}
export function ActionButton({ action, confirm: ask, children, className = "btn" }: { action: () => Promise<unknown>; confirm?: string; children: React.ReactNode; className?: string }) {
  const [busy, go] = useTransition();
  return <button type="button" className={className} disabled={busy} onClick={() => { if (!ask || window.confirm(ask)) go(async () => { await action(); }); }}>{children}</button>;
}
/** Fetches an Excel file and says where it went, because a browser may hold a download without showing it. */
export function Download({ href, className = "btn", children }: { href: string; className?: string; children: React.ReactNode }) {
  const { t } = useT();
  const [busy, go] = useTransition();
  const [done, setDone] = useState<{ file?: string; chosen?: boolean } | null>(null);
  const start = async () => {
    setDone(null);
    try {
      const r = await fetch(href);
      if (!r.ok || !r.headers.get("content-type")?.includes("spreadsheet")) throw new Error(String(r.status));
      const file = r.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "cases.xlsx";
      const data = await r.blob();
      // Chrome and Edge can ask where to save. Other browsers save to the Downloads folder.
      const pick = (window as unknown as { showSaveFilePicker?: (o: object) => Promise<{ name: string; createWritable(): Promise<{ write(b: Blob): Promise<void>; close(): Promise<void> }> }> }).showSaveFilePicker;
      if (pick) {
        try {
          const to = await pick({ suggestedName: file, types: [{ description: "Excel", accept: { [data.type.split(";")[0]]: [".xlsx"] } }] });
          const w = await to.createWritable();
          await w.write(data);
          await w.close();
          setDone({ file: to.name, chosen: true });
          return;
        } catch (e) {
          if ((e as Error).name === "AbortError") return; // closed without saving
        }
      }
      const url = URL.createObjectURL(data);
      Object.assign(document.createElement("a"), { href: url, download: file }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setDone({ file });
    } catch { setDone({}); }
  };
  return (
    <>
      <a className={className} href={href} aria-disabled={busy} onClick={(e) => { e.preventDefault(); if (!busy) go(start); }}><Icon name="download" />{busy ? t("Preparing") : children}</a>
      <span role="status" className="absolute">
        {done && (
          <span className="fixed right-4 bottom-4 z-50 flex w-[min(25rem,calc(100vw-2rem))] items-start gap-3 rounded-xl border border-line2 bg-white p-4 text-left shadow-lg print:hidden">
            <Icon name={done.file ? "check" : "warn"} className={`mt-0.5 shrink-0 ${done.file ? "text-accent" : "text-red"}`} />
            <span className="min-w-0 flex-1">
              <b className="block font-semibold break-words">{done.file ?? t("The file could not be prepared")}</b>
              <span className="text-mute">{t(done.chosen ? "Saved in the folder you chose." : done.file ? "Look in your Downloads folder. If the browser asks, choose Save or Keep." : "Check the internet connection, sign in again and try once more.")}</span>
            </span>
            <button type="button" aria-label={t("Close")} onClick={() => setDone(null)} className="-mt-2.5 -mr-2.5 grid size-11 shrink-0 place-items-center rounded-lg text-mute hover:bg-ground"><Icon name="close" /></button>
          </span>
        )}
      </span>
    </>
  );
}
export function RunReminders({ action }: { action: () => Promise<FormState> }) {
  const { t } = useT();
  const [msg, setMsg] = useState("");
  const [busy, go] = useTransition();
  return (
    <span className="flex flex-wrap items-center gap-3">
      <span role="status" className="text-sm text-mute">{msg}</span>
      <button className="btn btn-main" disabled={busy} onClick={() => go(async () => { const r = await action(); setMsg(r?.ok === "0" ? t("Today's messages are already prepared.") : t("{n} messages prepared.", { n: r?.ok ?? 0 })); })}><Icon name="bell" />{busy ? t("Preparing") : t("Prepare today's messages")}</button>
    </span>
  );
}
export function PrintButton() {
  const { t } = useT();
  return <button className="btn btn-main" onClick={() => print()}><Icon name="print" />{t("Print or save as PDF")}</button>;
}
export function CopyButton({ text }: { text: string }) {
  const { t } = useT();
  const [done, setDone] = useState(false);
  return <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* clipboard not allowed */ } }}><Icon name={done ? "check" : "copy"} />{done ? t("Copied") : t("Copy message")}</button>;
}
export function AutoForm({ children, className }: { children: React.ReactNode; className?: string }) {
  const router = useRouter();
  const path = usePathname();
  const { t } = useT();
  const go = (form: HTMLFormElement) => {
    const p = new URLSearchParams();
    for (const [k, v] of new FormData(form)) if (v) p.set(k, String(v));
    router.push(`${path}?${p}`, { scroll: false });
  };
  // Choices apply at once; typed text applies on Enter.
  return (
    <form className={className} onSubmit={(e) => { e.preventDefault(); go(e.currentTarget); }} onChange={(e) => { if (!(e.target instanceof HTMLInputElement) || e.target.type === "radio") go(e.currentTarget); }}>
      {children}<button className="sr-only">{t("Apply")}</button>
    </form>
  );
}

type Source = { doc: number; page: number; title: string; date: string; case_no: string; excerpt: string };
type Turn = { q: string; r?: { mode: string; answer: string; sources: Source[] }; error?: string };
export function Ask({ caseId, examples }: { caseId?: number; examples: string[] }) {
  const { t, lang } = useT();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async (question: string) => {
    if (!question.trim() || busy) return;
    setBusy(true); setQ("");
    const i = turns.length;
    setTurns((x) => [...x, { q: question }]);
    let done: Partial<Turn>;
    try {
      const res = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question, caseId }) });
      done = res.ok ? { r: await res.json() } : { error: t("The question could not be answered. Try again.") };
    } catch { done = { error: t("The question could not be answered. Try again.") }; }
    setTurns((x) => x.map((y, n) => (n === i ? { ...y, ...done } : y)));
    setBusy(false);
  };
  return (
    <div className="flex flex-col gap-4">
      <div aria-live="polite" className="flex flex-col gap-5 empty:hidden">
        {turns.map((x, i) => (
          <div key={i} className="flex flex-col gap-3">
            <p className="max-w-[88%] self-end rounded-[0.625rem] bg-accent-bg px-4 py-2.5 font-medium">{x.q}</p>
            {x.error && <p className="text-red">{x.error}</p>}
            {!x.r && !x.error && <p className="text-mute">{t("Reading the papers")}</p>}
            {x.r && <p className="text-base whitespace-pre-line">{x.r.answer}</p>}
            {x.r?.sources.map((s) => (
              <Link key={`${s.doc}-${s.page}`} href={`/papers/${s.doc}?page=${s.page}`} className="group flex flex-col gap-1 rounded-lg border border-line px-3.5 py-2.5 hover:border-line2 hover:bg-ground">
                <span className="text-[0.9375rem]">{s.excerpt}</span>
                <span className="flex items-center gap-1.5 text-sm font-semibold text-accent"><Icon name="doc" size={15} />{caseId ? "" : `${s.case_no} · `}{t(s.title)}, {fmt(s.date, lang, "short")}, {t("page {n}", { n: s.page })}</span>
              </Link>
            ))}
            {x.r?.mode === "register" && <p className="text-sm text-mute">{t("From the case register")}</p>}
          </div>
        ))}
      </div>
      {!turns.length && <div className="flex flex-col items-start gap-2">{examples.map((e) => <button key={e} onClick={() => send(e)} className="min-h-11 rounded-lg border border-line px-3.5 py-2 text-left hover:border-line2 hover:bg-ground">{e}</button>)}</div>}
      <form onSubmit={(e) => { e.preventDefault(); send(q); }} className="relative">
        <input className="input pr-14" value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} aria-label={t("Ask in Hindi or English")} placeholder={t("Ask in Hindi or English")} />
        <button aria-label={t("Ask")} disabled={busy || !q.trim()} className="absolute top-1 right-1 grid h-9 w-11 place-items-center rounded-md bg-accent text-white disabled:opacity-50"><Icon name="arrow" /></button>
      </form>
    </div>
  );
}
/** Brings a referenced page of a paper into view once the page has loaded. */
export function ScrollTo({ id }: { id: string }) {
  useEffect(() => { document.getElementById(id)?.scrollIntoView({ block: "start" }); }, [id]);
  return null;
}
