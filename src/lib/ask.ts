import "server-only";
import { all } from "./db";
import { fmt, type Lang } from "./dates";
import { aiEnabled, askClaude, type Source } from "./ai";
import { directionsList, directionsOf, getCase, listCases } from "./queries";
import { tr } from "./i18n";
import type { CaseRow, User } from "./types";

export interface AskResult {
  mode: "ai" | "register" | "search";
  answer: string;
  sources: { doc: number; page: number; title: string; date: string; case_no: string; excerpt: string }[];
}

// Case papers are mostly in English, so common Hindi words in a question are matched to English ones.
const HINDI: Record<string, string> = {
  दिन: "days", दिनों: "days", नाम: "name", दर्ज: "restore correct", मुआवजा: "compensation", मुआवज़ा: "compensation", आदेश: "order", कोर्ट: "court", न्यायालय: "court",
  खसरा: "khasra", खतौनी: "khatauni", तहसीलदार: "tehsildar", जवाब: "reply", रिपोर्ट: "report", अनुपालन: "compliance comply", पालन: "compliance comply", सुनवाई: "hearing list",
  भुगतान: "pay payment", दुकान: "shop", नगर: "nagar", पालिका: "palika", डबरा: "dabra", बिलौआ: "bilaua", लोहगढ़: "lohgarh", बायपास: "bypass", नहर: "canal", सड़क: "road", जमीन: "land", ज़मीन: "land", भूमि: "land", अवमानना: "contempt", निरीक्षण: "inspection", समय: "time within", सीमा: "within days",
  अतिक्रमण: "encroachment", पेंशन: "pension", शिक्षक: "teacher", राशन: "ration", मकान: "house", याचिकाकर्ता: "petitioner", निर्णय: "decide decision", प्रमाण: "proof certificate", खाता: "khatauni", शपथपत्र: "affidavit",
};
const STOP = new Set("the a an is was were are be been of in on at to for and or by with has have had did do does what when where which who whom how many much any this that it its from case cases file files please tell me about there their they say said give given get should would could will shall court order we our you your near after before under".split(" "));

function terms(q: string): string[] {
  const words = q.toLowerCase().split(/[^\p{L}\p{M}\p{N}/]+/u).filter(Boolean);
  const out = new Set<string>();
  for (const w of words) {
    if (/[\u0900-\u097F]/.test(w)) { out.add(w); (HINDI[w] ?? "").split(" ").filter(Boolean).forEach((x) => out.add(x)); }
    else if (w.length > 1 && !STOP.has(w)) out.add(w);
  }
  return [...out];
}
const stem = (w: string) => (w.length > 5 ? w.replace(/(ation|ing|ed|es|s)$/, "") : w.length > 3 ? w.replace(/s$/, "") : w);

type PageRow = { doc: number; page: number; text: string; title: string; date: string; case_no: string; case_id: number; subject: string; village: string };
/** BM25 over the pages this user may read. `keep` drops results much weaker than the best one. */
function rank(q: string, pages: PageRow[], limit: number, keep = 0): PageRow[] {
  const ts = terms(q).map(stem);
  if (!ts.length || !pages.length) return [];
  const docs = pages.map((p) => `${p.case_no} ${p.subject} ${p.village} ${p.title} ${p.text}`.toLowerCase());
  const lens = docs.map((d) => d.split(/\s+/).length);
  const avg = lens.reduce((a, b) => a + b, 0) / lens.length;
  const tf = docs.map((d) => ts.map((t) => d.split(t).length - 1));
  const idf = ts.map((_, i) => { const n = tf.filter((r) => r[i] > 0).length; return Math.log(1 + (docs.length - n + 0.5) / (n + 0.5)); });
  return pages
    .map((p, d) => ({ p, s: ts.reduce((sum, _, i) => sum + (idf[i] * tf[d][i] * 2.2) / (tf[d][i] + 1.2 * (0.25 + (0.75 * lens[d]) / avg)), 0) }))
    .filter((x) => x.s > 0.8).sort((a, b) => b.s - a.s).slice(0, limit)
    .filter((x, _, l) => x.s >= l[0].s * keep).map((x) => x.p);
}
function excerpt(q: string, text: string): string {
  const ts = terms(q).map(stem);
  const sentences = text.split(/(?<=[.।])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
  const score = (s: string) => ts.filter((t) => s.toLowerCase().includes(t)).length + (/\bwithin\b|\bbefore\b/i.test(s) ? 0.5 : 0);
  return sentences.reduce((best, s) => (score(s) > score(best) ? s : best), sentences[0] ?? "");
}

/** Questions about dates and status are answered straight from the register. */
async function fromRegister(u: User, q: string, c: CaseRow | undefined, lang: Lang): Promise<string | null> {
  const t = tr(lang);
  const asks = (re: RegExp) => re.test(q.toLowerCase());
  const nextHearing = asks(/next (hearing|date)|when.*(hearing|listed)|hearing date|अगली (सुनवाई|तारीख|तारीख़|पेशी)|सुनवाई कब|पेशी कब/);
  const overdue = asks(/overdue|past (the|its|their) (date|due)|late|not complied|तिथि निकल|समय निकल|लंबित पालन|विलंब/);
  const status = asks(/\b(status|stage)\b|स्थिति/);
  if (c) {
    if (nextHearing) return c.next_hearing ? t("The next hearing in {no} is on {date} at {court}.", { no: c.case_no, date: fmt(c.next_hearing, lang, "full"), court: t(c.court) }) : t("No next hearing date is recorded for {no}.", { no: c.case_no });
    if (overdue || (status && c.overdue_directions)) return c.overdue_directions ? t("{no} has {n} direction past its date. It was due on {date}.", { no: c.case_no, n: c.overdue_directions, date: fmt(c.next_due, lang, "long") }) : t("No direction in {no} is past its date.", { no: c.case_no });
    if (status) return t("{no} is at the stage: {stage}.", { no: c.case_no, stage: t(c.stage) });
    return null;
  }
  if (overdue) {
    const rows = await directionsList(u, "overdue");
    return rows.length ? `${t("These directions are past their date:")}\n${rows.map((r) => `${r.case_no}: ${r.text} (${fmt(r.due_on, lang, "short")})`).join("\n")}` : t("No court order is past its date.");
  }
  if (nextHearing || asks(/hearings? (this|in the next) (week|7|seven)|this week|इस (हफ्ते|हफ़्ते|सप्ताह)/)) {
    const { rows } = await listCases(u, { tab: "week", size: 20 });
    return rows.length ? `${t("Hearings in the next 7 days:")}\n${rows.map((r) => `${fmt(r.next_hearing, lang, "short")}: ${r.case_no}, ${t(r.court)}`).join("\n")}` : t("No hearing is listed in the next 7 days.");
  }
  return null;
}

export async function ask(u: User, question: string, caseId: number | null, lang: Lang): Promise<AskResult> {
  const t = tr(lang);
  let c = caseId ? await getCase(u, caseId) : undefined;
  if (caseId && !c) throw new Error("Case not found");
  if (!c) {
    const no = question.match(/[A-Za-z]{2,8}\/\d+\/\d{4}/)?.[0];
    if (no) c = (await listCases(u, { q: no, size: 1 })).rows[0];
  }
  const visible = c ? [c.id, ...(c.linked_case_id && (await getCase(u, c.linked_case_id)) ? [c.linked_case_id] : [])] : (await listCases(u, { size: 100000 })).rows.map((r) => r.id);
  const pages = visible.length ? await all<PageRow>(`SELECT d.id doc, p.page, p.text, d.title, d.doc_date date, c.case_no, c.id case_id, c.subject, c.village FROM document_pages p JOIN documents d ON d.id = p.document_id JOIN cases c ON c.id = d.case_id WHERE c.id IN (${visible.join(",")}) ORDER BY d.doc_date DESC, p.page`) : [];
  const view = (rows: PageRow[]) => rows.map((p) => ({ doc: p.doc, page: p.page, title: p.title, date: p.date, case_no: p.case_no, excerpt: excerpt(question, p.text) }));

  if (aiEnabled()) {
    const chosen = c && pages.reduce((n, p) => n + p.text.length, 0) < 200_000 ? pages : rank(question, pages, 20);
    const cases = c ? [c] : (await Promise.all([...new Set(chosen.map((p) => p.case_id))].slice(0, 12).map((id) => getCase(u, id)))).filter((x) => !!x);
    const facts = cases.map((x) => `${x.case_no}: ${x.petitioner} v. ${x.respondent}; ${x.court}; department ${x.dept_name}; stage ${x.stage}; next hearing ${x.next_hearing ?? "none"}; earliest open direction due ${x.next_due ?? "none"}; reply ${x.reply_status}`).join("\n");
    try {
      const r = await askClaude(question, facts, chosen as Source[]);
      return { mode: "ai", answer: r.answer, sources: view(r.sources as unknown as PageRow[]) };
    } catch (e) {
      console.error("AI answer failed, using search:", e instanceof Error ? e.message : e);
    }
  }
  const direct = await fromRegister(u, question, c, lang);
  if (direct) return { mode: "register", answer: direct, sources: [] };
  const hits = rank(question, pages, 3, 0.5).filter((p, i) => i === 0 || terms(question).map(stem).some((x) => p.text.toLowerCase().includes(x)));
  // "What did the court order?" is answered with the recorded directions of that case, each with its order page.
  if (/\b(court|order|judge)\b.*\b(direct|say|said|order|decide)|\b(direct(ed|ions?)?|ordered)\b|(क्या|कौन).*(आदेश|निर्देश)|(आदेश|निर्देश).*क्या/.test(question.toLowerCase())) {
    const about = c ?? (hits[0] && (await getCase(u, hits[0].case_id)));
    const found = about ? await directionsOf(about.id) : [];
    if (about && found.length) {
      const src = found.flatMap((d) => { const p = pages.find((x) => x.doc === d.document_id && x.page === d.page); return p ? [{ doc: p.doc, page: p.page, title: p.title, date: p.date, case_no: p.case_no, excerpt: excerpt(d.text, p.text) }] : []; });
      const lines = found.map((d) => `${d.text}. ${d.done_on ? t("Completed {d}", { d: fmt(d.done_on, lang, "long") }) : t("Due {d}", { d: fmt(d.due_on, lang, "long") })}.`);
      return { mode: "register", answer: `${t("In {no} the court directed:", { no: about.case_no })}\n${lines.join("\n")}`, sources: src.filter((x, i) => src.findIndex((y) => y.doc === x.doc && y.page === x.page) === i) };
    }
  }
  return { mode: "search", answer: hits.length ? t("These passages match your question best.") : t("Nothing in the papers matches this question. Try the words used in the order."), sources: view(hits) };
}
