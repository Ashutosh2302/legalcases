import { fmt, type Lang } from "@/lib/dates";
import type { T } from "@/lib/i18n";
import { Chip, type Tone } from "./ui";

/* A drawn village map, seen at an angle, with the plots under dispute raised out of it. It is an illustration, not a real place. */
type P = [number, number];
const W = 1000, H = 640, N = 13, STEP = 47;
const noise = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const flat = ([u, v]: P): P => [W / 2 + (u - v) * STEP * 0.92, 24 + (u + v) * STEP * 0.5];
const corner = (i: number, j: number): P => [i + (noise(i, j) - 0.5) * 0.5, j + (noise(j + 40, i) - 0.5) * 0.5];
const mid = (a: P, b: P, k = 0.5): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const path = (ps: P[]) => ps.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ");

const LOOK = {
  red: { top: "#d9655c", left: "#b3261e", right: "#94201a" },
  amber: { top: "#ecc26c", left: "#c98f22", right: "#a87314" },
  plain: { top: "#5fa39a", left: "#256d66", right: "#1b534e" },
};
const RAISED: { at: P; h: number; tone: Tone }[] = [
  { at: [4, 7], h: 40, tone: "red" }, { at: [8, 4], h: 30, tone: "amber" }, { at: [9, 9], h: 24, tone: "plain" },
  { at: [5, 3], h: 12, tone: "plain" }, { at: [7, 7], h: 14, tone: "plain" }, { at: [3, 9], h: 10, tone: "amber" }, { at: [10, 6], h: 12, tone: "plain" },
];
const quad = (i: number, j: number): P[] => [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
const PLOTS: P[][] = [];
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
  if (i === 6 || j === 6) continue; // the two village roads
  const [a, b, c, d] = quad(i, j), r = noise(i * 3 + 1, j * 7 + 2), k = 0.35 + noise(j, i + 9) * 0.3;
  if (RAISED.some((x) => x.at[0] === i && x.at[1] === j) || r < 0.45) PLOTS.push([a, b, c, d]);
  else if (r < 0.75) PLOTS.push([a, mid(a, b, k), mid(d, c, k), d], [mid(a, b, k), b, c, mid(d, c, k)]);
  else PLOTS.push([a, b, mid(b, c, k), mid(a, d, k)], [mid(a, d, k), mid(b, c, k), c, d]);
}
const lift = (p: P, h: number): P => [p[0], p[1] - h];
const BLOCKS = [...RAISED].sort((a, b) => a.at[0] + a.at[1] - b.at[0] - b.at[1]).map(({ at, h, tone }) => {
  const [a, b, c, d] = quad(...at).map(flat);
  const top = [a, b, c, d].map((p) => lift(p, h));
  return { tone, h, top, left: [top[3], top[2], c, d], right: [top[2], top[1], b, c], head: mid(top[0], top[2]) };
});

export function LandMap({ className = "", blocks = true }: { className?: string; blocks?: boolean }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} aria-hidden="true" focusable="false">
      <g stroke="#a9c4bf" strokeWidth="1" strokeLinejoin="round">
        {PLOTS.map((p, i) => <polygon key={i} points={path(p.map(flat))} fill={["#fff", "#f4f8f6", "#e9f1ee", "#f8faf7"][Math.floor(noise(i, 3) * 4)]} className="plot" style={{ animationDelay: `${(i % 40) * 12}ms` }} />)}
      </g>
      {blocks && BLOCKS.map((b, i) => (
        <g key={i} className="block-up" style={{ animationDelay: `${450 + i * 90}ms` }}>
          <polygon points={path(b.left)} fill={LOOK[b.tone].left} /><polygon points={path(b.right)} fill={LOOK[b.tone].right} /><polygon points={path(b.top)} fill={LOOK[b.tone].top} stroke="#fff" strokeOpacity="0.5" />
        </g>
      ))}
    </svg>
  );
}

export type Pin = { no: string; place: string; date: string; tone: Tone; label: string };
const SPOT: Record<Tone, { x: number; y: number }> = { red: { x: 20, y: 17 }, amber: { x: 74, y: 9 }, plain: { x: 78, y: 84 } };

/** The map with three case cards tied to their plots. */
export function CaseMap({ pins, lang, t }: { pins: Pin[]; lang: Lang; t: T }) {
  const placed = pins.map((p) => ({ ...p, ...SPOT[p.tone], head: BLOCKS.filter((b) => b.tone === p.tone).sort((a, b) => b.h - a.h)[0].head }));
  return (
    <div aria-hidden="true" className="relative aspect-[1000/640] w-full select-none">
      <LandMap className="map-fade absolute inset-0 size-full" />
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full">
        {placed.map((p, i) => <g key={p.no} className={`card-in ${p.tone === "plain" ? "max-sm:hidden" : ""}`} style={{ animationDelay: `${1000 + i * 180}ms` }}><line x1={p.head[0]} y1={p.head[1]} x2={(p.x / 100) * W} y2={(p.y / 100) * H} stroke="#22262b" strokeOpacity="0.45" strokeWidth="1.2" /><circle cx={p.head[0]} cy={p.head[1]} r="4.5" fill="#fff" stroke="#22262b" strokeWidth="1.5" /></g>)}
      </svg>
      {placed.map((p, i) => (
        <div key={p.no} className={`absolute -translate-y-1/2 sm:-translate-x-1/2 ${{ red: "max-sm:left-0!", amber: "max-sm:right-0 max-sm:left-auto!", plain: "max-sm:hidden" }[p.tone]}`} style={{ left: `${p.x}%`, top: `${p.y}%` }}>
          <div className="card-in w-max rounded-xl border border-line bg-white px-4 py-3 shadow-[0_18px_40px_-16px_rgb(27_83_78/0.35)] max-sm:px-2.5 max-sm:py-2 max-sm:text-sm" style={{ animationDelay: `${1000 + i * 180}ms` }}>
            <p className="font-semibold">{p.no}</p>
            <p className="text-[13px] text-mute max-sm:hidden">{t(p.place)}</p>
            <p className="mt-1.5 flex items-center gap-3 max-sm:mt-0.5"><Chip tone={p.tone}>{t(p.label)}</Chip><span className="text-[13px] font-medium max-sm:hidden">{fmt(p.date, lang, "short")}</span></p>
          </div>
        </div>
      ))}
    </div>
  );
}
