import { HI } from "./hi";
import type { Lang } from "./dates";

export type T = (en: string, vars?: Record<string, string | number>) => string;

/** English text is the key. Anything without a Hindi entry is shown in English. */
export function tr(lang: Lang): T {
  return (en, vars) => {
    const s = lang === "hi" ? (HI[en] ?? en) : en;
    return vars ? s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? "")) : s;
  };
}
const EN_NUM = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const HI_NUM = ["कोई नहीं", "एक", "दो", "तीन", "चार", "पाँच", "छह", "सात", "आठ", "नौ", "दस"];
export const word = (n: number, lang: Lang) => (lang === "hi" ? HI_NUM : EN_NUM)[n] ?? String(n);
