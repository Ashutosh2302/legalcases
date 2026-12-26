import { fmt, type Lang } from "./dates";
import { HI } from "./hi";
import { tr } from "./i18n";

export const sentence = (s: string, lang: Lang = "en") => (/[.।?!]$/.test(s) ? s : `${s}${lang === "hi" ? "।" : "."}`);
/** An order typed by the office stays as it was typed, so the message around it follows its language. */
export const orderLang = (text: string, wanted: Lang): Lang => (/[\u0900-\u097F]/.test(text) ? "hi" : wanted === "hi" && HI[text] ? "hi" : "en");

/** What the officer receives when a report is wanted. */
export function askText(r: { case_no: string; text: string; due_on: string; note?: string }, wanted: Lang) {
  const lang = orderLang(r.text, wanted), t = tr(lang);
  return [t("{no}: The SDM has asked for a report by {date}.", { no: r.case_no, date: fmt(r.due_on, lang, "long") }), sentence(t(r.text), lang), r.note].filter(Boolean).join(" ");
}
