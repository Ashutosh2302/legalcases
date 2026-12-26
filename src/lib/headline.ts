import type { Lang } from "./dates";
import { word, type T } from "./i18n";

/** The one sentence the SDM should read first. */
export function headline(o: { overdue: number; week: number; week_reply: number }, lang: Lang, t: T) {
  const n = (x: number) => word(x, lang);
  const title = o.overdue
    ? t(o.overdue === 1 ? "One court order is past its compliance date" : "{n} court orders are past their compliance date", { n: n(o.overdue) })
    : o.week ? t(o.week === 1 ? "One hearing in the next seven days" : "{n} hearings in the next seven days", { n: n(o.week) }) : t("No order is overdue and no hearing is listed this week");
  const hearings = !o.overdue ? t("No court order is past its date.") : o.week ? t(o.week === 1 ? "One hearing follows in the next seven days." : "{n} hearings follow in the next seven days.", { n: n(o.week) }) : t("No hearing is listed in the next seven days.");
  const reply = !o.week ? "" : o.week_reply ? t(o.week_reply === 1 ? "One still needs a reply filed." : "{n} still need a reply filed.", { n: n(o.week_reply) }) : t("All replies are filed.");
  return { title, sub: `${hearings} ${reply}`.trim() };
}

