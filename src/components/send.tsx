import type { T } from "@/lib/i18n";
import { CopyButton } from "./client";

/** An Indian mobile number for WhatsApp, or nothing, in which case WhatsApp asks whom to send to. */
const mobile = (s = "") => { const n = s.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, ""); return /^[6-9]\d{9}$/.test(n) ? `91${n}` : ""; };
const mail = (s = "") => (/@example\.(com|org|net)$/i.test(s) ? "" : s);

export const whatsappLink = (text: string, phone?: string) => `https://wa.me/${mobile(phone)}?text=${encodeURIComponent(text)}`;
export const mailLink = (text: string, subject: string, email?: string) => `mailto:${encodeURIComponent(mail(email))}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;

/** Opens the message in the reader's own WhatsApp or email. Nothing leaves until they press send there. */
export function Send({ text, phone, email, t, copy }: { text: string; phone?: string; email?: string; t: T; copy?: boolean }) {
  return (
    <span className="flex flex-wrap gap-2.5">
      <a className="btn" target="_blank" rel="noopener noreferrer" href={whatsappLink(text, phone)}>{t("WhatsApp")}</a>
      <a className="btn" href={mailLink(text, t("Court cases, Dabra Tehsil"), email)}>{t("Email")}</a>
      {copy && <CopyButton text={text} />}
    </span>
  );
}
