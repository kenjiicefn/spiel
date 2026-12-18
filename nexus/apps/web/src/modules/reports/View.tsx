// Modul „Berichte“: frei zusammenstellbare Dashboards aus Kacheln über alle Module, Zeitraum-Filter, Teilen je Rolle, Export, geplanter Versand.
import { t, fmtDateTime } from "../../i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, CalendarClock, Check, Copy, Download, Pencil, Plus, Printer, Share2, Trash2, X, RefreshCw } from "lucide-react";
import { api } from "../../api";
import { useStore } from "../../store";
import { Button, PageHeader, PageBody, Skeleton, confirmDialog, toast } from "../../components/ui";
import { HubEmpty } from "../tasks/hubkit";
import { useHubUpdates } from "../tasks/shared";
import { MOBILE_HEADER } from "../crm/shared";
import { playUi } from "../../design/sounds";
import { VIZ_CSS } from "./charts";
import { AssistMenu } from "../assist/AssistMenu";
import { TileCard } from "./Tile";
import { NewDashboardDialog, ScheduleDialog, ShareDialog, TileDialog } from "./Dialogs";
import { PRESETS, exportCsv, fmtSpan, isResult, presetLabel, type Cell, type Dashboard, type MetricInfo, type Preset, type RangeInfo, type Template, type Tile } from "./shared";

const COLOR = "#0fb5ae";
const PRINT_CSS = `@media print{@page{margin:14mm}.rp-print-head{display:block!important}body{background:#fff!important;color:#111!important}.rp-root *{color-scheme:light}.rp-root .surface{background:#fff!important;box-shadow:none!important;border:1px solid #ccc!important;backdrop-filter:none!important}.rp-root{--fg:#111;--fg-strong:#000;--fg-muted:#555;--fg-subtle:#666;--bg-2:#fff;--separator:#ddd}}`;

/** Beim Drucken nur den Bericht zeigen: Geschwister der Vorfahren ausblenden, Scroll-Container öffnen; danach alles zurücksetzen. */
function usePrintMode(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const saved: [HTMLElement, string][] = [];
    const before = () => {
      let el = ref.current as HTMLElement | null;
      while (el && el !== document.body) {
        const parent = el.parentElement; if (!parent) break;
        for (const sib of Array.from(parent.children) as HTMLElement[]) if (sib !== el) { saved.push([sib, sib.getAttribute("style") ?? ""]); sib.style.display = "none"; }
        saved.push([parent, parent.getAttribute("style") ?? ""]);
        Object.assign(parent.style, { overflow: "visible", height: "auto", maxHeight: "none", position: "static", transform: "none", backdropFilter: "none", display: "block", padding: "0", margin: "0", border: "0", boxShadow: "none" });
        el = parent;
      }
    };
    const after = () => { for (const [e, s] of saved.reverse()) e.setAttribute("style", s); saved.length = 0; };
    window.addEventListener("beforeprint", before); window.addEventListener("afterprint", after);
    return () => { window.removeEventListener("beforeprint", before); window.removeEventListener("afterprint", after); after(); };
  }, [ref]);
}

export default function ReportsView({ guild }: { guild: any }) {
  const gid: string = guild.id;
  const me = useStore((s) => s.me);
  const rootRef = useRef<HTMLDivElement>(null);
  usePrintMode(rootRef);

  const [dashboards, setDashboards] = useState<Dashboard[] | null>(null);
  const [metrics, setMetrics] = useState<MetricInfo[]>([]);
  const [selId, setSelId] = useState<string | null>(() => localStorage.getItem(`nx.reports.${gid}`));
  const [preset, setPreset] = useState<Preset>("30d");
  const [custom, setCustom] = useState<{ from: string; to: string }>(() => { const d = new Date(); const iso = (x: Date) => x.toISOString().slice(0, 10); return { from: iso(new Date(d.getTime() - 29 * 864e5)), to: iso(d) }; });
  const [draft, setDraft] = useState<Tile[] | null>(null);
  const [draftName, setDraftName] = useState("");
  const [data, setData] = useState<{ range: RangeInfo; results: Record<string, Cell>; at: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [fatal, setFatal] = useState<string | null>(null);
  const [dialog, setDialog] = useState<null | "new" | "share" | "schedule" | { tile: Tile | null }>(null);
  const [saving, setSaving] = useState(false);

  const dash = dashboards?.find((d) => d.id === selId) ?? dashboards?.[0] ?? null;
  const editing = draft != null;
  const tiles = draft ?? dash?.tiles ?? [];
  const metricsById = useMemo(() => new Map(metrics.map((m) => [m.id, m])), [metrics]);

  // ---- Laden
  const loadDashboards = useCallback(async () => {
    try { setDashboards(await api<Dashboard[]>(`/guilds/${gid}/reports/dashboards`)); setFatal(null); }
    catch (e: any) { setFatal(e.message); setDashboards([]); }
  }, [gid]);
  useEffect(() => { loadDashboards(); api<{ metrics: MetricInfo[] }>(`/guilds/${gid}/reports/metrics`).then((r) => setMetrics(r.metrics)).catch(() => {}); }, [gid, loadDashboards]);
  useEffect(() => { if (dash) { localStorage.setItem(`nx.reports.${gid}`, dash.id); setPreset(dash.range_preset === "custom" ? "30d" : dash.range_preset); } }, [dash?.id]);

  const ids = useMemo(() => [...new Set(tiles.map((x) => x.metric))].sort().join(","), [tiles]);
  const seq = useRef(0);
  const load = useCallback(async (quiet = false) => {
    if (!ids) { setData(null); return; }
    const my = ++seq.current;
    if (!quiet) setLoading(true);
    try {
      const r = await api<{ range: RangeInfo; results: Record<string, Cell> }>(`/guilds/${gid}/reports/query`, { body: { metrics: ids.split(","), preset, ...(preset === "custom" ? custom : {}) } });
      if (my === seq.current) { setData({ ...r, at: Date.now() }); setFatal(null); }
    } catch (e: any) { if (my === seq.current) { if (!quiet) toast(e.message, { kind: "error" }); } }
    finally { if (my === seq.current) setLoading(false); }
  }, [gid, ids, preset, custom.from, custom.to]);
  useEffect(() => { const h = setTimeout(() => load(), preset === "custom" ? 350 : 0); return () => clearTimeout(h); }, [load]);
  useHubUpdates(gid, null, () => { load(true); loadDashboards(); });

  // ---- Aktionen
  const patch = async (body: Record<string, unknown>) => {
    if (!dash) return;
    const d = await api<Dashboard>(`/guilds/${gid}/reports/dashboards/${dash.id}`, { method: "PATCH", body });
    setDashboards((l) => (l ?? []).map((x) => (x.id === d.id ? d : x)));
    return d;
  };
  const create = async (name: string, tpl: Template | null) => {
    try {
      const d = await api<Dashboard>(`/guilds/${gid}/reports/dashboards`, { body: { name, tiles: tpl?.tiles() ?? [], range_preset: tpl?.preset ?? "30d" } });
      setDashboards((l) => [d, ...(l ?? [])]); setSelId(d.id); setDialog(null); playUi("success");
      if (!tpl) { setDraft([]); setDraftName(d.name); }
    } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const startEdit = () => { if (!dash) return; setDraft(dash.tiles.map((x) => ({ ...x }))); setDraftName(dash.name); };
  const saveEdit = async () => {
    if (!draft) return; setSaving(true);
    try { await patch({ tiles: draft, name: draftName.trim() || dash!.name, range_preset: preset === "custom" ? dash!.range_preset : preset }); setDraft(null); playUi("success"); toast(t("reports.gespeichert")); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setSaving(false); }
  };
  const cancelEdit = async () => { if (draft && JSON.stringify(draft) !== JSON.stringify(dash?.tiles) && !(await confirmDialog({ title: t("reports.verwerfen_titel"), text: t("reports.verwerfen_text"), confirm: t("reports.verwerfen") }))) return; setDraft(null); };
  const remove = async () => {
    if (!dash || !(await confirmDialog({ title: t("reports.dashboard_loeschen"), text: t("reports.dashboard_loeschen_text", { name: dash.name }), danger: true, confirm: t("reports.loeschen") }))) return;
    try { await api(`/guilds/${gid}/reports/dashboards/${dash.id}`, { method: "DELETE" }); setDashboards((l) => (l ?? []).filter((x) => x.id !== dash.id)); setSelId(null); setDraft(null); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const duplicate = async () => {
    if (!dash) return;
    try { const d = await api<Dashboard>(`/guilds/${gid}/reports/dashboards/${dash.id}/duplicate`, { method: "POST", body: {} }); setDashboards((l) => [d, ...(l ?? [])]); setSelId(d.id); toast(t("reports.dupliziert")); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const move = (i: number, dlt: -1 | 1) => setDraft((l) => { if (!l) return l; const a = [...l]; [a[i], a[i + dlt]] = [a[i + dlt], a[i]]; return a; });
  const upsert = (tile: Tile) => setDraft((l) => { const a = l ?? []; const i = a.findIndex((x) => x.id === tile.id); return i < 0 ? [...a, tile] : a.map((x) => (x.id === tile.id ? tile : x)); });
  const doExport = async () => {
    if (!ids) return;
    try { await exportCsv(gid, ids.split(","), { preset, ...(preset === "custom" ? custom : {}) } as any); playUi("success"); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };

  const canChannel = true;
  const mine = (dashboards ?? []).filter((d) => d.mine), shared = (dashboards ?? []).filter((d) => !d.mine);
  const range = data?.range ?? null;

  return (
    <div ref={rootRef} className="rp-root rp-viz flex-1 min-w-0 min-h-0 flex flex-col">
      <style>{VIZ_CSS}{PRINT_CSS}</style>
      <PageHeader icon={BarChart3} color={COLOR} title={t("reports.titel")} className={`${MOBILE_HEADER} print:hidden`}
        subtitle={dash ? (editing ? t("reports.bearbeiten_sub") : range ? `${fmtSpan(range)} · ${t("reports.vergleich_mit", { span: fmtSpan(range.prev) })}` : dash.name) : t("reports.untertitel")}
        actions={
          <>
            {!editing && <AssistMenu guildId={guild.id} kind="glass" testId="assist-reports" items={[{ action: "report.weekly" }]} />}
            {!editing && <Button kind="glass" size="sm" icon={<Plus size={15} />} onClick={() => setDialog("new")}>{t("reports.neues_dashboard")}</Button>}
            {dash && !editing && (
              <>
                {dash.editable && <Button kind="glass" size="sm" icon={<Pencil size={15} />} onClick={startEdit}>{t("reports.bearbeiten")}</Button>}
                {dash.mine && <Button kind="glass" size="sm" icon={<Share2 size={15} />} onClick={() => setDialog("share")}>{dash.visibility === "shared" ? t("reports.geteilt") : t("reports.teilen")}</Button>}
                <Button kind="glass" size="sm" icon={<CalendarClock size={15} />} onClick={() => setDialog("schedule")}>{t("reports.versand")}</Button>
                <Button kind="glass" size="sm" icon={<Download size={15} />} onClick={doExport} disabled={!ids}>{t("reports.csv")}</Button>
                <Button kind="glass" size="sm" icon={<Printer size={15} />} onClick={() => window.print()} disabled={!ids}>{t("reports.drucken")}</Button>
              </>
            )}
            {editing && (
              <>
                <Button kind="ghost" size="sm" icon={<X size={15} />} onClick={cancelEdit}>{t("reports.abbrechen")}</Button>
                <Button size="sm" icon={<Check size={15} />} loading={saving} onClick={saveEdit}>{t("reports.speichern")}</Button>
              </>
            )}
          </>
        } />
      <PageBody max={1320}>
        {dashboards == null ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[200px] rounded-2xl" />)}</div>
        ) : !dash ? (
          <HubEmpty icon={<BarChart3 size={30} />} color={COLOR} title={fatal ?? t("reports.leer_titel")} text={fatal ? undefined : t("reports.leer_text")}
            actions={!fatal && <Button icon={<Plus size={15} />} onClick={() => setDialog("new")}>{t("reports.erstes_dashboard")}</Button>} />
        ) : (
          <>
            {/* Werkzeugleiste: Dashboard, Zeitraum */}
            <div className="flex flex-wrap items-end gap-3 print:hidden" role="toolbar" aria-label={t("reports.werkzeugleiste")}>
              <label className="min-w-[200px] flex-1 max-w-[320px]">
                <span className="block text-[12px] text-fg-muted mb-1">{t("reports.dashboard")}</span>
                {editing ? <input className="field max-md:min-h-11" value={draftName} onChange={(e) => setDraftName(e.target.value)} maxLength={80} aria-label={t("reports.name")} /> : (
                  <select className="field max-md:min-h-11" value={dash.id} onChange={(e) => { setSelId(e.target.value); }} aria-label={t("reports.dashboard")}>
                    {mine.length > 0 && <optgroup label={t("reports.meine")}>{mine.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</optgroup>}
                    {shared.length > 0 && <optgroup label={t("reports.mit_mir_geteilt")}>{shared.map((d) => <option key={d.id} value={d.id}>{d.name}{d.owner ? ` · ${d.owner.name}` : ""}</option>)}</optgroup>}
                  </select>
                )}
              </label>
              <label>
                <span className="block text-[12px] text-fg-muted mb-1">{t("reports.zeitraum")}</span>
                <select className="field max-md:min-h-11" value={preset} onChange={(e) => setPreset(e.target.value as Preset)} aria-label={t("reports.zeitraum")}>
                  {PRESETS.map((p) => <option key={p} value={p}>{presetLabel(p)}</option>)}
                </select>
              </label>
              {preset === "custom" && (
                <div className="flex items-end gap-2">
                  <label><span className="block text-[12px] text-fg-muted mb-1">{t("reports.von")}</span><input type="date" className="field max-md:min-h-11" value={custom.from} max={custom.to} onChange={(e) => e.target.value && setCustom({ ...custom, from: e.target.value })} aria-label={t("reports.von")} /></label>
                  <label><span className="block text-[12px] text-fg-muted mb-1">{t("reports.bis")}</span><input type="date" className="field max-md:min-h-11" value={custom.to} min={custom.from} onChange={(e) => e.target.value && setCustom({ ...custom, to: e.target.value })} aria-label={t("reports.bis")} /></label>
                </div>
              )}
              <div className="flex items-center gap-1 ml-auto text-[12px] text-fg-muted">
                {data && <span className="max-md:hidden">{t("reports.stand")} {fmtDateTime(data.at)}</span>}
                <Button kind="ghost" size="sm" icon={<RefreshCw size={14} className={loading ? "animate-spin" : ""} />} onClick={() => load()} aria-label={t("reports.aktualisieren")} />
                {!editing && dash.editable && <Button kind="ghost" size="sm" icon={<Copy size={14} />} onClick={duplicate} aria-label={t("reports.duplizieren")} title={t("reports.duplizieren")} />}
                {!editing && dash.editable && <Button kind="ghost" size="sm" icon={<Trash2 size={14} />} onClick={remove} aria-label={t("reports.dashboard_loeschen")} title={t("reports.dashboard_loeschen")} />}
              </div>
            </div>
            {!dash.mine && !editing && <div className="text-[12.5px] text-fg-muted -mt-3 print:hidden">{t("reports.geteilt_von", { name: dash.owner?.name ?? "" })} · {t("reports.eigene_rechte")}</div>}

            {/* Kopf für den Druck */}
            <div className="rp-print-head hidden print:block">
              <h1 className="text-[20px] font-semibold">{dash.name}</h1>
              <div className="text-[12px] text-fg-muted">{range ? `${fmtSpan(range)} · ${t("reports.vergleich_mit", { span: fmtSpan(range.prev) })}` : ""} · {t("reports.erstellt", { date: fmtDateTime(new Date()), name: me?.display_name ?? "" })}</div>
            </div>

            {tiles.length === 0 ? (
              <HubEmpty icon={<BarChart3 size={30} />} color={COLOR} title={t("reports.keine_kacheln")} text={t("reports.keine_kacheln_text")} compact
                actions={dash.editable && (editing ? <Button icon={<Plus size={15} />} onClick={() => setDialog({ tile: null })}>{t("reports.kachel_hinzufuegen")}</Button> : <Button icon={<Pencil size={15} />} onClick={startEdit}>{t("reports.bearbeiten")}</Button>)} />
            ) : (
              <div className="grid gap-4 md:grid-cols-12" data-grid>
                {tiles.map((tile, i) => (
                  <TileCard key={tile.id} tile={tile} info={metricsById.get(tile.metric)} cell={data?.results[tile.metric]} loading={loading || !data} range={range} gid={gid} preset={preset} custom={preset === "custom" ? custom : {}}
                    editing={editing} first={i === 0} last={i === tiles.length - 1} onMove={(d) => move(i, d)} onEdit={() => setDialog({ tile })}
                    onRemove={() => setDraft((l) => (l ?? []).filter((x) => x.id !== tile.id))} onWidth={(w) => upsert({ ...tile, w })} onRetry={() => load()} />
                ))}
              </div>
            )}
            {editing && tiles.length > 0 && <div className="print:hidden"><Button kind="glass" icon={<Plus size={15} />} onClick={() => setDialog({ tile: null })}>{t("reports.kachel_hinzufuegen")}</Button></div>}
            {isResult(data?.results[tiles[0]?.metric]) && <div className="text-[11.5px] text-fg-subtle print:hidden">{t("reports.rechte_hinweis")}</div>}
          </>
        )}
      </PageBody>

      {dialog === "new" && <NewDashboardDialog onCreate={create} onClose={() => setDialog(null)} />}
      {dialog === "share" && dash && <ShareDialog dash={dash} roles={guild.roles ?? []} onClose={() => setDialog(null)}
        onSave={async (v) => { try { await patch(v); setDialog(null); toast(t("reports.gespeichert")); } catch (e: any) { toast(e.message, { kind: "error" }); } }} />}
      {dialog === "schedule" && dash && <ScheduleDialog gid={gid} dash={dash} channels={guild.channels ?? []} canChannel={canChannel} meId={me?.id ?? ""} onClose={() => setDialog(null)} />}
      {dialog && typeof dialog === "object" && <TileDialog gid={gid} metrics={metrics} tile={dialog.tile} preset={preset} custom={preset === "custom" ? custom : {}} onClose={() => setDialog(null)} onSave={(tile) => { upsert(tile); setDialog(null); }} />}
    </div>
  );
}
