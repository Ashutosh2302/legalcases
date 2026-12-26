import { createClient, type Client, type InValue } from "@libsql/client";
import fs from "node:fs";
import path from "node:path";
import { SAMPLE_ORDERS } from "./sample-hi";
import { OFFICE, SAMPLES, sampleCases } from "./seed";

const DATA_DIR = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.DATA_DIR || "./data");
export const DEMO = process.env.DEMO_MODE === "true";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS departments (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, name_hi TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, name_hi TEXT NOT NULL DEFAULT '', username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('sdm','admin','officer')), designation TEXT NOT NULL DEFAULT '',
  department_id INTEGER REFERENCES departments(id), active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS cases (
  id INTEGER PRIMARY KEY, case_no TEXT NOT NULL UNIQUE COLLATE NOCASE, case_type TEXT NOT NULL, year INTEGER NOT NULL,
  petitioner TEXT NOT NULL, respondent TEXT NOT NULL, court TEXT NOT NULL, department_id INTEGER NOT NULL REFERENCES departments(id),
  village TEXT NOT NULL DEFAULT '', subject TEXT NOT NULL, land TEXT, filed_on TEXT NOT NULL, stage TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','disposed')), next_hearing TEXT,
  reply_status TEXT NOT NULL DEFAULT 'none' CHECK (reply_status IN ('none','pending','filed')), reply_due TEXT,
  officer TEXT NOT NULL DEFAULT '', advocate TEXT NOT NULL DEFAULT '', linked_case_id INTEGER REFERENCES cases(id),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS cases_hearing ON cases(next_hearing);
CREATE TABLE IF NOT EXISTS hearings (
  id INTEGER PRIMARY KEY, case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE, date TEXT NOT NULL, outcome TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '', next_date TEXT, user_id INTEGER REFERENCES users(id), created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY, case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE, kind TEXT NOT NULL, title TEXT NOT NULL,
  doc_date TEXT NOT NULL, file_name TEXT, stored_name TEXT, mime TEXT, page_count INTEGER NOT NULL DEFAULT 0,
  user_id INTEGER REFERENCES users(id), created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS document_pages (document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE, page INTEGER NOT NULL, text TEXT NOT NULL, PRIMARY KEY (document_id, page));
CREATE TABLE IF NOT EXISTS directions (
  id INTEGER PRIMARY KEY, case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE, text TEXT NOT NULL, responsible TEXT NOT NULL,
  due_on TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','done')), done_on TEXT, done_note TEXT,
  document_id INTEGER REFERENCES documents(id) ON DELETE SET NULL, page INTEGER, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS directions_case ON directions(case_id, status, due_on);
CREATE TABLE IF NOT EXISTS report_requests (
  id INTEGER PRIMARY KEY, case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE, direction_id INTEGER NOT NULL REFERENCES directions(id) ON DELETE CASCADE,
  note TEXT NOT NULL DEFAULT '', asked_by TEXT NOT NULL, asked_on TEXT NOT NULL, due_on TEXT NOT NULL,
  answer TEXT, expected_on TEXT, answered_by TEXT, answered_on TEXT);
CREATE INDEX IF NOT EXISTS report_direction ON report_requests(direction_id);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY, case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE, date TEXT NOT NULL, kind TEXT NOT NULL,
  title TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', document_id INTEGER REFERENCES documents(id) ON DELETE SET NULL,
  user_id INTEGER REFERENCES users(id), created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS recipients (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, designation TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '',
  department_id INTEGER REFERENCES departments(id), sms INTEGER NOT NULL DEFAULT 1, email_on INTEGER NOT NULL DEFAULT 1,
  whatsapp INTEGER NOT NULL DEFAULT 0, escalation INTEGER NOT NULL DEFAULT 0, digest INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY, dedupe TEXT NOT NULL UNIQUE, case_id INTEGER REFERENCES cases(id) ON DELETE CASCADE, kind TEXT NOT NULL,
  channel TEXT NOT NULL, recipient_id INTEGER REFERENCES recipients(id) ON DELETE SET NULL, recipient TEXT NOT NULL, message TEXT NOT NULL, message_en TEXT, message_hi TEXT,
  for_date TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS files (name TEXT PRIMARY KEY, data BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, user_id INTEGER, user_name TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, created_at TEXT NOT NULL);
`;

/** Early sample cases named two places that are now in Pichhor tehsil. Only the sample cases are changed, never one that was added. */
function sampleCorrections() {
  const swaps = [["Tehsildar, Pichhore", "Tehsildar, Dabra"], ["Pichhore", "Lohgarh"], ["Gijorra", "Barol"], ["Jaurasi", "Jorasi"], ["पिछोर", "डबरा"]];
  const fix = (column: string) => swaps.reduce((sql, [a, b]) => `REPLACE(${sql}, '${a}', '${b}')`, column);
  return ([
    ["cases", "id", ["village", "officer", "subject"]], ["directions", "case_id", ["text", "responsible", "done_note"]], ["events", "case_id", ["title", "detail"]],
    ["report_requests", "case_id", ["answered_by"]], ["alerts", "case_id", ["message"]],
  ] as [string, string, string[]][]).map(([table, id, columns]) => `UPDATE ${table} SET ${columns.map((x) => `${x} = ${fix(x)}`).join(", ")} WHERE ${id} <= ${SAMPLES}`)
    .concat(`UPDATE document_pages SET text = ${fix("text")} WHERE document_id IN (SELECT id FROM documents WHERE case_id <= ${SAMPLES} AND stored_name IS NULL)`,
      `UPDATE alerts SET message = ${fix("message")} WHERE kind = 'digest'`,
      // Hindi messages once carried the sample order in English.
      ...Object.entries(SAMPLE_ORDERS).map(([en, hi]) => `UPDATE alerts SET message = REPLACE(message, '${en}.', '${hi}।') WHERE case_id <= ${SAMPLES} AND message GLOB '*[ऀ-ॿ]*'`));
}

const DEPARTMENTS: [string, string][] = [
  ["Revenue", "राजस्व"], ["Nagar Palika", "नगर पालिका"], ["Public Works", "लोक निर्माण"],
  ["Panchayat and Rural Development", "पंचायत एवं ग्रामीण विकास"], ["Water Resources", "जल संसाधन"],
  ["School Education", "स्कूल शिक्षा"], ["Food and Civil Supplies", "खाद्य एवं नागरिक आपूर्ति"],
];

/** Raise this when SCHEMA changes, so a running installation is brought up to date once. */
const VERSION = "5";
export interface Stmt { sql: string; args?: Record<string, unknown> | unknown[] }

const g = globalThis as unknown as { __ccmsDb?: Promise<Client> };
/** The hosted database when its address is set, otherwise one file on this computer. */
export function db(): Promise<Client> {
  return (g.__ccmsDb ??= open().catch((e) => { g.__ccmsDb = undefined; throw e; }));
}
async function open(): Promise<Client> {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url && process.env.VERCEL) throw new Error("No database is connected. Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.");
  if (!url) fs.mkdirSync(DATA_DIR, { recursive: true });
  const c = createClient(url ? { url, authToken: process.env.TURSO_AUTH_TOKEN } : { url: `file:${path.join(/* turbopackIgnore: true */ DATA_DIR, "ccms.db")}` });
  // The settings table does not exist in a new database.
  const version = await c.execute("SELECT value FROM settings WHERE key = 'schema'").then((r) => r.rows[0]?.value, () => null);
  const used = async () => (await c.execute("SELECT 1 FROM users UNION ALL SELECT 1 FROM cases LIMIT 1")).rows.length > 0;
  // Demo mode may be turned on after the tables were made, so an empty database is still filled then.
  if (version === VERSION && (!DEMO || (await used()))) return c;
  await c.executeMultiple(SCHEMA);
  // Databases made before the morning summary existed get its column here.
  if (!(await c.execute("SELECT 1 FROM pragma_table_info('recipients') WHERE name = 'digest'")).rows.length) await c.execute("ALTER TABLE recipients ADD COLUMN digest INTEGER NOT NULL DEFAULT 0");
  // Messages prepared before both languages were kept have only the one that was chosen.
  for (const x of ["message_en", "message_hi"]) if (!(await c.execute(`SELECT 1 FROM pragma_table_info('alerts') WHERE name = '${x}'`)).rows.length) await c.execute(`ALTER TABLE alerts ADD COLUMN ${x} TEXT`);
  // The demonstration once had three accounts to choose from; the full-access one now stands for the whole office.
  if (DEMO) await c.execute({ sql: "UPDATE users SET name = ?, name_hi = ?, designation = ? WHERE username = 'admin' AND name = 'Reader, SDM Court'", args: OFFICE });
  if (DEMO) await c.batch(sampleCorrections(), "write");
  await c.batch([
    ...DEPARTMENTS.map((args) => ({ sql: "INSERT OR IGNORE INTO departments (name, name_hi) VALUES (?, ?)", args })),
    ...[["officer_scope", "own"], ["reminder_days", "7"], ["message_lang", "hi"]].map((args) => ({ sql: "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", args })),
  ], "write");
  // Only an empty database is ever filled with sample cases. Two servers starting together cannot both fill it.
  if (DEMO && !(await used())) {
    const deps = (await c.execute("SELECT id, name FROM departments")).rows as unknown as { id: number; name: string }[];
    try { await c.batch(sampleCases(deps).map(bind), "write"); } catch (e) { if (!(await used())) throw e; }
  }
  await c.execute({ sql: "INSERT INTO settings (key, value) VALUES ('schema', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", args: [VERSION] });
  return c;
}

/** Passes on only the values a statement names. */
function bind({ sql, args = {} }: Stmt): { sql: string; args: InValue[] | Record<string, InValue> } {
  if (Array.isArray(args)) return { sql, args: args as InValue[] };
  const names = new Set([...sql.matchAll(/@(\w+)/g)].map((m) => m[1]));
  return { sql, args: Object.fromEntries(Object.entries(args).filter(([k]) => names.has(k))) as Record<string, InValue> };
}
export async function all<T>(sql: string, args: Record<string, unknown> = {}): Promise<T[]> {
  return (await (await db()).execute(bind({ sql, args }))).rows.map((r) => ({ ...r })) as T[];
}
export async function one<T>(sql: string, args: Record<string, unknown> = {}): Promise<T | undefined> {
  return (await all<T>(sql, args))[0];
}
const result = (r: { rowsAffected: number; lastInsertRowid?: bigint }) => ({ changes: r.rowsAffected, id: Number(r.lastInsertRowid ?? 0) });
export async function run(sql: string, args: Record<string, unknown> = {}) {
  return result(await (await db()).execute(bind({ sql, args })));
}
/** Saves every statement together, or none of them. */
export async function save(list: Stmt[]) {
  return (await (await db()).batch(list.map(bind), "write")).map(result);
}
export const now = () => new Date().toISOString();
export async function setting(key: string): Promise<string> {
  return (await one<{ value: string }>("SELECT value FROM settings WHERE key = @key", { key }))?.value ?? "";
}
