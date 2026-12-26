import { currentUser } from "@/lib/auth";
import { today } from "@/lib/dates";
import { one } from "@/lib/db";

/** A short mark that differs whenever something was saved, so open pages know when to load again. */
export async function GET() {
  if (!(await currentUser())) return Response.json({ error: "Sign in first." }, { status: 401 });
  const r = await one<{ a: number; m: number }>("SELECT (SELECT COALESCE(MAX(id),0) FROM audit) a, (SELECT COALESCE(MAX(id),0) FROM alerts) m");
  return Response.json(`${today()}.${r!.a}.${r!.m}`, { headers: { "cache-control": "no-store" } });
}
