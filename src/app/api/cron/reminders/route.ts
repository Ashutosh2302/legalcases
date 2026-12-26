import { createHash, timingSafeEqual } from "node:crypto";
import { today } from "@/lib/dates";
import { DEMO, one, save, setting } from "@/lib/db";
import { departments } from "@/lib/queries";
import { runReminders } from "@/lib/reminders";
import { resetStatements } from "@/lib/seed";

const h = (s: string) => createHash("sha256").update(s).digest();
/** Vercel calls this with GET once a day; any other scheduler may use POST. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !timingSafeEqual(h(req.headers.get("authorization") ?? ""), h(`Bearer ${secret}`))) return Response.json({ error: "Not allowed." }, { status: 401 });
  // Sample dates are counted from the day they are loaded. While nobody has changed anything, they move on with the calendar.
  if (DEMO && (await setting("sample_day")) !== today() && !(await one("SELECT 1 FROM audit LIMIT 1"))) await save(resetStatements(await departments()));
  return Response.json(await runReminders());
}
export const POST = GET;
