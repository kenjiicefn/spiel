// Kleine, abhängigkeitsfreie SVG-Diagramme für die Statistiken.
// Regeln: feste Serienfarben (--series-1..3), 2px-Linien, Balken max. 24px mit 4px-Rundung am Datenende,
// dezente Gitterlinien, Tooltip beim Überfahren und eine Tabellenansicht als Alternative.
import { t as tr, getLocale } from "../i18n";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Table2, LineChart as LineIcon } from "lucide-react";
import { Segmented, IconTile, ScrollRow } from "./ui";

const nf = new Intl.NumberFormat(getLocale());
export const fmtNum = (n: number) => (Math.abs(n) >= 10000 ? new Intl.NumberFormat(getLocale(), { notation: "compact", maximumFractionDigits: 1 }).format(n) : nf.format(Math.round(n * 10) / 10));
export const fmtMinutes = (m: number) => (m >= 60 ? `${fmtNum(Math.floor(m / 60))} Std. ${Math.round(m % 60)} Min.` : `${Math.round(m)} Min.`);

/** Saubere Achsenwerte (0, 5, 10 … / 0, 1.000, 2.000 …). */
function niceTicks(max: number, count = 4) {
  if (max <= 0) return [0, 1];
  const raw = max / count, mag = 10 ** Math.floor(Math.log10(raw));
  // Zählwerte: nie Schritte unter 1 (kein „0,3 Nachrichten“)
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw);
  const top = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

// ---------- Kennzahl ----------
/** Kleine Verlaufslinie für KPI-Kacheln (dekorativ, aria-hidden; die Zahl steht daneben). */
export function Sparkline({ data, color = "var(--series-1)", width = 96, height = 30 }: { data: number[]; color?: string; width?: number; height?: number }) {
  const id = useMemo(() => "sp" + Math.random().toString(36).slice(2, 8), []);
  if (data.length < 2) return null;
  const max = Math.max(1, ...data), min = Math.min(0, ...data);
  const x = (i: number) => (i / (data.length - 1)) * (width - 4) + 2;
  const y = (v: number) => height - 3 - ((v - min) / (max - min || 1)) * (height - 6);
  const line = data.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <svg width={width} height={height} aria-hidden className="shrink-0 overflow-visible">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity={0.28} /><stop offset="1" stopColor={color} stopOpacity={0} /></linearGradient></defs>
      <path d={`${line} L${x(data.length - 1)},${height} L${x(0)},${height} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(data.length - 1)} cy={y(data[data.length - 1])} r={2.5} fill={color} />
    </svg>
  );
}

/** KPI-Kachel: große Zahl, Trend (grün = gut, rot = schlecht, mit Pfeil + Text), optional Sparkline. */
export function StatTile({ label, value, delta, upIsGood = true, sub, icon, spark, size = "md" }: { label: string; value: ReactNode; delta?: number | null; upIsGood?: boolean; sub?: ReactNode; icon?: ReactNode; spark?: number[]; size?: "sm" | "md" }) {
  const good = delta == null || delta === 0 ? null : (delta > 0) === upIsGood;
  const tone = good === null ? "var(--text-secondary)" : good ? "var(--good)" : "var(--bad)";
  return (
    <div className={`surface spotlight min-w-0 flex flex-col ${size === "sm" ? "p-3" : "p-4"}`}>
      <div className="text-[12.5px] font-medium text-fg-muted flex items-center gap-2 min-w-0">
        {icon && <IconTile icon={icon} size={22} className="shrink-0" />}
        <span className="truncate">{label}</span>
      </div>
      <div className="flex items-end justify-between gap-2 mt-2">
        <div className={`${size === "sm" ? "text-[19px]" : "text-[26px] max-md:text-[23px]"} leading-none font-semibold text-fg-strong tabular-nums tracking-tight truncate`} style={{ fontFamily: "var(--font-display)" }}>{value}</div>
        {spark && spark.some((v) => v > 0) && <span className="max-md:hidden"><Sparkline data={spark} width={size === "sm" ? 64 : 84} height={size === "sm" ? 22 : 28} /></span>}
      </div>
      <div className="text-[12px] mt-2 flex items-center gap-2 min-h-4 min-w-0 flex-wrap">
        {delta != null && (
          <span className="inline-flex items-center gap-1 h-5 px-1.5 rounded-md font-medium tabular-nums shrink-0 text-fg" style={{ background: `color-mix(in oklab, ${tone} 16%, transparent)` }}>
            <span aria-hidden style={{ color: tone }}>{delta > 0 ? "▲" : delta < 0 ? "▼" : "■"}</span>
            {delta > 0 ? "+" : ""}{fmtNum(delta)} %
            <span className="sr-only">{tr("charts.ggue_vorzeitraum")}</span>
          </span>
        )}
        {sub && <span className="text-fg-muted leading-snug line-clamp-2">{sub}</span>}
      </div>
    </div>
  );
}

// ---------- Rahmen mit Titel und Tabellen-Umschalter ----------
export function ChartCard({ title, subtitle, table, children, className = "", action }: { title: string; subtitle?: string; table?: { head: string[]; rows: (string | number)[][] }; children: ReactNode; className?: string; action?: ReactNode }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={`surface p-4 max-md:p-3.5 min-w-0 ${className}`}>
      {(title || subtitle || table || action) && (
        <div className="flex items-start gap-2 mb-3">
          <div className="flex-1 min-w-0">{title && <h3 className="text-[14px] font-semibold text-fg-strong tracking-tight">{title}</h3>}{subtitle && <p className="text-[12px] text-fg-muted mt-0.5">{subtitle}</p>}</div>
          {action}
          {table && <button onClick={() => setAsTable(!asTable)} title={asTable ? tr("charts.als_diagramm") : tr("charts.als_tabelle")} aria-label={asTable ? tr("charts.als_diagramm") : tr("charts.als_tabelle")} className="press text-fg-muted hover:text-fg-strong w-7 h-7 max-md:w-11 max-md:h-11 max-md:-mt-2 max-md:-mr-2 flex items-center justify-center rounded-lg hover:bg-bg-hover shrink-0">{asTable ? <LineIcon size={15} /> : <Table2 size={15} />}</button>}
        </div>
      )}
      {asTable && table ? (
        <div className="max-h-72 overflow-auto text-[13px] rounded-lg">
          <table className="w-full"><thead><tr>{table.head.map((h) => <th key={h} className="text-left text-[12px] text-fg-muted font-medium py-1.5 pr-3 sticky top-0" style={{ background: "var(--glass-strong)" }}>{h}</th>)}</tr></thead>
            <tbody>{table.rows.map((r, i) => <tr key={i} className="border-t border-[var(--separator)]">{r.map((c, j) => <td key={j} className={`py-1.5 pr-3 ${j ? "tabular-nums" : ""}`}>{typeof c === "number" ? fmtNum(c) : c}</td>)}</tr>)}</tbody></table>
        </div>
      ) : children}
    </section>
  );
}

function Tooltip({ x, y, w, children }: { x: number; y: number; w: number; children: ReactNode }) {
  const left = Math.min(Math.max(x + 12, 0), w - 180);
  return <div className="absolute z-10 pointer-events-none glass-strong rounded-xl px-3 py-2 text-[12px] min-w-32 animate-fade-in" style={{ left, top: Math.max(0, y - 10) }}>{children}</div>;
}
const Key = ({ color, bar }: { color: string; bar?: boolean }) => <span aria-hidden className="inline-block shrink-0" style={bar ? { width: 10, height: 10, borderRadius: 2, background: color } : { width: 12, height: 2, background: color, borderRadius: 1 }} />;

export type Series = { key: string; label: string; color: string; format?: (n: number) => string };

// ---------- Liniendiagramm (Zeitverlauf) ----------
export function LineChart({ data, series, xKey, xFormat, height = 200 }: { data: any[]; series: Series[]; xKey: string; xFormat: (v: any) => string; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [w, setW] = useState(600);
  const pad = { l: 40, r: 12, t: 8, b: 22 };
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0)));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const iw = w - pad.l - pad.r, ih = height - pad.t - pad.b;
  const x = (i: number) => pad.l + (data.length <= 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v: number) => pad.t + ih - (v / top) * ih;
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(iw / 70))));
  const measure = (el: HTMLDivElement | null) => { (ref as any).current = el; if (el && Math.abs(el.clientWidth - w) > 2) setW(el.clientWidth); };
  const onMove = (e: React.PointerEvent) => {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left - pad.l) / iw) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };
  return (
    <div ref={measure} className="relative w-full select-none">
      {series.length > 1 && <div className="flex gap-4 text-xs text-fg-muted mb-2">{series.map((s) => <span key={s.key} className="flex items-center gap-1.5"><Key color={s.color} />{s.label}</span>)}</div>}
      <svg width={w} height={height} style={{ touchAction: "pan-y" }} onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label={series.map((s) => s.label).join(", ")}>
        {ticks.map((t) => <g key={t}><line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} strokeDasharray={t ? "2 4" : undefined} /><text x={pad.l - 6} y={y(t) + 3} textAnchor="end" fontSize={10} fill="var(--text-secondary)">{fmtNum(t)}</text></g>)}
        {data.map((d, i) => i % every === 0 && <text key={i} x={x(i)} y={height - 6} textAnchor="middle" fontSize={10} fill="var(--text-secondary)">{xFormat(d[xKey])}</text>)}
        {series.length === 1 && <path d={`M${x(0)},${y(0)} ` + data.map((d, i) => `L${x(i)},${y(Number(d[series[0].key]) || 0)}`).join(" ") + ` L${x(data.length - 1)},${y(0)} Z`} fill={series[0].color} opacity={0.12} />}
        {series.map((s) => <path key={s.key} d={data.map((d, i) => `${i ? "L" : "M"}${x(i)},${y(Number(d[s.key]) || 0)}`).join(" ")} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke="var(--text-secondary)" strokeOpacity={0.5} strokeWidth={1} strokeDasharray="3 3" />}
        {hover !== null && series.map((s) => <circle key={s.key} cx={x(hover)} cy={y(Number(data[hover][s.key]) || 0)} r={4} fill={s.color} stroke="var(--glass-strong)" strokeWidth={2} />)}
        {hover === null && data.length > 0 && series.map((s) => <circle key={s.key} cx={x(data.length - 1)} cy={y(Number(data[data.length - 1][s.key]) || 0)} r={4} fill={s.color} stroke="var(--glass-strong)" strokeWidth={2} />)}
      </svg>
      {hover !== null && (
        <Tooltip x={x(hover)} y={pad.t} w={w}>
          <div className="text-fg-muted mb-1">{xFormat(data[hover][xKey])}</div>
          {series.map((s) => <div key={s.key} className="flex items-center gap-2"><Key color={s.color} /><b className="text-fg-strong">{(s.format ?? fmtNum)(Number(data[hover][s.key]) || 0)}</b><span className="text-fg-muted">{s.label}</span></div>)}
        </Tooltip>
      )}
    </div>
  );
}

// ---------- Säulendiagramm (z. B. 24 Stunden, Wochen) ----------
export function ColumnChart({ data, series, xKey, xFormat, height = 180, stacked = false }: { data: any[]; series: Series[]; xKey: string; xFormat: (v: any) => string; height?: number; stacked?: boolean }) {
  const [w, setW] = useState(600);
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 36, r: 8, t: 8, b: 22 };
  const val = (d: any) => (stacked ? series.reduce((a, s) => a + (Number(d[s.key]) || 0), 0) : Math.max(...series.map((s) => Number(d[s.key]) || 0)));
  const ticks = niceTicks(Math.max(1, ...data.map(val)));
  const top = ticks[ticks.length - 1];
  const iw = w - pad.l - pad.r, ih = height - pad.t - pad.b;
  const band = iw / Math.max(1, data.length);
  const groupW = Math.min(stacked ? 24 : 24 * series.length + 2 * (series.length - 1), band * 0.7);
  const barW = stacked ? groupW : Math.min(24, (groupW - 2 * (series.length - 1)) / series.length);
  const y = (v: number) => pad.t + ih - (v / top) * ih;
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(iw / 40))));
  const measure = (el: HTMLDivElement | null) => { if (el && Math.abs(el.clientWidth - w) > 2) setW(el.clientWidth); };
  const bar = (x0: number, v0: number, v1: number, color: string, k: string, roundTop: boolean) => {
    const yTop = y(v1), yBot = y(v0) - (v0 > 0 ? 2 : 0), h = Math.max(0, yBot - yTop);
    if (h <= 0) return null;
    const r = roundTop ? Math.min(4, h, barW / 2) : 0;
    return <path key={k} d={`M${x0},${yBot} V${yTop + r} Q${x0},${yTop} ${x0 + r},${yTop} H${x0 + barW - r} Q${x0 + barW},${yTop} ${x0 + barW},${yTop + r} V${yBot} Z`} fill={color} />;
  };
  return (
    <div ref={measure} className="relative w-full select-none">
      {series.length > 1 && <div className="flex gap-4 text-xs text-fg-muted mb-2">{series.map((s) => <span key={s.key} className="flex items-center gap-1.5"><Key color={s.color} bar />{s.label}</span>)}</div>}
      <svg width={w} height={height} onPointerLeave={() => setHover(null)} role="img" aria-label={series.map((s) => s.label).join(", ")}>
        {ticks.map((t) => <g key={t}><line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeDasharray={t ? "2 4" : undefined} /><text x={pad.l - 6} y={y(t) + 3} textAnchor="end" fontSize={10} fill="var(--text-secondary)">{fmtNum(t)}</text></g>)}
        {data.map((d, i) => {
          const cx = pad.l + band * i + band / 2;
          let acc = 0;
          return (
            <g key={i} opacity={hover === null || hover === i ? 1 : 0.55}>
              <rect x={pad.l + band * i} y={pad.t} width={band} height={ih} fill="transparent" onPointerEnter={() => setHover(i)} />
              {series.map((s, j) => {
                const v = Number(d[s.key]) || 0;
                if (stacked) { const el = bar(cx - barW / 2, acc, acc + v, s.color, s.key, j === series.length - 1 || series.slice(j + 1).every((n) => !Number(d[n.key]))); acc += v; return el; }
                return bar(cx - groupW / 2 + j * (barW + 2), 0, v, s.color, s.key, true);
              })}
              {i % every === 0 && <text x={cx} y={height - 6} textAnchor="middle" fontSize={10} fill="var(--text-secondary)">{xFormat(d[xKey])}</text>}
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <Tooltip x={pad.l + band * hover + band / 2} y={pad.t} w={w}>
          <div className="text-fg-muted mb-1">{xFormat(data[hover][xKey])}</div>
          {series.map((s) => <div key={s.key} className="flex items-center gap-2"><Key color={s.color} bar /><b className="text-fg-strong">{(s.format ?? fmtNum)(Number(data[hover][s.key]) || 0)}</b><span className="text-fg-muted">{s.label}</span></div>)}
        </Tooltip>
      )}
    </div>
  );
}

// ---------- Heatmap Wochentag × Stunde ----------
const DOW = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
export function Heatmap({ cells, label = "Nachrichten" }: { cells: { dow: number; hour: number; n: number }[]; label?: string }) {
  const [hover, setHover] = useState<{ dow: number; hour: number; n: number; x: number; y: number } | null>(null);
  const grid = useMemo(() => { const g = Array.from({ length: 7 }, () => Array(24).fill(0)); for (const c of cells) g[c.dow][c.hour] = c.n; return g; }, [cells]);
  const max = Math.max(1, ...cells.map((c) => c.n));
  const step = (n: number) => (n === 0 ? "var(--seq-0)" : `var(--seq-${Math.min(4, 1 + Math.floor((n / max) * 3.999))})`);
  const cs = 18, gap = 2, left = 24, topPad = 16;
  return (
    <div className="relative overflow-x-auto">
      <svg width={left + 24 * (cs + gap)} height={topPad + 7 * (cs + gap)} onPointerLeave={() => setHover(null)} role="img" aria-label={tr("charts.label_nach_wochentag_und_uhrzeit", { label })}>
        {[0, 6, 12, 18].map((h) => <text key={h} x={left + h * (cs + gap)} y={10} fontSize={10} fill="var(--text-secondary)">{tr("charts.h_uhr", { h })}</text>)}
        {grid.map((row, d) => (
          <g key={d}>
            <text x={0} y={topPad + d * (cs + gap) + 13} fontSize={10} fill="var(--text-secondary)">{DOW[d]}</text>
            {row.map((n, h) => <rect key={h} x={left + h * (cs + gap)} y={topPad + d * (cs + gap)} width={cs} height={cs} rx={3} fill={step(n)}
              stroke={hover?.dow === d && hover?.hour === h ? "var(--fg-strong)" : "none"} strokeWidth={1.5}
              onPointerEnter={() => setHover({ dow: d, hour: h, n, x: left + h * (cs + gap), y: topPad + d * (cs + gap) })} />)}
          </g>
        ))}
      </svg>
      <div className="flex items-center gap-1 text-[10px] text-fg-muted mt-2">weniger {[0, 1, 2, 3, 4].map((i) => <span key={i} className="w-3 h-3 rounded-sm" style={{ background: `var(--seq-${i})` }} />)} mehr</div>
      {hover && <Tooltip x={hover.x} y={hover.y + 20} w={left + 24 * (cs + gap) + 180}><b className="text-fg-strong">{fmtNum(hover.n)}</b> <span className="text-fg-muted">{label}</span><div className="text-fg-muted">{DOW[hover.dow]}, {hover.hour}–{hover.hour + 1} Uhr</div></Tooltip>}
    </div>
  );
}

// ---------- Rangliste als horizontale Balken ----------
export function BarList({ items, format = fmtNum, color = "var(--series-1)" }: { items: { key: string; label: ReactNode; value: number; hint?: string }[]; format?: (n: number) => string; color?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <div className="text-sm text-fg-muted py-6 text-center">{tr("charts.noch_keine_daten_im_zeitraum")}</div>;
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.key} title={i.hint} className="text-sm">
          <div className="flex items-center gap-2 mb-1.5"><span className="flex-1 min-w-0 truncate text-fg">{i.label}</span><span className="tabular-nums text-fg-strong font-medium">{format(i.value)}</span></div>
          <div className="h-1.5 rounded-full bg-bg-3 overflow-hidden"><div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(2, (i.value / max) * 100)}%`, background: color }} /></div>
        </li>
      ))}
    </ul>
  );
}

// ---------- Anteilsbalken (ein Ganzes, mehrere Teile) ----------
export function SegmentBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  if (!total) return <div className="h-2.5 rounded-full bg-bg-3" />;
  return (
    <div>
      <div className="flex h-2.5 rounded-full overflow-hidden gap-[2px]">{parts.filter((p) => p.value > 0).map((p) => <div key={p.label} title={`${p.label}: ${fmtNum(p.value)}`} style={{ flex: p.value, background: p.color }} />)}</div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-fg-muted">{parts.map((p) => <span key={p.label} className="flex items-center gap-1.5"><Key color={p.color} bar />{p.label} <b className="text-fg">{fmtNum(p.value)}</b></span>)}</div>
    </div>
  );
}

export const dayLabel = (d: string) => new Date(d + "T12:00:00").toLocaleDateString(getLocale(), { day: "2-digit", month: "2-digit" });
export const weekLabel = (d: string) => "KW " + isoWeek(new Date(d + "T12:00:00"));
function isoWeek(dt: Date) { const t = new Date(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); return Math.ceil(((+t - +new Date(Date.UTC(t.getUTCFullYear(), 0, 1))) / 864e5 + 1) / 7); }

export function RangePicker({ value, onChange }: { value: number; onChange: (d: number) => void }) {
  return (
    <ScrollRow className="max-w-full">
      <Segmented size="sm" value={String(value)} onChange={(v) => onChange(Number(v))}
        options={[{ value: "7", label: tr("charts.7_tage") }, { value: "30", label: tr("charts.30_tage") }, { value: "90", label: tr("charts.90_tage") }, { value: "365", label: tr("charts.1_jahr") }]} />
    </ScrollRow>
  );
}
