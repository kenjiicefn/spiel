// Eigene SVG-Diagramme (ohne Pakete) nach den dataviz-Regeln: geprüfte Palette in fester Reihenfolge, Legende ab 2 Reihen, schmale Marken
// mit 4 px abgerundeten Enden am Wert, 2 px Abstand, Tooltips mit Maus UND Tastatur, Tabellenansicht als Alternative.
import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { t } from "../../i18n";
import { fmtAxis, fmtBucket, fmtPct, fmtVal, share, type Point, type Row, type Unit } from "./shared";

// Palette (references/palette.md): Hell- und Dunkelwerte je Slot; Dunkel ist ein eigener Schritt, kein automatisches Umkehren.
export const VIZ_CSS = `
.rp-viz{--rp-s1:#338ced;--rp-s2:#e76624;--rp-s3:#00a888;--rp-s4:#d28e05;--rp-s5:#e24d8b;--rp-s6:#0aac23;--rp-s7:#9887ef;--rp-s8:#eb6263;--rp-other:#8b8d9e;--rp-surface:var(--bg-2,#191919);--rp-grid:rgb(255 255 255/.08);--rp-axis:rgb(255 255 255/.22)}
:root[data-theme="light"] .rp-viz{--rp-s1:#257de0;--rp-s2:#f47230;--rp-s3:#00b894;--rp-s4:#f2a600;--rp-s5:#ee7fac;--rp-s6:#008a17;--rp-s7:#6a4ce2;--rp-s8:#ec4647;--rp-other:#8a8da0;--rp-grid:rgb(20 24 48/.08);--rp-axis:rgb(20 24 48/.25)}
@media print{.rp-viz{--rp-s1:#257de0;--rp-s2:#f47230;--rp-s3:#00b894;--rp-s4:#f2a600;--rp-s5:#ee7fac;--rp-s6:#008a17;--rp-s7:#6a4ce2;--rp-s8:#ec4647;--rp-other:#8a8da0;--rp-grid:rgb(0 0 0/.12);--rp-axis:rgb(0 0 0/.35)}}
@media (forced-colors:active){.rp-viz rect.rp-mark,.rp-viz path.rp-mark{stroke:CanvasText;stroke-width:1}}
`;
export const slot = (i: number) => `var(--rp-s${(i % 8) + 1})`;

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** „Schöne“ Achsenwerte: 1, 2, 2,5, 5 · 10^k */
export function niceTicks(max: number, count = 4): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / count, mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = ([1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw);
  const out: number[] = [];
  for (let v = 0; v < max + step * 0.999; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-fg-muted" aria-label={t("reports.legende")}>
      {items.map((it) => (
        <li key={it.label} className="inline-flex items-center gap-1.5">
          <svg width="16" height="8" aria-hidden><line x1="0" x2="16" y1="4" y2="4" stroke={it.color} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={it.dashed ? "3 3" : undefined} /></svg>
          {it.label}
        </li>
      ))}
    </ul>
  );
}

function Tip({ x, y, boxW, children }: { x: number; y: number; boxW: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(150);
  useLayoutEffect(() => { if (ref.current) setW(ref.current.offsetWidth); });
  const left = Math.max(4, Math.min(boxW - w - 4, x + 12 > boxW - w ? x - w - 12 : x + 12));
  return (
    <div ref={ref} role="status" className="pointer-events-none absolute z-10 rounded-lg px-2.5 py-1.5 text-[12px] leading-snug shadow-2 border border-[var(--separator)] whitespace-nowrap"
      style={{ left, top: Math.max(0, y - 8), background: "var(--glass-strong, var(--bg-2))", backdropFilter: "blur(14px)" }}>{children}</div>
  );
}

// ------------------------------------------------------------------ Verlauf: Linie / Balken
export function TimeChart({ mode, series, previous, unit, grain, label, height = 220 }: {
  mode: "line" | "bar"; series: Point[]; previous?: Point[]; unit: Unit; grain: "day" | "week" | "month"; label: string; height?: number;
}) {
  const [box, w] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const uid = useId();
  const n = series.length;
  const M = { l: unit === "cents" ? 58 : 44, r: 10, t: 10, b: 24 };
  const pw = Math.max(40, w - M.l - M.r), ph = height - M.t - M.b;
  const max = Math.max(1, ...series.map((p) => p.value), ...(previous ?? []).map((p) => p.value));
  const ticks = useMemo(() => (unit === "minutes" && max >= 120 ? niceTicks(max / 60).map((x) => x * 60) : niceTicks(max)), [max, unit]);
  const top = ticks[ticks.length - 1] || 1;
  const x = (i: number) => (mode === "bar" ? M.l + (pw / n) * (i + 0.5) : n === 1 ? M.l + pw / 2 : M.l + (pw / (n - 1)) * i);
  const y = (v: number) => M.t + ph - (v / top) * ph;
  const hasPrev = !!previous?.length && previous.some((p) => p.value > 0);
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(pw / 70))));
  const bw = Math.max(2, Math.min(28, pw / n - 2));
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left - M.l;
    setActive(Math.max(0, Math.min(n - 1, mode === "bar" ? Math.floor(px / (pw / n)) : Math.round(px / (pw / Math.max(1, n - 1))))));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); setActive((a) => Math.max(0, Math.min(n - 1, (a ?? (e.key === "ArrowRight" ? -1 : n)) + (e.key === "ArrowRight" ? 1 : -1)))); }
    else if (e.key === "Escape") setActive(null);
    else if (e.key === "Home") { e.preventDefault(); setActive(0); } else if (e.key === "End") { e.preventDefault(); setActive(n - 1); }
  };
  const path = series.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(" ");
  const prevPath = hasPrev ? previous!.slice(0, n).map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(" ") : "";
  const sum = series.reduce((a, p) => a + p.value, 0);
  const a = active != null ? series[active] : null;
  const pv = active != null && hasPrev ? previous![active] : null;
  return (
    <div className="min-w-0">
      <div ref={box} className="relative" style={{ height }}>
        {w > 0 && (
          <svg width={w} height={height} role="img" tabIndex={0} aria-label={t("reports.chart_label", { name: label, count: n, total: fmtVal(unit, sum) })}
            onPointerMove={onMove} onPointerLeave={() => setActive(null)} onFocus={() => setActive((v) => v ?? n - 1)} onBlur={() => setActive(null)} onKeyDown={onKey}
            className="block outline-none focus-visible:[outline:2px_solid_var(--brand)] focus-visible:outline-offset-2 rounded-md touch-pan-y">
            <title>{label}</title>
            {ticks.map((tk) => (
              <g key={tk}>
                <line x1={M.l} x2={w - M.r} y1={y(tk)} y2={y(tk)} stroke={tk === 0 ? "var(--rp-axis)" : "var(--rp-grid)"} strokeWidth={1} />
                <text x={M.l - 8} y={y(tk)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--fg-muted)" className="tabular-nums">{fmtAxis(unit, tk)}</text>
              </g>
            ))}
            {series.map((p, i) => i % every === 0 && (
              <text key={p.key} x={x(i)} y={height - 6} textAnchor={mode === "bar" || (i > 0 && i < n - 1) ? "middle" : i === 0 ? "start" : "end"} fontSize="11" fill="var(--fg-muted)">{fmtBucket(p.key, grain)}</text>
            ))}
            {mode === "line" ? (
              <>
                {hasPrev && <path d={prevPath} fill="none" stroke="var(--fg-muted)" strokeWidth={1.5} strokeDasharray="4 4" strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />}
                <path d={path} fill="none" stroke={slot(0)} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="rp-mark" />
                {n <= 40 && series.map((p, i) => <circle key={p.key} cx={x(i)} cy={y(p.value)} r={active === i ? 0 : 2} fill={slot(0)} />)}
              </>
            ) : series.map((p, i) => {
              const h = Math.max(p.value > 0 ? 2 : 0, ph - (y(p.value) - M.t)), r = Math.min(4, bw / 2, h);
              const bx = x(i) - bw / 2, by = M.t + ph - h;
              return <path key={p.key} className="rp-mark" d={`M${bx} ${M.t + ph}V${by + r}Q${bx} ${by} ${bx + r} ${by}H${bx + bw - r}Q${bx + bw} ${by} ${bx + bw} ${by + r}V${M.t + ph}Z`}
                fill={slot(0)} opacity={active == null || active === i ? 1 : 0.45} />;
            })}
            {mode === "bar" && hasPrev && <path d={prevPath} fill="none" stroke="var(--fg-muted)" strokeWidth={1.5} strokeDasharray="4 4" opacity={0.85} />}
            {active != null && a && (
              <g pointerEvents="none">
                {mode === "line" && <line x1={x(active)} x2={x(active)} y1={M.t} y2={M.t + ph} stroke="var(--rp-axis)" strokeWidth={1} />}
                {mode === "line" && <circle cx={x(active)} cy={y(a.value)} r={5} fill={slot(0)} stroke="var(--rp-surface)" strokeWidth={2} />}
              </g>
            )}
          </svg>
        )}
        {a && active != null && (
          <Tip x={x(active)} y={y(a.value)} boxW={w}>
            <div className="text-fg-muted">{fmtBucket(a.key, grain, true)}</div>
            <div className="text-fg-strong font-semibold tabular-nums flex items-center gap-1.5"><span className="inline-block w-2 h-2 rounded-sm" style={{ background: slot(0) }} />{fmtVal(unit, a.value)}</div>
            {pv && <div className="text-fg-muted tabular-nums">{t("reports.vorperiode")}: {fmtVal(unit, pv.value)}</div>}
          </Tip>
        )}
      </div>
      {hasPrev && <div className="mt-2"><Legend items={[{ label: t("reports.aktuell"), color: slot(0) }, { label: t("reports.vorperiode"), color: "var(--fg-muted)", dashed: true }]} /></div>}
      <span id={uid} className="sr-only">{t("reports.chart_hint")}</span>
    </div>
  );
}

// ------------------------------------------------------------------ Aufteilung: horizontale Balken
export function HBars({ rows, unit, max = 10, label }: { rows: Row[]; unit: Unit; max?: number; label: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const total = rows.reduce((a, r) => a + r.value, 0);
  const shown = rows.slice(0, max);
  const rest = rows.slice(max);
  const list = rest.length ? [...shown, { key: "__rest", label: t("reports.weitere_n", { count: rest.length }), value: rest.reduce((a, r) => a + r.value, 0) }] : shown;
  const top = Math.max(1, ...list.map((r) => r.value));
  return (
    <ul className="space-y-1.5 min-w-0" aria-label={label}>
      {list.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(70px,32%)_1fr_auto] items-center gap-2 text-[12.5px] min-h-[26px] rounded-md px-1 -mx-1 outline-none focus-visible:[outline:2px_solid_var(--brand)]"
          tabIndex={0} aria-label={`${r.label}: ${fmtVal(unit, r.value)}, ${t("reports.anteil_pct", { pct: share(r.value, total) })}`}
          onMouseEnter={() => setHover(r.key)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(r.key)} onBlur={() => setHover(null)}>
          <span className="truncate text-fg" title={r.label}>{r.label}</span>
          <svg className="w-full" height="14" aria-hidden preserveAspectRatio="none">
            <rect x="0" y="0" width="100%" height="14" rx="4" fill="var(--rp-grid)" opacity={0.6} />
            <BarFill frac={r.value / top} color={r.key === "__rest" ? "var(--rp-other)" : slot(0)} dim={hover != null && hover !== r.key} />
          </svg>
          <span className="tabular-nums text-fg-strong text-right min-w-[64px]">{fmtVal(unit, r.value)}</span>
        </li>
      ))}
    </ul>
  );
}
function BarFill({ frac, color, dim }: { frac: number; color: string; dim: boolean }) {
  const pct = Math.max(frac > 0 ? 1.5 : 0, frac * 100);
  return <rect className="rp-mark" x="0" y="0" height="14" width={`${pct}%`} rx="4" fill={color} opacity={dim ? 0.45 : 1} style={{ transition: "width .5s cubic-bezier(.2,.8,.2,1), opacity .15s" }} />;
}

// ------------------------------------------------------------------ Torte (Donut) mit Legende
export function Donut({ rows, unit, label, maxSlices = 6 }: { rows: Row[]; unit: Unit; label: string; maxSlices?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const [box, w] = useWidth<HTMLDivElement>();
  const pos = rows.filter((r) => r.value > 0);
  const total = pos.reduce((a, r) => a + r.value, 0);
  const head = pos.slice(0, maxSlices), tail = pos.slice(maxSlices);
  const slices = tail.length ? [...head, { key: "__rest", label: t("reports.weitere_n", { count: tail.length }), value: tail.reduce((a, r) => a + r.value, 0) }] : head;
  const S = 168, R = 80, r0 = 50, c = S / 2;
  let acc = -Math.PI / 2;
  const arcs = slices.map((s, i) => {
    const a0 = acc, a1 = acc + (s.value / total) * Math.PI * 2; acc = a1;
    const big = a1 - a0 > Math.PI ? 1 : 0;
    const p = (r: number, a: number) => `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
    const d = `M${p(R, a0)}A${R} ${R} 0 ${big} 1 ${p(R, a1)}L${p(r0, a1)}A${r0} ${r0} 0 ${big} 0 ${p(r0, a0)}Z`;
    return { d, color: s.key === "__rest" ? "var(--rp-other)" : slot(i), s, i };
  });
  const hv = hover != null ? slices[hover] : null;
  const stacked = w > 0 && w < 420;
  return (
    <div ref={box} className={`flex gap-4 items-center min-w-0 ${stacked ? "flex-col" : ""}`}>
      <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`} role="img" aria-label={label} className="shrink-0">
        <title>{label}</title>
        {arcs.map((a) => slices.length === 1 ? (
          <circle key={a.s.key} cx={c} cy={c} r={(R + r0) / 2} fill="none" stroke={a.color} strokeWidth={R - r0} className="rp-mark" tabIndex={0} aria-label={`${a.s.label}: ${fmtVal(unit, a.s.value)}, 100 %`} />
        ) : (
          <path key={a.s.key} d={a.d} fill={a.color} stroke="var(--rp-surface)" strokeWidth={2} tabIndex={0}
            aria-label={`${a.s.label}: ${fmtVal(unit, a.s.value)}, ${t("reports.anteil_pct", { pct: share(a.s.value, total) })}`}
            opacity={hover == null || hover === a.i ? 1 : 0.4} onMouseEnter={() => setHover(a.i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(a.i)} onBlur={() => setHover(null)}
            className="rp-mark outline-none focus-visible:[stroke:var(--brand)]" style={{ transition: "opacity .15s" }} />
        ))}
        <text x={c} y={c - 4} textAnchor="middle" fontSize="11" fill="var(--fg-muted)">{hv ? `${share(hv.value, total)} %` : t("reports.gesamt")}</text>
        <text x={c} y={c + 14} textAnchor="middle" fontSize={fmtVal(unit, hv ? hv.value : total).length > 9 ? 12 : 15} fontWeight="650" fill="var(--fg-strong)" className="tabular-nums">{fmtVal(unit, hv ? hv.value : total)}</text>
      </svg>
      <ul className="min-w-0 flex-1 w-full space-y-1" aria-label={t("reports.legende")}>
        {arcs.map((a) => (
          <li key={a.s.key} className="flex items-center gap-2 text-[12.5px] rounded-md px-1.5 py-0.5 min-h-[24px]" style={{ opacity: hover == null || hover === a.i ? 1 : 0.5 }}
            onMouseEnter={() => setHover(a.i)} onMouseLeave={() => setHover(null)}>
            <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ background: a.color }} aria-hidden />
            <span className="truncate flex-1 text-fg" title={a.s.label}>{a.s.label}</span>
            <span className="tabular-nums text-fg-muted">{share(a.s.value, total)} %</span>
            <span className="tabular-nums text-fg-strong min-w-[60px] text-right">{fmtVal(unit, a.s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ------------------------------------------------------------------ Mini-Verlauf (dekorativ, ohne Achsen)
export function Spark({ values, h = 28 }: { values: number[]; h?: number }) {
  if (values.length < 2 || values.every((v) => v === 0)) return null;
  const max = Math.max(...values), min = Math.min(0, ...values), span = max - min || 1;
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * 100).toFixed(2)},${(h - 3 - ((v - min) / span) * (h - 6)).toFixed(2)}`);
  return <svg viewBox={`0 0 100 ${h}`} preserveAspectRatio="none" height={h} className="w-full block" aria-hidden><polyline points={pts.join(" ")} fill="none" stroke={slot(0)} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>;
}

// ------------------------------------------------------------------ Veränderung
export function Delta({ change, previous, unit, goodWhen = "up", snapshot }: { change: number | null; previous: number | null; unit: Unit; goodWhen?: "up" | "down"; snapshot?: boolean }) {
  if (snapshot) return <span className="text-[12px] text-fg-muted">{t("reports.aktueller_stand")}</span>;
  if (change == null) return <span className="text-[12px] text-fg-muted">{previous === 0 || previous == null ? t("reports.kein_vergleich") : ""}</span>;
  const flat = Math.abs(change) < 0.05, up = change > 0;
  const good = flat ? null : up === (goodWhen === "up");
  const tone = good == null ? "var(--fg-muted)" : good ? "var(--ok)" : "var(--danger)";
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] flex-wrap" aria-label={t("reports.delta_aria", { pct: fmtPct(change), prev: fmtVal(unit, previous ?? 0), verdict: good == null ? t("reports.unveraendert") : good ? t("reports.besser") : t("reports.schlechter") })}>
      <span className="inline-flex items-center gap-1 h-5 px-1.5 rounded-md font-semibold tabular-nums" style={{ color: `color-mix(in oklab, ${tone} 80%, var(--fg-strong))`, background: `color-mix(in oklab, ${tone} 15%, transparent)` }}>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>{flat ? <path d="M1 5h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /> : <path d={up ? "M5 9V1M1.5 4.5 5 1l3.5 3.5" : "M5 1v8M1.5 5.5 5 9l3.5-3.5"} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />}</svg>
        {fmtPct(change)}
      </span>
      <span className="text-fg-muted">{t("reports.ggue_vorperiode", { value: fmtVal(unit, previous ?? 0) })}</span>
    </span>
  );
}

// ------------------------------------------------------------------ Tabelle (Tabellenansicht für jede Kachel)
export function DataTable({ result, grain, label }: { result: { unit: Unit; series?: Point[]; previousSeries?: Point[]; rows?: Row[]; total: number; shape: string }; grain: "day" | "week" | "month"; label: string }) {
  const { unit } = result;
  const cell = "px-2.5 py-1.5 text-[12.5px] tabular-nums";
  return (
    <div className="overflow-auto max-h-[300px] rounded-lg border border-[var(--separator)]" tabIndex={0} role="region" aria-label={label}>
      <table className="w-full border-collapse">
        <caption className="sr-only">{label}</caption>
        <thead className="sticky top-0 bg-bg-2" style={{ background: "var(--bg-2)" }}>
          <tr className="text-left text-fg-muted text-[11.5px]">
            {result.series ? (<><th scope="col" className="px-2.5 py-1.5 font-medium">{t("reports.zeitraum")}</th><th scope="col" className={`${cell} text-right font-medium`}>{t("reports.wert")}</th>{result.previousSeries && <th scope="col" className={`${cell} text-right font-medium`}>{t("reports.vorperiode")}</th>}</>)
              : (<><th scope="col" className="px-2.5 py-1.5 font-medium">{t("reports.name")}</th><th scope="col" className={`${cell} text-right font-medium`}>{t("reports.wert")}</th><th scope="col" className={`${cell} text-right font-medium`}>{t("reports.anteil")}</th></>)}
          </tr>
        </thead>
        <tbody>
          {result.series ? result.series.map((p, i) => (
            <tr key={p.key} className="border-t border-[var(--separator)]"><th scope="row" className="px-2.5 py-1.5 text-left text-[12.5px] font-normal text-fg">{fmtBucket(p.key, grain, true)}</th><td className={`${cell} text-right text-fg-strong`}>{fmtVal(unit, p.value)}</td>{result.previousSeries && <td className={`${cell} text-right text-fg-muted`}>{result.previousSeries[i] ? fmtVal(unit, result.previousSeries[i].value) : "–"}</td>}</tr>
          )) : result.rows?.length ? result.rows.map((r) => (
            <tr key={r.key} className="border-t border-[var(--separator)]"><th scope="row" className="px-2.5 py-1.5 text-left text-[12.5px] font-normal text-fg max-w-[220px] truncate" title={r.label}>{r.label}</th><td className={`${cell} text-right text-fg-strong`}>{fmtVal(unit, r.value)}</td><td className={`${cell} text-right text-fg-muted`}>{share(r.value, result.total)} %</td></tr>
          )) : <tr className="border-t border-[var(--separator)]"><th scope="row" className="px-2.5 py-1.5 text-left text-[12.5px] font-normal">{label}</th><td className={`${cell} text-right text-fg-strong`}>{fmtVal(unit, result.total)}</td><td /></tr>}
        </tbody>
      </table>
    </div>
  );
}
