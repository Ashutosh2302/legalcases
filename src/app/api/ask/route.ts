import { z } from "zod";
import { aiFeatures } from "@/lib/ai";
import { ask } from "@/lib/ask";
import { currentUser } from "@/lib/auth";
import { getLang } from "@/lib/lang";
import { getCase } from "@/lib/queries";

const Input = z.object({ question: z.string().trim().min(2).max(500), caseId: z.number().int().positive().nullish() });
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (!aiFeatures()) return Response.json({ error: "Coming soon." }, { status: 404 });
  const p = Input.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "Write a question of up to 500 characters." }, { status: 400 });
  if (p.data.caseId && !(await getCase(u, p.data.caseId))) return Response.json({ error: "This case was not found." }, { status: 404 });
  // Reply in the language of the question; a question in English on the Hindi site still reads naturally.
  const lang = /[\u0900-\u097F]/.test(p.data.question) ? "hi" : /[a-z]{3}/i.test(p.data.question) ? "en" : await getLang();
  return Response.json(await ask(u, p.data.question, p.data.caseId ?? null, lang));
}
