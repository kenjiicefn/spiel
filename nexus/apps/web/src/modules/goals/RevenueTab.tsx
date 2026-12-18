// Reiter „Umsatz“: Monats-/Quartalsziel gegen Ist (bezahlte Rechnungen), Verlaufslinie mit klar beschrifteter linearer Hochrechnung – ohne Prognose-Versprechen.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Info, Pencil, Table2, TrendingUp, Wallet, Target as TargetIcon, Gauge } from "lucide-react";
import { t, fmtCurrency, fmtNumber } from "../../i18n";
import { api } from "../../api";
import { Button, IconButton, Input, Modal, Segmented, Skeleton, Stat, StatGrid, toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { VIZ_CSS, niceTicks } from "../reports/charts";
import { fmtAxis } from "../reports/shared";
import { Progress } from "./GoalsTab";
import { COLOR, day, fmtDay, fromInput, pct, toInput, type Revenue } from "./shared";

const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");
const periodLabel = (r: Revenue) => r.kind === "month" ? fmtDay(r.start, { month: "long", year: "numeric" }) : `Q${Math.floor(Number(r.start.slice(5, 7)) / 3) + 1} ${r.start.slice(0, 4)}`;

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null); const [w, setW] = useState(0);
  useLayoutEffect(() => { const el = ref.current; if (!el) return; setW(el.clientWidth); const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); return () => ro.disconnect(); }, []);
  return [ref, w];
}

/** Verlauf: Ist (durchgezogen), Ziel (lange Striche), lineare Hochrechnung (Punktlinie) – Unterscheidung über Linienart und direkte Beschriftung, nicht nur über Farbe. */
function Chart({ r }: { r: Revenue }) {
  const [box, w] = useWidth<HTMLDivElement>();
  const [sel, setSel] = useState<number | null>(null);
  const H = 270, ML = 58, MR = w < 520 ? 14 : 112, MT = 16, MB = 30;
  const total = r.math.total_days;
  const target = r.target_cents, proj = r.math.projection_cents;
  const last = r.daily.length ? r.daily[r.daily.length - 1] : null;
  const showProj = r.math.projection_note === "ok" && proj != null && last != null && r.math.state === "running";
  const max = Math.max(1, target ?? 0, showProj ? proj! : 0, last?.cum ?? 0) * 1.08;
  const ticks = niceTicks(max, 4); const top = ticks[ticks.length - 1] || max;
  const iw = Math.max(10, w - ML - MR), ih = H - MT - MB;
  const x = (i: number) => ML + (total <= 1 ? 0 : (i / (total - 1)) * iw);
  const y = (v: number) => MT + ih - (Math.min(v, top) / top) * ih;
  const idx = (d: string) => Math.round((day(d).getTime() - day(r.start).getTime()) / 864e5);
  const path = r.daily.map((p, i) => `${i ? "L" : "M"}${x(idx(p.day)).toFixed(1)},${y(p.cum).toFixed(1)}`).join("");
  const selPoint = sel != null ? r.daily[sel] : null;
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect(); const px = e.clientX - rect.left;
    const i = Math.round(((px - ML) / iw) * (total - 1));
    setSel(r.daily.length ? Math.max(0, Math.min(r.daily.length - 1, i)) : null);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (!r.daily.length) return;
    if (e.key === "ArrowRight") { e.preventDefault(); setSel((s) => Math.min(r.daily.length - 1, (s ?? -1) + 1)); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); setSel((s) => Math.max(0, (s ?? r.daily.length) - 1)); }
    else if (e.key === "Escape") setSel(null);
  };
  const xlabels = [0, Math.floor((total - 1) / 2), total - 1];
  const summary = t("goals.rev_chart_label", { actual: fmtCurrency(r.actual_cents), target: target != null ? fmtCurrency(target) : t("goals.rev_no_target") });
  return (
    <div ref={box} className="relative" data-testid="rev-chart">
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label={summary} tabIndex={0} onPointerMove={onMove} onPointerLeave={() => setSel(null)} onKeyDown={onKey} onBlur={() => setSel(null)} className="block touch-pan-y focus-visible:outline-2 rounded-lg">
          {ticks.map((tk) => <g key={tk}><line x1={ML} x2={ML + iw} y1={y(tk)} y2={y(tk)} stroke="var(--rp-grid)" /><text x={ML - 8} y={y(tk) + 4} textAnchor="end" className="fill-[var(--fg-subtle)] text-[11px] tabular-nums">{fmtAxis("cents", tk)}</text></g>)}
          <line x1={ML} x2={ML + iw} y1={y(0)} y2={y(0)} stroke="var(--rp-axis)" />
          {xlabels.map((i, k) => <text key={k} x={x(i)} y={H - 8} textAnchor={k === 0 ? "start" : k === 2 ? "end" : "middle"} className="fill-[var(--fg-subtle)] text-[11px]">{fmtDay(new Date(day(r.start).getTime() + i * 864e5).toISOString().slice(0, 10), { day: "numeric", month: "short" })}</text>)}
          {r.math.state === "running" && <line x1={x(r.math.elapsed_days - 1)} x2={x(r.math.elapsed_days - 1)} y1={MT} y2={y(0)} stroke="var(--fg-muted)" strokeWidth="1" strokeDasharray="1 3" opacity="0.7" />}
          {target != null && <g><line x1={ML} x2={ML + iw} y1={y(target)} y2={y(target)} stroke="var(--rp-s2)" strokeWidth="2" strokeDasharray="8 5" />
            {MR > 40 && <text x={ML + iw + 6} y={y(target) + 4} className="text-[11.5px] font-medium" fill="var(--rp-s2)">{t("goals.rev_goal")}</text>}</g>}
          {showProj && last && <g><line x1={x(idx(last.day))} y1={y(last.cum)} x2={x(total - 1)} y2={y(proj!)} stroke="var(--rp-s1)" strokeWidth="2.5" strokeDasharray="1 5" strokeLinecap="round" opacity="0.9" />
            <circle cx={x(total - 1)} cy={y(proj!)} r="4" fill="var(--rp-surface)" stroke="var(--rp-s1)" strokeWidth="2" />
            {MR > 40 && <text x={ML + iw + 8} y={y(proj!) + (target != null && Math.abs(y(proj!) - y(target)) < 14 ? 16 : 4)} className="text-[11.5px] font-medium fill-[var(--fg-muted)]">{t("goals.rev_extrapolation_short")}</text>}</g>}
          {path && <path d={path} fill="none" stroke="var(--rp-s1)" strokeWidth="2.75" strokeLinejoin="round" strokeLinecap="round" className="rp-mark" />}
          {last && <g><circle cx={x(idx(last.day))} cy={y(last.cum)} r="4.5" fill="var(--rp-s1)" stroke="var(--rp-surface)" strokeWidth="2" />
            {MR > 40 && r.math.state !== "running" && <text x={x(idx(last.day)) + 8} y={y(last.cum) + 4} className="text-[11.5px] font-medium fill-[var(--fg-muted)]">{t("goals.rev_actual_short")}</text>}</g>}
          {selPoint && <line x1={x(idx(selPoint.day))} x2={x(idx(selPoint.day))} y1={MT} y2={y(0)} stroke="var(--fg-muted)" strokeWidth="1" />}
          {selPoint && <circle cx={x(idx(selPoint.day))} cy={y(selPoint.cum)} r="5" fill="var(--rp-s1)" stroke="var(--rp-surface)" strokeWidth="2" />}
        </svg>
      )}
      {selPoint && <div role="status" className="pointer-events-none absolute z-10 rounded-lg px-2.5 py-1.5 text-[12px] leading-snug shadow-2 border border-[var(--separator)] whitespace-nowrap"
        style={{ left: Math.max(4, Math.min(w - 190, x(idx(selPoint.day)) + 10)), top: 8, background: "var(--glass-strong, var(--bg-2))", backdropFilter: "blur(14px)" }}>
        <div className="font-medium text-fg-strong">{fmtDay(selPoint.day, { weekday: "short", day: "numeric", month: "short" })}</div>
        <div className="tabular-nums">{t("goals.rev_tip_cum")}: {fmtCurrency(selPoint.cum)}</div>
        <div className="tabular-nums text-fg-muted">{t("goals.rev_tip_day")}: {fmtCurrency(selPoint.cents)}</div>
      </div>}
    </div>
  );
}

function Legend({ r }: { r: Revenue }) {
  const items: { label: string; dash?: string; color: string; w: number }[] = [{ label: t("goals.rev_actual"), color: "var(--rp-s1)", w: 3 }];
  if (r.target_cents != null) items.push({ label: t("goals.rev_goal"), dash: "8 5", color: "var(--rp-s2)", w: 2 });
  if (r.math.projection_note === "ok" && r.math.state === "running") items.push({ label: t("goals.rev_extrapolation"), dash: "1 5", color: "var(--rp-s1)", w: 3 });
  return <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-fg-muted" aria-label={t("reports.legende")}>{items.map((it) => <li key={it.label} className="inline-flex items-center gap-2"><svg width="26" height="8" aria-hidden><line x1="1" x2="25" y1="4" y2="4" stroke={it.color} strokeWidth={it.w} strokeDasharray={it.dash} strokeLinecap="round" /></svg>{it.label}</li>)}</ul>;
}

function TargetsDialog({ gid, r, onClose, onSaved }: { gid: string; r: Revenue; onClose: () => void; onSaved: () => void }) {
  const own = r.target_source === "own" ? r.target_cents : null;
  const [main, setMain] = useState(own != null ? toInput("cents", own) : "");
  const [months, setMonths] = useState(r.months.map((m) => (m.target_cents != null ? toInput("cents", m.target_cents) : "")));
  const [busy, setBusy] = useState(false);
  const wasMonth = (i: number) => r.months[i].target_cents;
  const save = async () => {
    setBusy(true);
    try {
      const put = (kind: string, start: string, v: string, before: number | null) => {
        const cents = v.trim() ? fromInput("cents", v) : null;
        if (v.trim() && cents == null) throw new Error(t("goals.invalid_number"));
        if (cents === before) return null;
        return api(`/guilds/${gid}/goals/revenue-targets`, { method: "PUT", body: { kind, start, target_cents: cents } });
      };
      const jobs: (Promise<unknown> | null)[] = [];
      if (r.kind === "quarter") { jobs.push(put("quarter", r.start, main, own)); r.months.forEach((m, i) => jobs.push(put("month", m.start, months[i], wasMonth(i)))); }
      else jobs.push(put("month", r.start, months[0], wasMonth(0)));
      for (const j of jobs) if (j) await j;
      playUi("success"); toast(t("goals.rev_targets_saved")); onSaved(); onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Modal title={t("goals.rev_set_targets")} subtitle={periodLabel(r)} size="sm" onClose={onClose}
      footer={<><Button kind="ghost" onClick={onClose}>{t("goals.cancel")}</Button><Button loading={busy} onClick={save}>{t("goals.save")}</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }} data-testid="rev-targets">
        {r.kind === "quarter" && <Input autoFocus label={t("goals.rev_quarter_target")} inputMode="decimal" value={main} onChange={(e) => setMain(e.target.value)} hint="€" placeholder={t("goals.rev_sum_months")} />}
        {r.months.map((m, i) => <Input key={m.start} autoFocus={r.kind === "month"} label={r.kind === "month" ? t("goals.rev_month_target") : fmtDay(m.start, { month: "long" })} inputMode="decimal" value={months[i]}
          onChange={(e) => setMonths((l) => l.map((x, j) => (j === i ? e.target.value : x)))} hint="€" />)}
        <p className="text-[12px] text-fg-subtle -mt-1">{t("goals.rev_targets_hint")}</p>
      </form>
    </Modal>
  );
}

export default function RevenueTab({ gid, canManage, tick }: { gid: string; canManage: boolean; tick: number }) {
  const [kind, setKind] = useState<"month" | "quarter">(() => (sessionStorage.getItem("nx.goals.revkind") as any) === "month" ? "month" : "quarter");
  const [start, setStart] = useState<string | undefined>(undefined);
  const [r, setR] = useState<Revenue | null>(null);
  const [err, setErr] = useState("");
  const [dlg, setDlg] = useState(false);
  const [table, setTable] = useState(false);
  const seq = useRef(0);
  const load = useCallback(async () => {
    const my = ++seq.current;
    try { const x = await api<Revenue>(`/guilds/${gid}/goals/revenue?kind=${kind}${start ? `&start=${start}` : ""}`); if (my === seq.current) { setR(x); setErr(""); } }
    catch (e: any) { if (my === seq.current) setErr(e.message); }
  }, [gid, kind, start]);
  useEffect(() => { load(); }, [load, tick]);
  const m = r?.math;
  const gap = m?.gap_cents;

  const note = useMemo(() => {
    if (!r || !m) return "";
    if (m.projection_note === "too_early") return t("goals.rev_too_early", { days: 7 });
    if (m.projection_note === "not_started") return t("goals.rev_not_started");
    if (m.projection_note === "period_over") return t("goals.rev_over");
    return t("goals.rev_method");
  }, [r, m]);

  if (err && !r) return <div className="text-[13px] text-danger text-center py-10" role="alert">{err}</div>;
  return (
    <div className="rp-viz flex flex-col gap-5" data-testid="revenue-tab">
      <style>{VIZ_CSS}</style>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented value={kind} onChange={(k) => { setKind(k); setStart(undefined); setR(null); sessionStorage.setItem("nx.goals.revkind", k); }} options={[{ value: "month", label: t("goals.rev_month") }, { value: "quarter", label: t("goals.rev_quarter") }]} />
        <div className="flex items-center gap-1">
          <IconButton label={t("goals.rev_prev")} disabled={!r} onClick={() => r && setStart(r.prev_start)}><ChevronLeft size={17} /></IconButton>
          <div className="min-w-[132px] text-center text-[14px] font-semibold text-fg-strong tabular-nums" aria-live="polite" data-testid="rev-period">{r ? periodLabel(r) : "…"}</div>
          <IconButton label={t("goals.rev_next")} disabled={!r} onClick={() => r && setStart(r.next_start)}><ChevronRight size={17} /></IconButton>
          {r && r.start !== r.current_start && <Button kind="ghost" size="sm" onClick={() => setStart(undefined)}>{kind === "month" ? t("goals.rev_this_month") : t("goals.rev_this_quarter")}</Button>}
        </div>
        {canManage && r && <Button kind="glass" size="sm" className="ml-auto" icon={<Pencil size={14} />} onClick={() => setDlg(true)}>{t("goals.rev_set_targets")}</Button>}
      </div>

      <StatGrid min={200}>
        <Stat label={t("goals.rev_actual")} value={r ? fmtCurrency(r.actual_cents) : "–"} hint={t("goals.rev_actual_hint")} icon={Wallet} color={COLOR} loading={!r} />
        <Stat label={t("goals.rev_goal")} value={r ? (r.target_cents != null ? fmtCurrency(r.target_cents) : "–") : "–"} hint={r ? (r.target_cents == null ? t("goals.rev_no_target") : r.target_source === "months" ? t("goals.rev_from_months") : r.math.fraction != null ? t("goals.rev_reached", { pct: pct(r.math.fraction) }) : undefined) : undefined} icon={TargetIcon} color="#ff9f0a" loading={!r} />
        <Stat label={gap != null && gap < 0 ? t("goals.rev_exceeded") : t("goals.rev_missing")} value={r && gap != null ? fmtCurrency(Math.abs(gap)) : "–"} hint={m?.needed_per_day_cents != null && (gap ?? 0) > 0 ? t("goals.rev_needed", { amount: fmtCurrency(m.needed_per_day_cents), days: m.remaining_days }) : undefined} icon={Gauge} color="#0a84ff" loading={!r} />
        <Stat label={t("goals.rev_extrapolation")} value={r && m?.projection_cents != null && m.projection_note === "ok" ? fmtCurrency(m.projection_cents) : "–"} hint={t("goals.rev_extrapolation_hint")} icon={TrendingUp} color="#bf5af2" loading={!r} />
      </StatGrid>

      <section className="surface p-5 min-w-0" aria-label={t("goals.rev_chart")}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-[14px] font-semibold text-fg-strong">{t("goals.rev_chart")}</h2>
          <Button kind="ghost" size="sm" icon={<Table2 size={14} />} aria-pressed={table} onClick={() => setTable((v) => !v)}>{table ? t("goals.rev_hide_table") : t("goals.rev_show_table")}</Button>
        </div>
        {!r ? <Skeleton className="h-[270px] w-full" /> : <>
          <Chart r={r} />
          <div className="mt-2"><Legend r={r} /></div>
          <div className="mt-3 flex items-start gap-2 text-[12px] text-fg-muted leading-relaxed" data-testid="rev-note"><Info size={14} className="shrink-0 mt-0.5" aria-hidden /><span>{note}</span></div>
          {table && <div className="mt-3 max-h-[260px] overflow-auto rounded-lg border border-[var(--separator)]">
            <table className="w-full text-[12.5px] tabular-nums"><thead className="sticky top-0 bg-bg-2"><tr className="text-left text-fg-muted"><th className="px-3 py-1.5 font-medium">{t("goals.rev_col_day")}</th><th className="px-3 py-1.5 font-medium text-right">{t("goals.rev_tip_day")}</th><th className="px-3 py-1.5 font-medium text-right">{t("goals.rev_tip_cum")}</th></tr></thead>
              <tbody>{r.daily.map((d) => <tr key={d.day} className="border-t border-[var(--separator)]"><td className="px-3 py-1">{fmtDay(d.day, { weekday: "short", day: "numeric", month: "short" })}</td><td className="px-3 py-1 text-right">{fmtCurrency(d.cents)}</td><td className="px-3 py-1 text-right">{fmtCurrency(d.cum)}</td></tr>)}</tbody></table>
          </div>}
        </>}
      </section>

      {r && r.kind === "quarter" && (
        <section aria-label={t("goals.rev_months")}>
          <h2 className="section-label text-[12.5px] px-1 mb-2.5">{t("goals.rev_months")}</h2>
          <div className="grid gap-3 md:grid-cols-3">
            {r.months.map((mo) => (
              <div key={mo.start} className="surface p-4 min-w-0" data-rev-month={mo.start}>
                <div className="flex items-baseline justify-between gap-2"><div className="text-[13px] font-semibold text-fg-strong">{fmtDay(mo.start, { month: "long" })}</div>
                  <div className="text-[12px] tabular-nums text-fg-muted">{mo.math.fraction != null ? pct(mo.math.fraction) : t("goals.rev_no_target")}</div></div>
                <div className="mt-2"><Progress value={mo.math.fraction ?? 0} elapsed={mo.math.state === "running" ? mo.math.elapsed_days / mo.math.total_days : null} label={fmtDay(mo.start, { month: "long" })} h={8} /></div>
                <div className="mt-2 text-[12.5px] tabular-nums"><span className="text-fg-strong font-semibold">{fmtCurrency(mo.actual_cents)}</span>{mo.target_cents != null && <span className="text-fg-subtle"> {t("goals.rev_of")} {fmtCurrency(mo.target_cents)}</span>}</div>
              </div>
            ))}
          </div>
        </section>
      )}
      {r && <p className="text-[11.5px] text-fg-subtle px-1">{t("goals.rev_footnote")} {fmtNumber(r.math.elapsed_days)}/{fmtNumber(r.math.total_days)}</p>}
      {dlg && r && <TargetsDialog gid={gid} r={r} onClose={() => setDlg(false)} onSaved={load} />}
    </div>
  );
}
