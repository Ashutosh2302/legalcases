import type { Readiness } from "@/lib/types";
import type { T } from "@/lib/i18n";

const P = {
  home: "M3 11l9-7 9 7v9h-6v-6H9v6H3z",
  register: "M4 5c0-1.700 3.600-3 8-3s8 1.300 8 3-3.600 3-8 3-8-1.300-8-3zM4 5v14c0 1.700 3.600 3 8 3s8-1.300 8-3V5M4 12c0 1.700 3.600 3 8 3s8-1.300 8-3",
  calendar: "M5 5h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2zM3 10h18M8 3v4M16 3v4",
  check: "M12 3a9 9 0 100 18 9 9 0 000-18zM8 12l3 3 5-6",
  bell: "M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4",
  report: "M5 21V10M12 21V4M19 21v-8M3 21h18",
  ask: "M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12h5",
  search: "M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5",
  warn: "M12 4l9 16H3zM12 10v4M12 17v.5",
  clock: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2",
  doc: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  plus: "M12 5v14M5 12h14",
  arrow: "M5 12h14M13 6l6 6-6 6",
  back: "M19 12H5M11 6l-6 6 6 6",
  print: "M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7z",
  upload: "M12 16V4M7 9l5-5 5 5M4 20h16",
  download: "M12 4v12M7 11l5 5 5-5M4 20h16",
  phone: "M7 2h10v20H7zM11 18h2",
  gear: "M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 104 0 2 2 0 00-4 0zM6 17a2 2 0 104 0 2 2 0 00-4 0z",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6L6 18",
  out: "M14 4h5v16h-5M4 12h11M11 8l4 4-4 4",
  edit: "M4 20l1-5L16 4l4 4L9 19z",
  copy: "M8 8h12v12H8zM16 8V4H4v12h4",
} as const;
export type IconName = keyof typeof P;

export function Icon({ name, size = 20, className = "" }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={P[name]} />
    </svg>
  );
}

export type Tone = "red" | "amber" | "plain";
export function Chip({ tone, icon, children }: { tone: Tone; icon?: IconName; children: React.ReactNode }) {
  const look = { red: "bg-red-bg text-red px-2.5 font-semibold", amber: "bg-amber-bg text-amber px-2.5 font-semibold", plain: "text-mute font-medium" }[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md py-0.5 text-tiny whitespace-nowrap ${look}`}>
      <Icon name={icon ?? { red: "warn" as const, amber: "clock" as const, plain: "check" as const }[tone]} size={15} />
      {children}
    </span>
  );
}
export const READY: Record<Readiness, { tone: Tone; label: string }> = {
  overdue: { tone: "red", label: "Compliance overdue" },
  reply: { tone: "amber", label: "Reply pending" },
  due: { tone: "amber", label: "Compliance due soon" },
  ready: { tone: "plain", label: "Ready" },
  closed: { tone: "plain", label: "Disposed" },
};
export const Ready = ({ value, t }: { value: Readiness; t: T }) => <Chip tone={READY[value].tone}>{t(READY[value].label)}</Chip>;

export const Soon = ({ children }: { children: React.ReactNode }) => <span className="inline-flex items-center rounded-md border border-line2 bg-ground px-2 py-0.5 text-mini font-semibold whitespace-nowrap text-mute">{children}</span>;

/** The logo: a case file with the scales of justice. The browser tab (app/icon.svg) shows the scales alone. */
export const Brand = ({ t }: { t: T }) => (
  <span className="flex items-center gap-3">
    <svg viewBox="0 0 64 64" aria-hidden="true" className="size-9 shrink-0 rounded-[0.5625rem] shadow-[0_6px_14px_-6px_rgb(27_83_78/0.7)]"><rect width="64" height="64" fill="#256d66"/><path fill="#fff" d="M15 8H37.500V17A4 4 0 0 0 41.500 21H51V53A3.500 3.500 0 0 1 47.500 56.500H16.500A3.500 3.500 0 0 1 13 53V11.500A3.500 3.500 0 0 1 16.500 8Z"/><path fill="#8fc4bb" d="M40.500 8.500 50.500 18.300H42A1.500 1.500 0 0 1 40.500 16.800Z"/><g fill="none" stroke="#256d66" strokeLinecap="round" strokeLinejoin="round"><path strokeWidth="3.4" d="M32 25.500V49M25 49.500H39M22.500 30H41.500"/><path strokeWidth="2" d="M18 40 23 30.500 28 40M36 40 41 30.500 46 40"/></g><path fill="#256d66" d="M17 39.500H29A6 5.500 0 0 1 17 39.500ZM35 39.500H47A6 5.500 0 0 1 35 39.500Z"/></svg>
    <span className="leading-snug lang-hi:leading-normal"><span className="block font-bold">{t("Court Case Monitoring")}</span><span className="block text-sm text-mute">{t("Dabra Tehsil")}</span></span>
  </span>
);
export function PageHead({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 flex-[1_1_22.5rem]"><h1>{title}</h1>{sub && <p className="mt-1 text-base text-mute">{sub}</p>}</div>
      {children && <div className="no-print flex flex-wrap gap-2.5">{children}</div>}
    </header>
  );
}
export function Section({ title, sub, aside, children, id }: { title: string; sub?: string; aside?: React.ReactNode; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="card flex min-w-0 flex-col gap-3 p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"><div className="flex flex-wrap items-baseline gap-x-3"><h2>{title}</h2>{sub && <span className="text-sm text-mute">{sub}</span>}</div>{aside}</div>
      {children}
    </section>
  );
}
export const Empty = ({ children }: { children: React.ReactNode }) => <p className="py-6 text-mute">{children}</p>;
