// Eine Kachel des Dashboards: Zahl, Linie, Balken, Torte oder Tabelle – mit Lade-, Fehler-, Leer- und „keine Berechtigung“-Zustand.
import { useState } from "react";
import { ArrowLeft, ArrowRight, Download, Lock, Pencil, RefreshCw, Table2, BarChart3, Trash2, Info } from "lucide-react";
import { t } from "../../i18n";
import { IconButton, Skeleton, Tooltip, toast } from "../../components/ui";
import { DataTable, Delta, Donut, HBars, Spark, TimeChart } from "./charts";
import { exportCsv, fmtVal, isResult, metricLabel, type Cell, type MetricInfo, type RangeInfo, type Tile } from "./shared";

export function TileCard({ tile, info, cell, loading, range, gid, preset, custom, editing, bare, first, last, onEdit, onRemove, onMove, onWidth, onRetry }: {
  tile: Tile; info?: MetricInfo; cell?: Cell; loading: boolean; range: RangeInfo | null; gid: string; preset: string; custom: { from?: string; to?: string };
  editing?: boolean; bare?: boolean; first?: boolean; last?: boolean; onEdit?: () => void; onRemove?: () => void; onMove?: (d: -1 | 1) => void; onWidth?: (w: 1 | 2 | 3) => void; onRetry?: () => void;
}) {
  const [asTable, setAsTable] = useState(false);
  const title = tile.title || metricLabel(tile.metric);
  const res = isResult(cell) ? cell : null;
  const grain = range?.grain ?? "day";
  const chartKind = tile.kind === "table" ? null : tile.kind;
  const showTable = tile.kind === "table" || asTable;
  const span = tile.kind === "number"
    ? (tile.w === 3 ? "md:col-span-12" : tile.w === 2 ? "md:col-span-6" : "md:col-span-6 lg:col-span-3")
    : (tile.w === 3 ? "md:col-span-12" : tile.w === 2 ? "md:col-span-12 lg:col-span-6" : "md:col-span-6 lg:col-span-4");
  const empty = res && !res.rows?.length && res.total === 0 && !(res.series && res.series.some((p) => p.value > 0)) && res.shape !== "scalar";
  const doCsv = async () => { try { await exportCsv(gid, [tile.metric], { preset: preset as any, ...custom }); } catch (e: any) { toast(e.message, { kind: "error" }); } };
  return (
    <section className={`surface p-4 min-w-0 flex flex-col gap-3 ${span} ${editing ? "ring-1 ring-[var(--separator)]" : ""} print:break-inside-avoid print:shadow-none print:border print:border-neutral-300`} aria-label={title} data-tile={tile.metric} data-kind={tile.kind}>
      <header className="flex items-start gap-2 min-w-0">
        <div className="min-w-0 flex-1">
          <h3 className="text-[13px] font-semibold text-fg-strong truncate" title={title}>{title}</h3>
          {res?.scope === "own" && <div className="text-[11.5px] text-fg-muted flex items-center gap-1 mt-0.5"><Info size={11} />{t("reports.nur_eigene")}</div>}
          {res?.scope === "visible" && <div className="text-[11.5px] text-fg-muted flex items-center gap-1 mt-0.5"><Info size={11} />{t("reports.nur_sichtbare")}</div>}
        </div>
        <div className="flex items-center gap-0.5 shrink-0 print:hidden">
          {bare ? null : editing ? (
            <>
              <IconButton label={t("reports.nach_vorn")} onClick={() => onMove?.(-1)} disabled={first}><ArrowLeft size={15} /></IconButton>
              <IconButton label={t("reports.nach_hinten")} onClick={() => onMove?.(1)} disabled={last}><ArrowRight size={15} /></IconButton>
              <IconButton label={t("reports.breite_aendern")} onClick={() => onWidth?.(tile.w === 3 ? 1 : ((tile.w + 1) as 2 | 3))}><span className="text-[11px] font-bold tabular-nums w-4">{tile.w}/3</span></IconButton>
              <IconButton label={t("reports.kachel_bearbeiten")} onClick={onEdit}><Pencil size={15} /></IconButton>
              <IconButton label={t("reports.kachel_entfernen")} onClick={onRemove}><Trash2 size={15} /></IconButton>
            </>
          ) : res && (
            <>
              {chartKind && tile.kind !== "number" && (
                <Tooltip label={asTable ? t("reports.diagramm_zeigen") : t("reports.tabelle_zeigen")}>
                  <IconButton label={asTable ? t("reports.diagramm_zeigen") : t("reports.tabelle_zeigen")} aria-pressed={asTable} onClick={() => setAsTable((v) => !v)}>{asTable ? <BarChart3 size={15} /> : <Table2 size={15} />}</IconButton>
                </Tooltip>
              )}
              <IconButton label={t("reports.csv_exportieren")} onClick={doCsv}><Download size={15} /></IconButton>
            </>
          )}
        </div>
      </header>
      <div className="min-w-0 flex-1">
        {cell && "denied" in cell ? (
          <div className="flex items-center gap-2 text-[13px] text-fg-muted py-6 justify-center" role="status"><Lock size={15} />{t("reports.keine_berechtigung")}</div>
        ) : cell && "error" in cell ? (
          <div className="flex flex-col items-center gap-2 py-6 text-[13px] text-fg-muted" role="alert">{cell.error}<button type="button" className="inline-flex items-center gap-1 text-brand min-h-8" onClick={onRetry}><RefreshCw size={13} />{t("reports.erneut_versuchen")}</button></div>
        ) : !res ? (
          loading ? <Skeleton className={tile.kind === "number" ? "h-16 rounded-lg" : "h-[200px] rounded-lg"} /> : null
        ) : tile.kind === "number" ? (
          <div className="min-w-0">
            <div className="text-[26px] leading-tight font-semibold text-fg-strong tabular-nums tracking-tight break-words" style={{ fontFamily: "var(--font-display)" }} data-value>{fmtVal(res.unit, res.total)}</div>
            <div className="mt-1"><Delta change={res.change} previous={res.previous} unit={res.unit} goodWhen={info?.goodWhen} snapshot={res.snapshot} /></div>
            {res.series && <div className="mt-2 opacity-90"><Spark values={res.series.map((p) => p.value)} /></div>}
          </div>
        ) : empty ? (
          <div className="text-[13px] text-fg-muted text-center py-8">{t("reports.keine_daten")}</div>
        ) : showTable ? (
          <DataTable result={res} grain={grain} label={title} />
        ) : tile.kind === "line" || tile.kind === "bar" ? (
          res.series ? <TimeChart mode={tile.kind} series={res.series} previous={res.previousSeries} unit={res.unit} grain={grain} label={title} />
            : <HBars rows={res.rows ?? []} unit={res.unit} label={title} />
        ) : tile.kind === "pie" ? (
          <Donut rows={res.rows ?? []} unit={res.unit} label={title} />
        ) : null}
      </div>
      {res?.truncated && !editing && <div className="text-[11.5px] text-fg-subtle">{t("reports.gekuerzt")}</div>}
      {res && !editing && !showTable && tile.kind !== "number" && <div className="hidden print:block"><DataTable result={res} grain={grain} label={title} /></div>}
    </section>
  );
}
