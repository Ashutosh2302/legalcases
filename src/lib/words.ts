import type { T } from "./i18n";
export const away = (n: number, t: T) => (n === 0 ? t("Today") : n === 1 ? t("Tomorrow") : n > 1 ? t("In {n} days", { n }) : t(n === -1 ? "1 day ago" : "{n} days ago", { n: -n }));
export const late = (n: number, t: T) => t(n === 1 ? "1 day overdue" : "{n} days overdue", { n });
