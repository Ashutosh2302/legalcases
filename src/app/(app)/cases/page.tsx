import type { Metadata } from "next";
import Link from "next/link";
import { AutoForm, Download } from "@/components/client";
import { Empty, Icon, PageHead, Ready } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { fmt } from "@/lib/dates";
import { getT } from "@/lib/lang";
import { departments, filterOptions, listCases, STATES, TABS, tabCounts, type Tab } from "@/lib/queries";

export const metadata: Metadata = { title: "Case register" };
const LABEL: Record<Tab, string> = { pending: "All pending", week: "This week", action: "Action needed", overdue: "Compliance overdue", disposed: "Disposed" };
const SIZE = 12;

export default async function Register({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await requireUser();
  const { lang, t } = await getT();
  const raw = await searchParams;
  const s = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])) as Record<string, string | undefined>;
  const every = s.tab === "all";
  const tab = every ? undefined : TABS.includes(s.tab as Tab) ? (s.tab as Tab) : "pending";
  const page = Math.max(1, Math.floor(Number(s.page)) || 1);
  const f = { state: STATES.find((x) => x === s.state), tab, q: s.q, court: s.court, dept: Number(s.dept) || undefined, village: s.village, year: Number(s.year) || undefined, sort: s.sort };
  const { rows, total } = await listCases(u, { ...f, page, size: SIZE });
  const counts = await tabCounts(u);
  const opt = await filterOptions(u);
  const href = (change: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ tab: s.tab, q: s.q, state: s.state, court: s.court, dept: s.dept, village: s.village, year: s.year, sort: s.sort, ...change })) if (v) p.set(k, v);
    return `?${p}`;
  };
  const sel = (name: string, label: string, value: string | undefined, first: string, items: [string, string][]) => (
    <label className="field">{t(label)}<select name={name} defaultValue={value ?? ""} key={`${name}${value}`} className="input"><option value="">{t(first)}</option>{items.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
  );
  return (
    <>
      <PageHead title={t("Case register")} sub={t("Every case in which the Dabra administration is a party.")}>
        <Download href={`/api/export${href({ page: undefined })}`}>{t("Export to Excel")}</Download>
        {u.role === "admin" && <Link className="btn" href="/cases/import"><Icon name="upload" />{t("Import from Excel")}</Link>}
        {u.role === "admin" && <Link className="btn btn-main" href="/cases/new"><Icon name="plus" />{t("Add case")}</Link>}
      </PageHead>
      <nav aria-label={t("Case groups")} className="flex flex-wrap gap-2">
        {TABS.map((x) => <Link key={x} href={href({ tab: x, page: undefined })} scroll={false} aria-current={x === tab ? "page" : undefined} className={`btn ${x === tab ? "btn-main" : ""}`}>{t(LABEL[x])}<span className="font-medium opacity-85">{counts[x]}</span></Link>)}
      </nav>
      <AutoForm className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-7">
        {s.tab && <input type="hidden" name="tab" value={s.tab} />}
        <label className="field">{t("Search")}<SearchBox q={s.q} label={t("Any word")} /></label>
        {sel("state", "Readiness", s.state, "Any", [["overdue", t("Compliance overdue")], ["waiting", t("Reply or compliance pending")], ["ready", t("Ready")]])}
        {sel("court", "Court", s.court, "All courts", opt.courts.map((x) => [x, t(x)]))}
        {sel("dept", "Department", s.dept, "All departments", (await departments()).map((d) => [String(d.id), lang === "hi" ? d.name_hi : d.name]))}
        {sel("village", "Village", s.village, "All villages", opt.villages.map((x) => [x, x]))}
        {sel("year", "Year", s.year, "All years", opt.years.map((x) => [String(x), String(x)]))}
        {sel("sort", "Sort by", s.sort, "Next hearing", [["due", t("Compliance date")], ["newest", t("Newest first")], ["oldest", t("Oldest first")]])}
      </AutoForm>
      {rows.length ? (
        <section className="card overflow-x-auto px-3 py-1.5"><table className="table min-w-[56.25rem]"><thead><tr><th>{t("Case")}</th><th>{t("Court")}</th><th>{t("Department")}</th><th>{t("Village")}</th><th>{t("Next hearing")}</th><th>{t("Status")}</th></tr></thead><tbody>
          {rows.map((c) => <tr key={c.id} className="row-link"><td className="max-w-80"><Link href={`/cases/${c.id}`} className="cover font-semibold">{c.case_no}</Link><span className="block truncate text-sm text-mute">{c.petitioner} v. {c.respondent}</span></td><td>{t(c.court)}</td><td>{lang === "hi" ? c.dept_name_hi : c.dept_name}</td><td>{c.village || "–"}</td><td className="font-semibold whitespace-nowrap">{fmt(c.next_hearing, lang)}</td><td><Ready value={c.readiness} t={t} /></td></tr>)}
        </tbody></table></section>
      ) : <section className="card px-6 py-4"><Empty>{t("No case matches these filters.")} <Link className="link" href="/cases">{t("Clear filters")}</Link></Empty></section>}
      {total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-mute">
          <span>{t("Showing {a} to {b} of {n}", { a: Math.min((page - 1) * SIZE + 1, total), b: Math.min(page * SIZE, total), n: total })}</span>
          <span className="flex gap-2.5 text-ink">{page > 1 && <Link className="btn" href={href({ page: String(page - 1) })}><Icon name="back" />{t("Previous")}</Link>}{page * SIZE < total && <Link className="btn" href={href({ page: String(page + 1) })}>{t("Next page")}<Icon name="arrow" /></Link>}</span>
        </div>
      )}
    </>
  );
}
const SearchBox = ({ q, label }: { q?: string; label: string }) => <input key={q} name="q" defaultValue={q} placeholder={label} className="input" autoComplete="off" />;
