import Link from "next/link";
import { fmt, type Lang } from "@/lib/dates";
import type { T } from "@/lib/i18n";
import { Empty } from "./ui";

/** One whole in a few parts. The list beside it carries every figure and opens the cases behind it. */
export function Donut({ parts, total, label, t }: { parts: { label: string; n: number; color: string; dot: string; href: string }[]; total: number; label: string; t: T }) {
  const R = 70, C = 2 * Math.PI * R, shown = parts.filter((p) => p.n), gap = shown.length > 1 ? 3 : 0;
  let at = 0;
  const arcs = shown.map((p) => { const len = (p.n / (total || 1)) * C, a = { ...p, len: Math.max(len - gap, 1), at }; at += len; return a; });
  return (
    <div className="flex flex-1 flex-wrap items-center justify-center gap-x-8 gap-y-5">
      <div className="relative size-[11.875rem] shrink-0">
        <svg viewBox="0 0 180 180" className="size-full -rotate-90" aria-hidden="true">
          <circle cx="90" cy="90" r={R} fill="none" stroke="#eef1ef" strokeWidth="24" />
          {arcs.map((a, i) => <circle key={a.label} cx="90" cy="90" r={R} fill="none" stroke={a.color} strokeWidth="24" strokeDasharray={`${a.len} ${C}`} strokeDashoffset={-a.at} className="arc" style={{ animationDelay: `${250 + i * 150}ms` }} />)}
        </svg>
        <p className="absolute inset-0 grid place-content-center text-center"><span className="text-[2.5rem] leading-none font-semibold tracking-tight">{total}</span><span className="mt-1 text-sm text-mute">{label}</span></p>
      </div>
      <ul className="flex min-w-[13.125rem] flex-1 flex-col divide-y divide-line">
        {parts.map((p) => (
          <li key={p.label}><Link href={p.href} className="-mx-2 flex min-h-12 items-center gap-3 rounded-lg px-2 hover:bg-ground"><span className={`size-3 shrink-0 rounded-[0.1875rem] ${p.dot}`} /><span className="flex-1 font-medium">{p.label}</span><span className="text-lg font-semibold tabular-nums">{p.n}</span><span className="w-11 text-right text-sm text-mute tabular-nums">{total ? Math.round((p.n / total) * 100) : 0}%</span></Link></li>
        ))}
      </ul>
      {!total && <Empty>{t("No case is pending.")}</Empty>}
    </div>
  );
}

/** Court orders completed each month, on time below and late above. */
export function MonthColumns({ months, lang, t }: { months: { month: string; on_time: number; late: number }[]; lang: Lang; t: T }) {
  const max = Math.max(1, ...months.map((m) => m.on_time + m.late)), step = max <= 3 ? 1 : Math.ceil(max / 3), top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => top - i * step);
  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex gap-3">
        <div className="flex h-[11.25rem] flex-col justify-between text-right text-tiny leading-none text-mute tabular-nums" aria-hidden="true">{ticks.map((n) => <span key={n} className="h-0 -translate-y-1.5">{n}</span>)}</div>
        <div className="min-w-0 flex-1">
          <ol className="relative flex h-[11.25rem] items-stretch">
            {ticks.map((n) => <li key={`g${n}`} aria-hidden="true" className={`absolute inset-x-0 border-t ${n ? "border-line" : "border-line2"}`} style={{ bottom: `${(n / top) * 100}%` }} />)}
            {months.map((m, i) => (
              <li key={m.month} tabIndex={0} className="group relative flex flex-1 flex-col items-center justify-end rounded hover:bg-ground/70" aria-label={`${fmt(`${m.month}-01`, lang, "month")}: ${m.on_time} ${t("On time")}, ${m.late} ${t("Late")}`}>
                <span className="grow-y flex h-full w-[62%] max-w-6 flex-col justify-end gap-0.5" style={{ animationDelay: `${250 + i * 35}ms` }}>
                  {m.late > 0 && <span className="rounded-t bg-red" style={{ height: `${(m.late / top) * 100}%` }} />}
                  {m.on_time > 0 && <span className={`bg-good ${m.late ? "" : "rounded-t"}`} style={{ height: `${(m.on_time / top) * 100}%` }} />}
                </span>
                <span aria-hidden="true" className={`pointer-events-none absolute bottom-[calc(100%-1.25rem)] z-20 hidden w-40 rounded-lg border border-line2 bg-white px-3 py-2 text-sm shadow-lg shadow-black/5 group-hover:block group-focus-visible:block ${i > months.length / 2 ? "right-0" : "left-0"}`}>
                  <b className="block font-semibold">{fmt(`${m.month}-01`, lang, "month")}</b>
                  <span className="flex items-center gap-2 text-mute"><span className="size-2.5 rounded-[0.1875rem] bg-good" />{t("On time")}<span className="ml-auto font-semibold text-ink">{m.on_time}</span></span>
                  <span className="flex items-center gap-2 text-mute"><span className="size-2.5 rounded-[0.1875rem] bg-red" />{t("Late")}<span className="ml-auto font-semibold text-ink">{m.late}</span></span>
                </span>
              </li>
            ))}
          </ol>
          <div className="flex pt-2 text-center text-tiny text-mute" aria-hidden="true">{months.map((m, i) => <span key={m.month} className={`flex-1 ${i % 2 ? "max-sm:invisible" : ""}`}>{fmt(`${m.month}-01`, lang, "mon")}</span>)}</div>
        </div>
      </div>
      <ul className="flex gap-6 text-sm text-mute">{[["bg-good", "On time"], ["bg-red", "Late"]].map(([c, l]) => <li key={l} className="flex items-center gap-2"><span className={`size-3 rounded-[0.1875rem] ${c}`} />{t(l)}</li>)}</ul>
    </div>
  );
}

/** Amounts side by side on one line, for telling close values apart. */
export function Bars({ rows }: { rows: { label: string; n: number; href?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul className="flex flex-1 flex-col justify-around gap-1">
      {rows.map((r, i) => {
        const row = <><span className="w-[42%] shrink-0 font-medium">{r.label}</span><span className="flex-1"><span className="grow-x block h-4 min-w-0.5 rounded-r bg-good" style={{ width: `${(r.n / max) * 100}%`, animationDelay: `${250 + i * 70}ms` }} /></span><span className="w-7 text-right font-semibold tabular-nums">{r.n}</span></>;
        const look = "-mx-2 flex min-h-11 items-center gap-3 rounded-lg px-2";
        return <li key={r.label}>{r.href ? <Link href={r.href} className={`${look} hover:bg-ground`}>{row}</Link> : <span className={look}>{row}</span>}</li>;
      })}
    </ul>
  );
}
