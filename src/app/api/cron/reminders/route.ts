import { createHash, timingSafeEqual } from "node:crypto";
import { runReminders } from "@/lib/reminders";

const h = (s: string) => createHash("sha256").update(s).digest();
/** Vercel calls this with GET once a day; any other scheduler may use POST. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !timingSafeEqual(h(req.headers.get("authorization") ?? ""), h(`Bearer ${secret}`))) return Response.json({ error: "Not allowed." }, { status: 401 });
  return Response.json(await runReminders());
}
export const POST = GET;
