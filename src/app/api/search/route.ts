import { currentUser } from "@/lib/auth";
import { listCases } from "@/lib/queries";

export async function GET(req: Request) {
  const u = await currentUser();
  if (!u) return Response.json({ error: "Sign in first." }, { status: 401 });
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 100);
  if (q.trim().length < 2) return Response.json([]);
  return Response.json((await listCases(u, { q, size: 8 })).rows.map((c) => ({ id: c.id, case_no: c.case_no, title: `${c.petitioner} v. ${c.respondent}`, village: c.village, dept: c.dept_name, next: c.next_hearing })));
}
