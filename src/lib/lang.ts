import "server-only";
import { cookies } from "next/headers";
import type { Lang } from "./dates";
import { tr } from "./i18n";

export async function getLang(): Promise<Lang> {
  return (await cookies()).get("lang")?.value === "hi" ? "hi" : "en";
}
export async function getT() {
  const lang = await getLang();
  return { lang, t: tr(lang) };
}
