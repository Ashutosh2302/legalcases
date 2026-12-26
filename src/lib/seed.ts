import type { Stmt } from "./db";
import { addDays, courtDay, fmt, today, weekday } from "./dates";
import { hashPassword } from "./password";

/**
 * Fictional cases for demonstrations. Dates are worked out from the day the data is loaded,
 * so "this week" always has hearings in it. No real person, land or case is described.
 */

type Dept = "Revenue" | "Nagar Palika" | "Public Works" | "Panchayat and Rural Development" | "Water Resources" | "School Education" | "Food and Civil Supplies";
interface SeedCase {
  no: string; type: string; year: number; pet: string; res: string; court: string; dept: Dept; village: string; subject: string; land?: string;
  filed: string; stage: string; next: string | null; reply: "none" | "pending" | "filed"; replyDue?: string; officer: string; advocate: string;
  status?: "pending" | "disposed";
}
const HC = "High Court, Gwalior", CC = "Civil Court, Dabra", COM = "Commissioner, Gwalior", BOR = "Board of Revenue, Gwalior", DC = "District Court, Gwalior";
const DONE = ["Decide the pending application by a speaking order", "Place the original record before the court", "Submit the inquiry report to the court", "Release the pending payment"];
const OFFICER: Record<Dept, string> = {
  Revenue: "Tehsildar, Dabra", "Nagar Palika": "Chief Municipal Officer", "Public Works": "Sub-Divisional Officer, PWD",
  "Panchayat and Rural Development": "CEO, Janpad Panchayat", "Water Resources": "Sub-Divisional Officer, Water Resources",
  "School Education": "Block Education Officer", "Food and Civil Supplies": "Junior Supply Officer",
};
const advocateFor = (court: string) => (court === HC ? "Government Advocate office, Gwalior" : court === CC || court === DC ? "Government Pleader, Dabra" : "Department representative");

const REST: Record<Dept, [string, string, string, string, string][]> = {
  Revenue: [
    ["WP", HC, "Mahesh Sharma", "Bilaua", "Mutation order challenged for want of notice"],
    ["APPEAL", COM, "Suresh Rawat", "Tekanpur", "Appeal against the demarcation report"],
    ["RCSA", CC, "Kailash Narayan", "Dabra", "Suit for declaration of title over agricultural land"],
    ["WP", HC, "Rekha Bai", "Chhimak", "Crop loss relief not paid after hailstorm"],
    ["REVISION", BOR, "Omprakash Gupta", "Lohgarh", "Revision against partition of joint holding"],
    ["WP", HC, "Imran Khan", "Jorasi", "Removal of encroachment from a public path"],
    ["SA", HC, "Ramkali", "Barol", "Second appeal on possession of ancestral land"],
    ["APPEAL", COM, "Brijmohan Yadav", "Samudan", "Appeal against the penalty for unlawful sand mining"],
    ["RCSA", CC, "Geeta Devi", "Bilaua", "Injunction against removal from government land"],
    ["WP", HC, "Harish Chandra", "Dabra", "Delay in issue of a caste certificate"],
    ["WP", HC, "Santosh Kushwah", "Tekanpur", "Correction of the area shown in the Khatauni"],
    ["REVISION", BOR, "Vijay Singh", "Chhimak", "Revision on diversion of land use"],
    ["WP", HC, "Shanti Bai", "Lohgarh", "Lease granted to a landless family cancelled"],
    ["RCSA", CC, "Naresh Agrawal", "Dabra", "Boundary dispute with a government plot"],
  ],
  "Nagar Palika": [
    ["RCSA", CC, "Anil Jain", "Dabra", "Suit against the notice to remove a shop extension"],
    ["WP", HC, "Dabra Vyapar Sangh", "Dabra", "Market fee revision challenged"],
    ["WP", HC, "Meena Soni", "Dabra", "Building permission refused"],
    ["RCSA", CC, "Pappu Rathore", "Dabra", "Recovery of dues for road repair work"],
    ["WP", HC, "Sunita Verma", "Dabra", "Regularisation of a daily-wage employee"],
    ["WP", HC, "Ashok Batham", "Dabra", "Drainage water entering private land"],
  ],
  "Public Works": [
    ["WP", HC, "Lokendra Singh", "Tekanpur", "Compensation for trees felled for road widening"],
    ["RCSA", CC, "Shree Construction", "Dabra", "Final bill for a culvert not paid"],
    ["WP", HC, "Rajendra Tomar", "Jorasi", "Land used for a road without acquisition"],
    ["RCSA", DC, "Bharat Traders", "Dabra", "Refund of security deposit"],
    ["WP", HC, "Munni Devi", "Bilaua", "Access to a house blocked by a new road level"],
  ],
  "Panchayat and Rural Development": [
    ["WP", HC, "Ramdas Prajapati", "Barol", "Name left out of the housing scheme list"],
    ["WP", HC, "Savitri Bai", "Samudan", "Removal from the post of Sarpanch"],
    ["APPEAL", COM, "Jagdish Parihar", "Chhimak", "Recovery ordered for unfinished panchayat work"],
    ["RCSA", CC, "Balram Pal", "Jorasi", "Community hall built on disputed land"],
  ],
  "Water Resources": [
    ["WP", HC, "Kisan Samiti Chhimak", "Chhimak", "Canal water not reaching tail-end farms"],
    ["RCSA", CC, "Dinesh Kirar", "Bilaua", "Damage to crops from a canal breach"],
    ["WP", HC, "Pooran Singh", "Lohgarh", "Irrigation dues demanded for a dry year"],
  ],
  "School Education": [
    ["WP", HC, "Alka Srivastava", "Dabra", "Transfer order challenged by a teacher"],
    ["WP", HC, "Mohan Lal Kori", "Tekanpur", "Arrears of guest teacher honorarium"],
    ["RCSA", CC, "Gyan Mandir Samiti", "Dabra", "Ownership of a school playground"],
  ],
  "Food and Civil Supplies": [
    ["WP", HC, "Radha Mahila Samuh", "Samudan", "Fair price shop allotment cancelled"],
    ["APPEAL", COM, "Kamal Kishore", "Barol", "Appeal against suspension of a ration dealer licence"],
  ],
};

/** Collects the statements to save. Row numbers can be known ahead because the tables are empty. */
function recorder() {
  const list: Stmt[] = [], last: Record<string, number> = {};
  const prepare = (sql: string) => {
    const table = sql.match(/^INSERT INTO (\w+)/)?.[1] ?? "";
    return { run: (...args: unknown[]) => {
      const named = args.length === 1 && typeof args[0] === "object" && args[0] !== null;
      list.push({ sql, args: named ? (args[0] as Record<string, unknown>) : args });
      return { lastInsertRowid: (last[table] = (last[table] ?? 0) + 1) };
    } };
  };
  return { list, prepare };
}

/** How many sample cases there are. They take the first numbers. */
export const SAMPLES = 74;
/** The account the demonstration opens with. */
export const OFFICE = ["SDM office, Dabra", "एसडीएम कार्यालय, डबरा", "Full access"];

export function sampleCases(departments: { id: number; name: string }[], password = process.env.DEMO_PASSWORD || "dabra-demo-2026"): Stmt[] {
  const d = recorder();
  const T = today();
  const at = new Date().toISOString();
  const dep = Object.fromEntries(departments.map((r) => [r.name, r.id])) as Record<Dept, number>;
  const L = (iso: string) => fmt(iso, "en", "long");

  const insUser = d.prepare("INSERT INTO users (name, name_hi, username, password_hash, role, designation, department_id) VALUES (?,?,?,?,?,?,?)");
  const hash = hashPassword(password);
  const insCase = d.prepare(`INSERT INTO cases (case_no, case_type, year, petitioner, respondent, court, department_id, village, subject, land, filed_on, stage, status, next_hearing, reply_status, reply_due, officer, advocate, created_at, updated_at)
    VALUES (@no,@type,@year,@pet,@res,@court,@dept,@village,@subject,@land,@filed,@stage,@status,@next,@reply,@replyDue,@officer,@advocate,@created,@created)`);
  const insDoc = d.prepare("INSERT INTO documents (case_id, kind, title, doc_date, page_count, created_at) VALUES (?,?,?,?,?,?)");
  const insPage = d.prepare("INSERT INTO document_pages (document_id, page, text) VALUES (?,?,?)");
  const insDir = d.prepare("INSERT INTO directions (case_id, text, responsible, due_on, status, done_on, done_note, document_id, page, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)");
  const insEvent = d.prepare("INSERT INTO events (case_id, date, kind, title, detail, document_id, created_at) VALUES (?,?,?,?,?,?,?)");
  const insHear = d.prepare("INSERT INTO hearings (case_id, date, outcome, note, next_date, created_at) VALUES (?,?,?,?,?,?)");

  {
    insUser.run("SDM, Dabra", "एसडीएम, डबरा", "sdm", hash, "sdm", "Sub-Divisional Magistrate", null);
    insUser.run(OFFICE[0], OFFICE[1], "admin", hash, "admin", OFFICE[2], null);
    d.prepare("INSERT INTO settings (key, value) VALUES ('sample_day', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(T);
    insUser.run("Officer, Nagar Palika", "अधिकारी, नगर पालिका", "officer", hash, "officer", "Department officer", dep["Nagar Palika"]);

    const doc = (c: number, kind: string, title: string, date: string, pages: string[]) => {
      const id = Number(insDoc.run(c, kind, title, date, pages.length, at).lastInsertRowid);
      pages.forEach((p, i) => insPage.run(id, i + 1, p));
      return id;
    };
    const event = (c: number, date: string, kind: string, title: string, detail: string, docId: number | null = null) => insEvent.run(c, date, kind, title, detail, docId, at);
    const direction = (c: number, text: string, who: string, due: string, docId: number | null, page: number | null, done?: [string, string]) =>
      insDir.run(c, text, who, due, done ? "done" : "open", done?.[0] ?? null, done?.[1] ?? null, docId, page, at);
    const add = (c: SeedCase) => Number(insCase.run({
      no: c.no, type: c.type, year: c.year, pet: c.pet, res: c.res, court: c.court, dept: dep[c.dept], village: c.village, subject: c.subject, land: c.land ?? null,
      filed: c.filed, stage: c.stage, status: c.status ?? "pending", next: c.next, reply: c.reply, replyDue: c.replyDue ?? null, officer: c.officer, advocate: c.advocate,
      created: `${c.filed}T05:30:00.000Z`,
    }).lastInsertRowid);
    // Court and office dates never fall on a weekend. Case numbers carry the year the case was filed.
    const ago = (n: number) => { const x = addDays(T, -n), w = weekday(x); return w === 0 ? addDays(x, -2) : w === 6 ? addDays(x, -1) : x; };
    const yr = (n: number) => Number(ago(n).slice(0, 4));

    // ---------------------------------------------------------------- the case the demonstration opens
    const old = add({ no: `WP/14410/${yr(478)}`, type: "WP", year: yr(478), pet: "Ramsewak Baghel", res: "State of M.P. and others", court: HC, dept: "Revenue", village: "Lohgarh", subject: "Name removed from the revenue record without notice", land: "Khasra 214/2, 0.84 ha", filed: ago(478), stage: "Disposed", status: "disposed", next: null, reply: "filed", officer: "Tehsildar, Dabra", advocate: advocateFor(HC) });
    const oldReply = doc(old, "reply", "Reply of the State", ago(327), [
      `REPLY ON BEHALF OF THE RESPONDENTS\n\nThe petitioner's father was recorded as Bhumiswami of Khasra 214/2, area 0.84 hectare, village Lohgarh, in the Khatauni for 2014 to 2019.`,
      `The Tehsildar's report shows that the entry was altered while the record was being computerised. No mutation case number is available for the change.\n\nThe respondents will carry out any correction that this Hon'ble Court directs.`,
    ]);
    const oldOrder = doc(old, "order", "Final order", ago(101), [
      `Heard learned counsel for the parties.\n\nThe petitioner is aggrieved by the removal of his name from the revenue record for Khasra 214/2, area 0.84 hectare, situated at village Lohgarh, Tehsil Dabra.`,
      `The report of the Tehsildar records that the entry was altered during computerisation and that no mutation case was registered. No notice was given to the petitioner before the change.`,
      `In view of the above, the petition is allowed.\n\nThe Tehsildar, Dabra shall correct the entry for Khasra 214/2 and restore the name of the petitioner within 60 days from the date of receipt of a certified copy of this order.\n\nThe Tehsildar shall issue the updated Khatauni to the petitioner after the correction.`,
      `The petition stands disposed of. No order as to costs.`,
    ]);
    event(old, ago(478), "filed", "Petition filed", "Petitioner says his name was removed from Khasra 214/2 without notice.");
    event(old, ago(327), "reply", "Reply filed by the State", "Tehsildar's report annexed with the earlier Khatauni.", oldReply);
    event(old, ago(101), "order", "Petition allowed", "Court directs correction of the revenue record within 60 days.", oldOrder);

    const c1Next = courtDay(T, 1);
    const c1 = add({ no: `CONC/1184/${yr(37)}`, type: "CONC", year: yr(37), pet: "Ramsewak Baghel", res: "State of M.P. and others", court: HC, dept: "Revenue", village: "Lohgarh", subject: `Order in WP/14410/${yr(478)} not carried out`, land: "Khasra 214/2, 0.84 ha", filed: ago(37), stage: "Compliance", next: c1Next, reply: "none", officer: "Tehsildar, Dabra", advocate: advocateFor(HC) });
    d.prepare("UPDATE cases SET linked_case_id = ? WHERE id = ?").run(old, c1);
    const c1Pet = doc(c1, "petition", "Contempt petition", ago(37), [
      `CONTEMPT PETITION\n\nThis petition is filed for deliberate non-compliance with the order dated ${L(ago(101))} passed in WP/14410/${yr(478)}.`,
      `A certified copy of the order was handed to the office of the Tehsildar on ${L(ago(97))}. The period of 60 days has passed. The name of the petitioner has not been restored in Khasra 214/2.`,
    ]);
    const c1Order = doc(c1, "order", "Contempt notice", ago(18), [
      `Issue notice to the respondents.\n\nLearned Government Advocate accepts notice and seeks time.\n\nThe Tehsildar, Dabra shall correct the entry for Khasra 214/2 and issue the updated Khatauni on or before ${L(ago(8))}. A compliance affidavit shall be filed through the Government Advocate by the next date.`,
      `If the order is not complied with, the Tehsildar, Dabra shall remain present before this Court on the next date.\n\nList on ${L(c1Next)}.`,
    ]);
    direction(c1, "Correct the entry for Khasra 214/2 and issue the updated Khatauni", "Tehsildar, Dabra", ago(8), c1Order, 1);
    direction(c1, "File the compliance affidavit through the Government Advocate", "Tehsildar, Dabra", c1Next, c1Order, 1);
    direction(c1, "Send the certified order copy to the Tehsildar, Dabra", "Reader, SDM Court", ago(16), c1Order, 1, [ago(16), "Sent by hand and by email"]);
    event(c1, ago(37), "filed", "Contempt petition filed", `Petitioner says the order in WP/14410/${yr(478)} has not been carried out.`, c1Pet);
    event(c1, ago(18), "order", "Contempt notice issued", `Court asks for the entry to be corrected by ${L(ago(8))} and lists the case for ${L(c1Next)}.`, c1Order);
    event(c1, ago(16), "done", "Direction completed", "Send the certified order copy to the Tehsildar, Dabra");
    insHear.run(c1, ago(18), "adjourned", "Contempt notice issued", c1Next, at);

    // ---------------------------------------------------------------- other cases that need attention
    const c2 = add({ no: `WP/20417/${yr(402)}`, type: "WP", year: yr(402), pet: "Rakesh Kumar Gupta", res: "Nagar Palika Parishad, Dabra", court: HC, dept: "Nagar Palika", village: "Dabra", subject: "Allotment of a municipal shop", filed: ago(402), stage: "Compliance", next: null, reply: "filed", officer: OFFICER["Nagar Palika"], advocate: advocateFor(HC) });
    const c2o = doc(c2, "order", "Final order", ago(35), [
      `The petitioner applied for allotment of a shop in the municipal complex at Dabra. His representation has not been decided.`,
      `The petition is disposed of with a direction to the Chief Municipal Officer to decide the representation of the petitioner by a speaking order within 30 days.\n\nThe decision shall be communicated to the petitioner.`,
    ]);
    direction(c2, "Decide the representation on shop allotment by a speaking order", "Chief Municipal Officer", addDays(ago(35), 30), c2o, 2);
    event(c2, ago(402), "filed", "Petition filed", "Petitioner seeks a decision on his application for a municipal shop.");
    event(c2, ago(190), "reply", "Reply filed by the Nagar Palika", "Allotment rules and the vacancy list annexed.");
    event(c2, ago(35), "order", "Petition disposed of with a direction", "Representation to be decided by a speaking order within 30 days.", c2o);

    const c3Next = courtDay(T, 3);
    const c3 = add({ no: `WP/8862/${yr(236)}`, type: "WP", year: yr(236), pet: "Devendra Rawat", res: "Public Works Department and others", court: HC, dept: "Public Works", village: "Bilaua", subject: "Compensation for land taken for the Bilaua bypass", land: "Khasra 88/1, 0.31 ha", filed: ago(236), stage: "Compliance", next: c3Next, reply: "filed", officer: OFFICER["Public Works"], advocate: advocateFor(HC) });
    const c3o = doc(c3, "order", "Interim order", ago(32), [
      `It is not disputed that 0.31 hectare of Khasra 88/1 at village Bilaua was used for the bypass. The award was passed but the amount has not been paid.`,
      `The respondents shall pay the compensation fixed in the award to the petitioner within 30 days and file proof of payment.\n\nList on ${L(c3Next)}.`,
    ]);
    const c3d = Number(direction(c3, "Pay compensation for land taken for the Bilaua bypass", "Sub-Divisional Officer, PWD", addDays(ago(32), 30), c3o, 2).lastInsertRowid);
    const c3By = courtDay(T, 2), c3Report = "The payment order was sent to the treasury. The amount will reach the petitioner's account before the hearing.";
    d.prepare("INSERT INTO report_requests (case_id, direction_id, asked_by, asked_on, due_on, answer, expected_on, answered_by, answered_on) VALUES (?,?,?,?,?,?,?,?,?)").run(c3, c3d, "SDM, Dabra", ago(1), ago(0), c3Report, c3By, "Sub-Divisional Officer, PWD", ago(1));
    event(c3, ago(236), "filed", "Petition filed", "Petitioner seeks payment for 0.31 hectare used for the bypass.");
    event(c3, ago(120), "reply", "Reply filed by PWD", "Department accepts that the award amount is unpaid.");
    event(c3, ago(32), "order", "Court directs payment", "Compensation to be paid within 30 days, with proof on record.", c3o);
    event(c3, ago(1), "instruction", "Report asked for", "Pay compensation for land taken for the Bilaua bypass.");
    event(c3, ago(1), "report", "Report from the department", `${c3Report} Expected to be completed by ${L(c3By)}.`);
    insHear.run(c3, ago(32), "adjourned", "Payment directed within 30 days", c3Next, at);

    const simple = (c: SeedCase, orderText: string, steps: [number, string, string, string][]) => {
      const id = add(c);
      const o = doc(id, "order", "Order on notice", ago(Math.min(...steps.map((s) => s[0]))), [orderText]);
      steps.forEach(([n, kind, title, detail], i) => event(id, ago(n), kind, title, detail, i === steps.length - 1 ? o : null));
      return { id, o };
    };
    const s1 = courtDay(T, 1), s2 = courtDay(T, 2), s4 = courtDay(T, 4), s5 = courtDay(T, 5);
    simple({ no: `WP/19330/${yr(140)}`, type: "WP", year: yr(140), pet: "Kamla Devi", res: "Water Resources Department", court: HC, dept: "Water Resources", village: "Chhimak", subject: "Seepage from the canal damaging farm land", land: "Khasra 41/3, 0.52 ha", filed: ago(140), stage: "Arguments", next: s1, reply: "filed", officer: OFFICER["Water Resources"], advocate: advocateFor(HC) },
      `The reply of the respondents is on record. A joint inspection report is also placed on record.\n\nList for final hearing on ${L(s1)}.`,
      [[140, "filed", "Petition filed", "Petitioner says canal seepage has damaged 0.52 hectare."], [61, "reply", "Reply filed", "Joint inspection report annexed."], [24, "order", "Listed for final hearing", "Reply and inspection report are on record."]]);
    simple({ no: `RCSA/112/${yr(390)}`, type: "RCSA", year: yr(390), pet: "Mohammad Salim", res: "Nagar Palika Parishad, Dabra", court: CC, dept: "Nagar Palika", village: "Dabra", subject: "Removal of a temporary shop near the bus stand", filed: ago(390), stage: "Reply", next: s2, reply: "pending", replyDue: s1, officer: OFFICER["Nagar Palika"], advocate: advocateFor(CC) },
      `The defendant seeks one more opportunity to file the written statement.\n\nLast opportunity is granted. The written statement shall be filed before ${L(s2)}.`,
      [[390, "filed", "Suit filed", "Plaintiff seeks an injunction against removal."], [44, "adjourned", "Time given for written statement", "Defendant asked for more time."], [15, "order", "Last opportunity to file the written statement", `To be filed before ${L(s2)}.`]]);
    simple({ no: `WP/22051/${yr(52)}`, type: "WP", year: yr(52), pet: "Harnam Singh", res: "State of M.P. and others", court: HC, dept: "Revenue", village: "Bilaua", subject: "Demolition notice for a house on recorded abadi land", land: "Khasra 12/6, 0.05 ha", filed: ago(52), stage: "Reply", next: c3Next, reply: "pending", replyDue: s2, officer: OFFICER.Revenue, advocate: advocateFor(HC) },
      `Issue notice. The respondents shall file a reply within 3 weeks.\n\nNo coercive step shall be taken against the petitioner until the next date.\n\nList on ${L(c3Next)}.`,
      [[52, "filed", "Petition filed", "Petitioner challenges a demolition notice."], [21, "order", "Notice issued with interim protection", "Reply to be filed. No coercive step until the next date."]]);
    simple({ no: `APPEAL/146/${yr(96)}`, type: "APPEAL", year: yr(96), pet: "Gulab Kushwah", res: "Tehsildar, Dabra", court: COM, dept: "Revenue", village: "Tekanpur", subject: "Appeal against the mutation order", land: "Khasra 305, 1.10 ha", filed: ago(96), stage: "Arguments", next: s4, reply: "filed", officer: OFFICER.Revenue, advocate: advocateFor(COM) },
      `The record of the lower court has been received. Fixed for arguments on ${L(s4)}.`,
      [[96, "filed", "Appeal filed", "Appellant challenges the mutation order."], [30, "order", "Record received", "Case fixed for arguments."]]);
    simple({ no: `RCSA/78/${yr(210)}`, type: "RCSA", year: yr(210), pet: "Lakhan Lal", res: "Gram Panchayat, Samudan", court: CC, dept: "Panchayat and Rural Development", village: "Samudan", subject: "Boundary of the panchayat building plot", filed: ago(210), stage: "Arguments", next: s5, reply: "filed", officer: OFFICER["Panchayat and Rural Development"], advocate: advocateFor(CC) },
      `Issues are framed. The plaintiff's witness is present and examined. Fixed for the defendant's evidence on ${L(s5)}.`,
      [[210, "filed", "Suit filed", "Plaintiff disputes the boundary of the plot."], [130, "reply", "Written statement filed", "Panchayat resolution and site map annexed."], [28, "order", "Plaintiff's evidence recorded", "Fixed for the defendant's evidence."]]);
    const s6 = courtDay(T, 6), s7 = courtDay(T, 7);
    simple({ no: `WP/23317/${yr(41)}`, type: "WP", year: yr(41), pet: "Sushila Verma", res: "State of M.P. and others", court: HC, dept: "School Education", village: "Dabra", subject: "Pension arrears of a retired teacher", filed: ago(41), stage: "Reply", next: s6, reply: "pending", replyDue: s5, officer: OFFICER["School Education"], advocate: advocateFor(HC) },
      `Issue notice. The respondents shall file a reply with the service record.\n\nList on ${L(s6)}.`,
      [[41, "filed", "Petition filed", "Petitioner seeks pension arrears."], [19, "order", "Notice issued", "Reply to be filed with the service record."]]);
    simple({ no: `WA/902/${yr(160)}`, type: "WA", year: yr(160), pet: "State of M.P.", res: "Munna Lal", court: HC, dept: "Revenue", village: "Jorasi", subject: "Appeal by the State on restoration of a lease", land: "Khasra 77, 2.00 ha", filed: ago(160), stage: "Arguments", next: s6, reply: "none", officer: OFFICER.Revenue, advocate: advocateFor(HC) },
      `The appeal is admitted. The respondent has appeared through counsel.\n\nList for hearing on ${L(s6)}.`,
      [[160, "filed", "Appeal filed by the State", "State challenges the order restoring the lease."], [40, "order", "Appeal admitted", "Listed for hearing."]]);
    simple({ no: `SA/311/${yr(800)}`, type: "SA", year: yr(800), pet: "Bhagwan Das", res: "State of M.P.", court: HC, dept: "Revenue", village: "Barol", subject: "Title over land recorded as government land", land: "Khasra 19/2, 1.42 ha", filed: ago(800), stage: "Arguments", next: s7, reply: "filed", officer: OFFICER.Revenue, advocate: advocateFor(HC) },
      `Counsel for the appellant seeks a short adjournment. Granted.\n\nList on ${L(s7)}.`,
      [[800, "filed", "Second appeal filed", "Appellant claims title over 1.42 hectare."], [600, "reply", "Reply filed by the State", "Old settlement record annexed."], [25, "order", "Adjourned", "Appellant's counsel asked for time."]]);

    // ---------------------------------------------------------------- the rest of the register
    // Which of the remaining cases still need a reply or a compliance step, by department.
    const need: Partial<Record<Dept, Record<number, "reply" | "soon" | "later">>> = {
      Revenue: { 0: "reply", 3: "soon", 4: "later" },
      "Nagar Palika": { 2: "later" },
      "Panchayat and Rural Development": { 0: "reply", 1: "soon" },
      "Water Resources": { 0: "reply" },
      "School Education": { 1: "later" },
    };
    let n = 0;
    for (const dept of Object.keys(REST) as Dept[]) {
      REST[dept].forEach(([type, court, pet, village, subject], i) => {
        n++;
        const w = need[dept]?.[i];
        const next = courtDay(T, 7 + ((n * 7) % 34));
        const filedAgo = n % 7 === 0 ? 6 + n / 2 : 70 + ((n * 53) % 640);
        const filed = ago(Math.round(filedAgo));
        const year = Number(filed.slice(0, 4));
        const orderAgo = Math.min(14 + (n % 20), Math.round(filedAgo) - 3);
        const res = dept === "Nagar Palika" ? "Nagar Palika Parishad, Dabra" : type === "WP" || type === "SA" ? "State of M.P. and others" : type === "APPEAL" || type === "REVISION" ? OFFICER[dept] : "State of M.P.";
        const stage = w === "reply" ? "Reply" : w ? "Compliance" : ["Notice", "Arguments", "Arguments", "Order reserved"][n % 4];
        const id = add({ no: `${type}/${1000 + ((n * 1373) % 8900)}/${year}`, type, year, pet, res, court, dept, village, subject, filed, stage, next, reply: w === "reply" ? "pending" : stage === "Notice" ? "none" : "filed", replyDue: w === "reply" ? addDays(next, -2) : undefined, officer: OFFICER[dept], advocate: advocateFor(court) });
        const text = w === "soon" ? "Submit the inquiry report to the court" : w === "later" ? "Place the original record before the court" : "";
        const due = w === "soon" ? addDays(T, 4 + (i % 2)) : addDays(T, 16 + i);
        const o = doc(id, "order", "Last order", ago(orderAgo), [
          `${text ? `The respondents are directed as follows. ${OFFICER[dept]} shall ${text[0].toLowerCase()}${text.slice(1)} on or before ${L(due)}.\n\n` : w === "reply" ? "The respondents have not filed a reply. Further time is granted.\n\n" : "Heard in part.\n\n"}List on ${L(next)}.`,
        ]);
        if (text) direction(id, text, OFFICER[dept], due, o, 1);
        event(id, filed, "filed", type === "RCSA" ? "Suit filed" : type === "APPEAL" ? "Appeal filed" : "Petition filed", subject);
        event(id, ago(orderAgo), "order", text ? "Direction given" : w === "reply" ? "More time given for reply" : "Adjourned", `Next date ${L(next)}.`, o);
        insHear.run(id, ago(orderAgo), "adjourned", "", next, at);
      });
    }

    // ---------------------------------------------------------------- decided cases, kept for reference
    const depts = Object.keys(REST) as Dept[];
    const names = ["Pyarelal", "Leela Bai", "Gopal Das", "Rafiq Mohammad", "Asha Tiwari", "Narayan Singh", "Kusum Lata", "Deepak Mishra", "Jagat Singh", "Mamta Yadav", "Bhagirath", "Rajkumar Soni", "Vimla Devi"];
    for (let i = 0; i < 25; i++) {
      const dept = depts[(i * 3) % depts.length];
      const src = REST[dept][(i + 1) % REST[dept].length];
      const filed = ago(420 + i * 19);
      const decided = ago(12 + i * 13);
      const id = add({ no: `${src[0]}/${2100 + i * 271}/${filed.slice(0, 4)}`, type: src[0], year: Number(filed.slice(0, 4)), pet: names[i % names.length], res: "State of M.P. and others", court: src[1], dept, village: src[3], subject: src[4], filed, stage: "Disposed", status: "disposed", next: null, reply: "filed", officer: OFFICER[dept], advocate: advocateFor(src[1]) });
      event(id, filed, "filed", "Case filed", src[4]);
      event(id, decided, "disposed", "Case disposed of", i % 3 ? "Disposed of. Order complied with." : i % 2 ? "Petition dismissed." : "Decided in favour of the State.");
      insHear.run(id, decided, "disposed", "", null, at);
      // Directions carried out before the case was closed: most on time, some late.
      if (i % 3 !== 0) {
        for (const j of [0, 1]) {
          const doneOn = j ? ago(18 + i * 13) : decided, late = (i + j) % 4 === 1;
          direction(id, DONE[(i + j) % DONE.length], OFFICER[dept], addDays(doneOn, late ? -(3 + (i % 6)) : 2 + (i % 8)), null, null, [doneOn, j ? "Sent to the court with a covering letter" : "Compliance report filed"]);
        }
      }
    }

    // ---------------------------------------------------------------- who gets messages (555 numbers and example addresses only)
    const rec = d.prepare("INSERT INTO recipients (name, designation, phone, email, department_id, sms, email_on, whatsapp, escalation, digest) VALUES (?,?,?,?,?,?,?,?,?,?)");
    rec.run("SDM, Dabra", "Sub-Divisional Magistrate", "00000 00001", "sdm@example.com", null, 0, 1, 1, 1, 1);
    rec.run("Collector office, Gwalior", "Escalation contact", "00000 00002", "collector-office@example.com", null, 0, 1, 0, 1, 0);
    rec.run("Tehsildar, Dabra", "Officer in charge", "00000 00003", "tehsildar@example.com", dep.Revenue, 1, 1, 0, 0, 0);
    rec.run("Chief Municipal Officer", "Officer in charge", "00000 00004", "cmo@example.com", dep["Nagar Palika"], 1, 1, 0, 0, 0);
    rec.run("Sub-Divisional Officer, PWD", "Officer in charge", "00000 00005", "pwd@example.com", dep["Public Works"], 1, 1, 0, 0, 0);
    rec.run("CEO, Janpad Panchayat", "Officer in charge", "00000 00006", "janpad@example.com", dep["Panchayat and Rural Development"], 1, 0, 0, 0, 0);
    rec.run("Sub-Divisional Officer, Water Resources", "Officer in charge", "00000 00007", "water@example.com", dep["Water Resources"], 1, 0, 0, 0, 0);
  }
  return d.list;
}

/** Empties every table except departments, puts the rules back to their first values, then loads the sample cases again. */
export function resetStatements(departments: { id: number; name: string }[]): Stmt[] {
  return [
    ...["report_requests", "alerts", "recipients", "events", "directions", "document_pages", "documents", "files", "hearings", "audit", "sessions"].map((t) => ({ sql: `DELETE FROM ${t}` })),
    { sql: "UPDATE cases SET linked_case_id = NULL" }, { sql: "DELETE FROM cases" }, { sql: "DELETE FROM users" },
    { sql: "DELETE FROM settings WHERE key LIKE 'last_reminder_%'" },
    ...[["own", "officer_scope"], ["7", "reminder_days"], ["hi", "message_lang"]].map((args) => ({ sql: "UPDATE settings SET value = ? WHERE key = ?", args })),
    ...sampleCases(departments),
  ];
}
