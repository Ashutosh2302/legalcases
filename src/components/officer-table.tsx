import { daysBetween } from "@/lib/dates";
import type { T } from "@/lib/i18n";
import type { OfficerRow } from "@/lib/types";

/** Counts taken straight from the directions in the register. The officer with the most overdue comes first. */
export function OfficerTable({ rows, today, t }: { rows: OfficerRow[]; today: string; t: T }) {
  return (
    <div className="-mx-3 overflow-x-auto"><table className="table min-w-[38.75rem]"><thead><tr><th>{t("Officer responsible")}</th>{["Pending", "Overdue", "Oldest delay", "Completed", "On time"].map((x) => <th key={x} className="num text-right!">{t(x)}</th>)}</tr></thead><tbody>
      {rows.map((r) => <tr key={r.responsible}><td className="font-medium">{t(r.responsible)}</td><td className="num">{r.open || "–"}</td><td className={`num ${r.overdue ? "font-bold text-red" : "text-mute"}`}>{r.overdue || "–"}</td><td className="num">{r.oldest ? t(daysBetween(r.oldest, today) === 1 ? "1 day" : "{n} days", { n: daysBetween(r.oldest, today) }) : "–"}</td><td className="num">{r.done || "–"}</td><td className="num">{r.done ? t("{a} of {b}", { a: r.on_time, b: r.done }) : "–"}</td></tr>)}
    </tbody></table></div>
  );
}
