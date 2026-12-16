// Datenbank Plus: berechnete Zellen, Verknüpfungen, gespeicherte Ansichten, Import, Massenbearbeitung, Formular, Webhooks & API.
import { t as tr, getLocale } from "../i18n";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Plus, X, Link2, Bookmark, Upload, FileSpreadsheet, Pencil, Copy, RefreshCw, Webhook, KeyRound, Trash2, Globe, Send, AlertTriangle, Check, Search, ClipboardList } from "lucide-react";
import { api } from "../api";
import { Modal, Button, Input, Select, Toggle, Tabs, Badge, EmptyState, IconButton, Spinner, toast, confirmDialog, Switch } from "../components/ui";
import { motion, AnimatePresence, springSnappy } from "../design/motion";
import { playUi } from "../design/sounds";
import { type Field, type Row, isErr, fieldIcon, FIELD_TYPES, fmtNum, OptionPill, CheckBox } from "./dbShared";
import { FieldInput } from "./RecordSheet";
import { parseCsv } from "./csv";

export const ROLLUP_FNS: [string, string][] = [["count", tr("workspaceDbExtras.anzahl_verknuepfungen")], ["countValues", tr("workspaceDbExtras.anzahl_ausgefuellt")], ["sum", "Summe"], ["avg", "Durchschnitt"], ["min", "Minimum"], ["max", "Maximum"], ["checked", "Anzahl abgehakt"], ["percentChecked", "Prozent abgehakt"], ["earliest", tr("workspaceDbExtras.fruehestes_datum")], ["latest", tr("workspaceDbExtras.spaetestes_datum")], ["list", tr("workspaceDbExtras.liste_der_werte")]];

export function fmtCalc(f: Field, v: any): string {
  if (v == null || v === "") return "";
  if (typeof v === "boolean") return v ? tr("databaseView.ja") : "Nein";
  if (typeof v === "number") {
    if (f.format === "currency") return v.toLocaleString(getLocale(), { style: "currency", currency: "EUR" });
    if (f.format === "percent") return fmtNum(v) + " %";
    return fmtNum(v);
  }
  return String(v);
}

/** Schreibgeschützte Zelle für Formel- und Rollup-Felder. */
export function CalcCell({ r, f }: { r: Row; f: Field }) {
  const c = r.computed?.[f.id];
  if (isErr(c)) return <div className="h-10 px-3 flex items-center gap-1.5 text-danger text-[12.5px]" title={c.error}><AlertTriangle size={13} />{tr("designsounds.fehler")}</div>;
  const num = typeof c === "number";
  return <div className={`h-10 px-3 flex items-center min-w-0 text-fg-strong ${num ? "justify-end tabular-nums" : ""}`} title={tr("workspaceDbExtras.berechnet_nicht_direkt_bearbeitbar")}><span className="truncate">{fmtCalc(f, c)}</span></div>;
}

// ---------------------------------------------------------------- Verknüpfungen
export function RelationPicker({ tableId, field, value, links, onChange, compact }: { tableId: string; field: Field; value: string[]; links: { id: string; title: string }[]; onChange: (v: string[]) => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [opts, setOpts] = useState<{ id: string; title: string }[] | null>(null);
  const [tname, setTname] = useState("");
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    setOpts(null);
    api(`/tables/${tableId}/relation-options?field=${field.id}`).then((r) => { setOpts(r.options); setTname(r.table.name); }).catch((e) => { toast(e.message, { kind: "error" }); setOpen(false); });
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    window.addEventListener("mousedown", h); window.addEventListener("keydown", k, true);
    return () => { window.removeEventListener("mousedown", h); window.removeEventListener("keydown", k, true); };
  }, [open]);
  const titleOf = (id: string) => links.find((l) => l.id === id)?.title ?? opts?.find((o) => o.id === id)?.title ?? "…";
  const shown = (opts ?? []).filter((o) => !q || o.title.toLowerCase().includes(q.toLowerCase()));
  return (
    <div ref={ref} className="relative min-w-0">
      <div className={`flex flex-wrap items-center gap-1 ${compact ? "h-10 px-2.5 overflow-hidden flex-nowrap" : "min-h-9 py-1"}`}>
        {value.map((id) => (
          <span key={id} className="inline-flex items-center gap-1 h-5 pl-2 pr-1 rounded-full text-[11.5px] font-medium bg-brand/12 text-fg-strong whitespace-nowrap max-w-40" style={{ background: "color-mix(in oklab, var(--brand) 14%, transparent)" }}>
            <span className="truncate">{titleOf(id)}</span>
            {!compact && <button aria-label={tr("workspaceDbExtras.verknuepfung_entfernen")} onClick={() => onChange(value.filter((x) => x !== id))} className="opacity-60 hover:opacity-100"><X size={11} /></button>}
          </span>
        ))}
        <button onClick={() => setOpen(!open)} aria-label={tr("workspaceDbExtras.name_verknuepfung_hinzufuegen", { name: field.name })} className={`press h-5 px-1.5 rounded-full text-[11.5px] text-fg-muted hover:text-fg-strong hover:bg-bg-hover flex items-center gap-1 ${compact && value.length ? "opacity-0 group-hover/row:opacity-100" : ""}`}><Plus size={11} />{value.length ? "" : tr("workspaceDbExtras.verknuepfen")}</button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div className="absolute top-full left-0 mt-1 z-40 w-64 glass-strong shadow-3 rounded-xl p-2" initial={{ opacity: 0, y: -4, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={springSnappy}>
            <div className="section-label px-1 pb-1">Einträge aus „{tname || "…"}“</div>
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("chatChatPanel.suchen")} className="field !h-8 text-[13px] mb-1" />
            <div className="max-h-52 overflow-y-auto">
              {!opts && <div className="p-3 flex justify-center"><Spinner /></div>}
              {opts && !shown.length && <div className="text-[12.5px] text-fg-subtle px-2 py-3">{tr("workspaceDbExtras.keine_eintraege_gefunden")}</div>}
              {shown.map((o) => {
                const on = value.includes(o.id);
                return (
                  <button key={o.id} onClick={() => onChange(on ? value.filter((x) => x !== o.id) : [...value, o.id])} className="w-full h-8 px-2 rounded-lg flex items-center gap-2 text-[13px] hover:bg-bg-hover text-left">
                    <span className="w-4 flex justify-center">{on && <Check size={13} className="text-brand" />}</span><span className="truncate">{o.title}</span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Zusatz-Einstellungen eines Feldes im Feld-Editor (Formel, Verknüpfung, Rollup, Zahlenformat). */
export function FieldConfig({ field, fields, tables, onChange }: { field: Field; fields: Field[]; tables: any[]; onChange: (p: Partial<Field>) => void }) {
  const others = fields.filter((f) => f.id !== field.id);
  let fmt: ReactNode = null;
  if (field.type === "number" || field.type === "formula" || field.type === "rollup") {
    fmt = (
      <Select label="Format" value={field.format ?? "plain"} onChange={(e: any) => onChange({ format: e.target.value })}>
        <option value="plain">{tr("workspaceDbExtras.zahl")}</option><option value="currency">Euro</option><option value="percent">{tr("workspaceDbExtras.prozent")}</option>
      </Select>
    );
  }
  if (field.type === "formula") return (
    <div className="col-span-2 flex flex-col gap-2">
      <label className="text-[12.5px] font-medium text-fg-muted">{tr("workspaceDbExtras.formel")}</label>
      <textarea className="field font-mono text-[13px] !h-auto py-2" rows={2} defaultValue={field.formula ?? ""} aria-label={tr("workspaceDbExtras.formel")} placeholder="{Preis} * {Menge}" spellCheck={false} onBlur={(e) => onChange({ formula: e.target.value })} />
      <div className="flex flex-wrap gap-1">{others.filter((f) => f.type !== "relation").map((f) => <span key={f.id} className="h-5 px-1.5 rounded-md bg-bg-3 text-[11.5px] text-fg-muted font-mono">{`{${f.name}}`}</span>)}</div>
      <p className="text-[11.5px] text-fg-subtle">Funktionen: IF, AND, OR, SUM, AVG, MIN, MAX, ROUND, CONCAT, UPPER, LEN, CONTAINS, TODAY, DATEDIFF, DATEADD … · Rechnen mit + − * / ^, Text verbinden mit &amp;</p>
      {fmt}
    </div>
  );
  if (field.type === "relation") return (
    <div className="col-span-2">
      <Select label={tr("workspaceDbExtras.verweist_auf_tabelle")} value={field.relationTable ?? ""} onChange={(e: any) => onChange({ relationTable: e.target.value })}>
        <option value="">{tr("workspaceDbExtras.tabelle_waehlen")}</option>{tables.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </Select>
    </div>
  );
  if (field.type === "rollup") {
    const rels = others.filter((f) => f.type === "relation");
    const rel = rels.find((f) => f.id === field.rollupRelation);
    const target = tables.find((t) => t.id === rel?.relationTable);
    return (
      <div className="col-span-2 grid grid-cols-3 gap-2">
        {!rels.length && <p className="col-span-3 text-[12.5px] text-warn">{tr("workspaceDbExtras.lege_zuerst_ein_feld_vom")}</p>}
        <Select label={tr("workspaceDbExtras.ueber_verknuepfung")} value={field.rollupRelation ?? ""} onChange={(e: any) => onChange({ rollupRelation: e.target.value, rollupField: "" })}><option value="">{tr("workspaceDbExtras.waehlen")}</option>{rels.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select>
        <Select label={tr("workspaceDbExtras.feld")} value={field.rollupField ?? ""} onChange={(e: any) => onChange({ rollupField: e.target.value })}><option value="">(Titel)</option>{(target?.fields ?? []).map((f: Field) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select>
        <Select label={tr("workspaceDbExtras.berechnung")} value={field.rollupFn ?? "count"} onChange={(e: any) => onChange({ rollupFn: e.target.value })}>{ROLLUP_FNS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        <div className="col-span-3">{fmt}</div>
      </div>
    );
  }
  return field.type === "number" ? <div className="col-span-2">{fmt}</div> : null;
}

// ---------------------------------------------------------------- Gespeicherte Ansichten
export type ViewCfg = { view?: string; filters?: any[]; sort?: any; groupBy?: string | null; hidden?: string[]; aggs?: Record<string, string>; kanbanField?: string | null };
export function ViewsBar({ views, activeId, dirty, onPick, onSave, onUpdate, onRename, onDelete, canEdit }: {
  views: { id: string; name: string; config: ViewCfg }[]; activeId: string | null; dirty: boolean; onPick: (v: { id: string; config: ViewCfg } | null) => void;
  onSave: (name: string) => void; onUpdate: (id: string) => void; onRename: (id: string, name: string) => void; onDelete: (id: string) => void; canEdit: boolean;
}) {
  const [naming, setNaming] = useState<null | { id?: string; name: string }>(null);
  const tab = (on: boolean) => `press h-7 px-3 rounded-full text-[12.5px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${on ? "bg-bg-active text-fg-strong" : "text-fg-muted hover:text-fg-strong hover:bg-bg-hover"}`;
  return (
    <div className="px-4 md:px-5 pb-2 flex items-center gap-1 overflow-x-auto shrink-0" role="tablist" aria-label={tr("workspaceDbExtras.gespeicherte_ansichten")}>
      <button role="tab" aria-selected={!activeId} className={tab(!activeId)} onClick={() => onPick(null)}>{tr("workspaceDbExtras.alle_eintraege")}</button>
      {views.map((v) => (
        <span key={v.id} className="group/v relative flex items-center">
          <button role="tab" aria-selected={activeId === v.id} className={tab(activeId === v.id)} onClick={() => onPick(v)}><Bookmark size={12} />{v.name}{activeId === v.id && dirty && <span className="w-1.5 h-1.5 rounded-full bg-warn" title={tr("settingskit.ungespeicherte_aenderungen")} />}</button>
          {canEdit && activeId === v.id && (
            <span className="flex items-center ml-0.5">
              {dirty && <IconButton label={tr("workspaceDbExtras.ansicht_aktualisieren")} size="sm" onClick={() => onUpdate(v.id)}><Check size={13} /></IconButton>}
              <IconButton label={tr("workspaceDbExtras.ansicht_umbenennen")} size="sm" onClick={() => setNaming({ id: v.id, name: v.name })}><Pencil size={12} /></IconButton>
              <IconButton label={tr("workspaceDbExtras.ansicht_loeschen")} size="sm" tone="danger" onClick={() => onDelete(v.id)}><Trash2 size={12} /></IconButton>
            </span>
          )}
        </span>
      ))}
      {canEdit && <button className={`${tab(false)} !text-brand`} onClick={() => setNaming({ name: "" })}><Plus size={12} />{tr("tasksView.ansicht_speichern")}</button>}
      {naming && (
        <Modal title={naming.id ? tr("workspaceDbExtras.ansicht_umbenennen") : tr("tasksView.ansicht_speichern")} subtitle={naming.id ? undefined : tr("workspaceDbExtras.filter_sortierung_gruppierung_und_darstellung")} size="sm" icon={<Bookmark size={18} />} onClose={() => setNaming(null)}
          footer={<><Button kind="secondary" onClick={() => setNaming(null)}>{tr("chatChatDialogs.abbrechen")}</Button><Button disabled={!naming.name.trim()} onClick={() => { naming.id ? onRename(naming.id, naming.name.trim()) : onSave(naming.name.trim()); setNaming(null); }}>{tr("chatMessageItem.speichern")}</Button></>}>
          <Input autoFocus label={tr("workspaceDbExtras.name_der_ansicht")} value={naming.name} onChange={(e) => setNaming({ ...naming, name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && naming.name.trim()) { naming.id ? onRename(naming.id, naming.name.trim()) : onSave(naming.name.trim()); setNaming(null); } }} />
        </Modal>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Import
export function ImportModal({ table, onClose, onDone }: { table: any; onClose: () => void; onDone: () => void }) {
  const fields: Field[] = table.fields.filter((f: Field) => f.type !== "formula" && f.type !== "rollup" && f.type !== "file");
  const [csv, setCsv] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [hasHeader, setHasHeader] = useState(true);
  const [mapping, setMapping] = useState<(string | null)[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);
  const parsed = useMemo(() => (csv ? parseCsv(csv) : []), [csv]);
  const header = hasHeader ? parsed[0] ?? [] : (parsed[0] ?? []).map((_, i) => `Spalte ${i + 1}`);
  const body = hasHeader ? parsed.slice(1) : parsed;
  useEffect(() => {
    if (!csv) return;
    const used = new Set<string>();
    setMapping(header.map((h) => { const l = h.trim().toLowerCase(); const f = hasHeader ? fields.find((x) => !used.has(x.id) && (x.name.toLowerCase() === l || x.id.toLowerCase() === l)) : undefined; if (f) used.add(f.id); return f?.id ?? null; }));
  }, [csv, hasHeader]);
  const load = async (file: File) => {
    if (file.size > 15 * 1024 * 1024) { toast(tr("workspaceDbExtras.die_datei_ist_groesser_als"), { kind: "error" }); return; }
    setFileName(file.name); setCsv(await file.text());
  };
  const run = async () => {
    setBusy(true);
    try {
      const r = await api(`/tables/${table.id}/import`, { body: { csv, mapping, hasHeader } });
      setResult(r); playUi("success"); onDone();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const mapped = mapping.filter(Boolean).length;
  return (
    <Modal title={tr("crmView.csv_importieren")} subtitle={tr("workspaceDbExtras.zeilen_werden_an_name_angehaengt", { name: table.name })} icon={<Upload size={18} />} size="lg" onClose={onClose}
      footer={result ? <Button onClick={onClose}>{tr("callControls.fertig")}</Button> : <><Button kind="secondary" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button><Button loading={busy} disabled={!csv || !mapped || !body.length} onClick={run}>{body.length ? `${body.length} Zeilen importieren` : tr("calendarFeedDialog.importieren")}</Button></>}>
      {result ? (
        <div className="flex flex-col gap-2 py-2">
          <div className="text-[15px] text-fg-strong font-semibold">{tr("workspaceDbExtras.created_eintraege_importiert", { created: result.created })}</div>
          {result.skipped > 0 && <div className="text-[13px] text-fg-muted">{tr("workspaceDbExtras.skipped_zeilen_uebersprungen", { skipped: result.skipped })}</div>}
          <ul className="text-[12.5px] text-fg-muted list-disc pl-5 max-h-40 overflow-auto">{result.errors.map((e: any) => <li key={e.row}>{tr("workspaceDbExtras.zeile_row_error", { row: e.row, error: e.error })}</li>)}</ul>
        </div>
      ) : !csv ? (
        <label className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-[var(--field-border-hover)] py-10 cursor-pointer hover:border-brand/60 transition-colors"
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) load(f); }}>
          <FileSpreadsheet size={30} className="text-fg-subtle" />
          <div className="text-[14px] text-fg-strong font-medium">{tr("workspaceDbExtras.csv_datei_auswaehlen_oder_hierher")}</div>
          <div className="text-[12.5px] text-fg-muted text-center max-w-sm">Trennzeichen (; , Tab) und deutsche Zahlen- und Datumsformate werden erkannt. Bis zu 5000 Zeilen.</div>
          <input type="file" accept=".csv,.tsv,.txt,text/csv" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = ""; }} />
        </label>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3 text-[13px]"><span className="text-fg-strong font-medium truncate">{fileName}</span><span className="text-fg-muted">{tr("plural.rows", { count: body.length })}</span><div className="flex-1" />
            <Toggle checked={hasHeader} onChange={setHasHeader} label={tr("workspaceDbExtras.erste_zeile_ist_kopfzeile")} /></div>
          <div className="rounded-xl border border-[var(--separator)] overflow-hidden">
            {header.map((h, i) => (
              <div key={i} className="grid grid-cols-[1fr_24px_1fr] items-center gap-2 px-3 py-1.5 border-b border-[var(--separator)] last:border-0">
                <div className="min-w-0"><div className="text-[13px] text-fg-strong truncate">{h || `Spalte ${i + 1}`}</div><div className="text-[11.5px] text-fg-subtle truncate">{body[0]?.[i]}</div></div>
                <span className="text-fg-subtle">→</span>
                <select aria-label={`Zuordnung ${h}`} className="field !h-8 text-[13px]" value={mapping[i] ?? ""} onChange={(e) => setMapping(mapping.map((m, j) => (j === i ? e.target.value || null : m)))}>
                  <option value="">{tr("workspaceDbExtras.nicht_importieren")}</option>{fields.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
            ))}
          </div>
          {!mapped && <p className="text-[12.5px] text-warn">{tr("workspaceDbExtras.ordne_mindestens_eine_spalte_einem")}</p>}
          <button className="text-[12.5px] text-fg-muted hover:text-fg self-start" onClick={() => setCsv(null)}>{tr("workspaceDbExtras.andere_datei_waehlen")}</button>
        </div>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------- Massenbearbeitung
export function BulkEditModal({ table, ids, people, guildId, onClose, onDone }: { table: any; ids: string[]; people: any[]; guildId: string | null; onClose: () => void; onDone: () => void }) {
  const fields: Field[] = table.fields.filter((f: Field) => !["formula", "rollup", "relation", "file"].includes(f.type));
  const [fid, setFid] = useState(fields[1]?.id ?? fields[0]?.id ?? "");
  const [value, setValue] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const f = fields.find((x) => x.id === fid);
  const run = async () => {
    setBusy(true);
    try { const r = await api(`/tables/${table.id}/rows/bulk`, { body: { ids, set: { [fid]: value } } }); toast(tr("workspaceDbExtras.updated_eintraege_geaendert", { updated: r.updated }), { kind: "success" }); onDone(); onClose(); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Modal title={tr("workspaceDbExtras.length_eintraege_bearbeiten", { length: ids.length })} subtitle={tr("workspaceDbExtras.der_neue_wert_wird_in")} icon={<Pencil size={18} />} size="sm" onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button><Button loading={busy} onClick={run}>{tr("workspaceDbExtras.auf_length_anwenden", { length: ids.length })}</Button></>}>
      <Select label={tr("workspaceDbExtras.feld")} value={fid} onChange={(e: any) => { setFid(e.target.value); setValue(null); }}>{fields.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
      {f && <div className="mt-3"><div className="text-[12.5px] font-medium text-fg-muted mb-1">{tr("workspaceDbExtras.neuer_wert")} <span className="text-fg-subtle font-normal">(leer = Feld leeren)</span></div>
        <FieldInput key={f.id} f={f} value={value} onChange={setValue} people={people} guildId={guildId} /></div>}
    </Modal>
  );
}

// ---------------------------------------------------------------- Formular (interne Ansicht + Einstellungen für den öffentlichen Link)
export function FormPanel({ table, people, guildId, canManage, onSubmitted }: { table: any; people: any[]; guildId: string | null; canManage: boolean; onSubmitted: () => void }) {
  const [cfg, setCfg] = useState<any>(null);
  const [vals, setVals] = useState<Record<string, any>>({});
  const [busy, setBusy] = useState(false);
  const [settings, setSettings] = useState(false);
  const [sent, setSent] = useState(false);
  const load = () => api(`/tables/${table.id}/form`).then(setCfg).catch((e) => toast(e.message, { kind: "error" }));
  useEffect(() => { load(); }, [table.id, table.fields]);
  if (!cfg) return <div className="p-10 flex justify-center"><Spinner /></div>;
  const fields: Field[] = cfg.fieldIds.map((id: string) => table.fields.find((f: Field) => f.id === id)).filter(Boolean);
  const missing = fields.filter((f) => cfg.requiredIds.includes(f.id) && (vals[f.id] == null || vals[f.id] === "" || (Array.isArray(vals[f.id]) && !vals[f.id].length)));
  const submit = async () => {
    if (missing.length) { toast(tr("workspaceDbExtras.bitte_fuelle_v_aus", { v: missing[0].name }), { kind: "error" }); return; }
    setBusy(true);
    try { await api(`/tables/${table.id}/rows`, { body: vals }); setSent(true); setVals({}); playUi("success"); onSubmitted(); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <div className="max-w-xl mx-auto py-6">
      <div className="surface rounded-2xl p-6">
        <div className="flex items-start gap-2">
          <div className="flex-1 min-w-0"><h2 className="text-[20px] font-semibold text-fg-strong tracking-tight" style={{ fontFamily: "var(--font-display)" }}>{cfg.title}</h2>
            {cfg.description && <p className="text-[13.5px] text-fg-muted mt-1 whitespace-pre-wrap">{cfg.description}</p>}</div>
          {canManage && <Button kind="secondary" size="sm" icon={<Globe size={13} />} onClick={() => setSettings(true)}>{cfg.enabled ? tr("workspaceDbExtras.oeffentlich") : tr("workspaceDbExtras.teilen_anpassen")}</Button>}
        </div>
        {sent ? (
          <div className="py-10 text-center"><div className="w-12 h-12 mx-auto rounded-full bg-ok/15 text-ok flex items-center justify-center mb-3"><Check size={24} /></div>
            <div className="font-semibold text-fg-strong">{tr("workspaceDbExtras.eintrag_angelegt")}</div><div className="text-[13px] text-fg-muted mt-1">{cfg.successText}</div>
            <Button className="mt-4" kind="secondary" onClick={() => setSent(false)}>{tr("workspaceDbExtras.weiteren_eintrag_erfassen")}</Button></div>
        ) : (
          <form className="mt-5 flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            {fields.map((f) => { const I = fieldIcon(f.type); return (
              <div key={f.id}><div className="flex items-center gap-1.5 text-[13px] font-medium text-fg mb-1.5"><I size={13} className="text-fg-subtle" />{f.name}{cfg.requiredIds.includes(f.id) && <span className="text-danger">*</span>}</div>
                <FieldInput f={f} value={vals[f.id]} onChange={(v) => setVals((p) => ({ ...p, [f.id]: v }))} people={people} guildId={guildId} /></div>
            ); })}
            {!fields.length && <EmptyState icon={<ClipboardList size={22} />} title={tr("workspaceDbExtras.keine_felder_im_formular")} text={tr("workspaceDbExtras.waehle_unter_teilen_anpassen_aus")} />}
            <Button type="submit" loading={busy} disabled={!fields.length} className="self-start">{cfg.submitLabel}</Button>
          </form>
        )}
      </div>
      {settings && <FormSettings table={table} cfg={cfg} onClose={() => setSettings(false)} onChange={setCfg} />}
    </div>
  );
}

function FormSettings({ table, cfg, onClose, onChange }: { table: any; cfg: any; onClose: () => void; onChange: (c: any) => void }) {
  const [c, setC] = useState(cfg);
  const [busy, setBusy] = useState(false);
  const avail: Field[] = c.available.map((id: string) => table.fields.find((f: Field) => f.id === id)).filter(Boolean);
  const url = c.path ? location.origin + c.path : "";
  const save = async (extra: any = {}) => {
    setBusy(true);
    try { const r = await api(`/tables/${table.id}/form`, { method: "PUT", body: { enabled: c.enabled, title: c.title, description: c.description, fieldIds: c.fieldIds, requiredIds: c.requiredIds, submitLabel: c.submitLabel, successText: c.successText, ...extra } }); setC(r); onChange(r); toast(tr("workspaceDbExtras.formular_gespeichert"), { kind: "success" }); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const toggleField = (id: string) => setC({ ...c, fieldIds: c.fieldIds.includes(id) ? c.fieldIds.filter((x: string) => x !== id) : [...c.fieldIds, id], requiredIds: c.requiredIds.filter((x: string) => x !== id || c.fieldIds.includes(id) === false) });
  return (
    <Modal title={tr("workspaceDbExtras.formular_teilen_anpassen")} subtitle={tr("workspaceDbExtras.auch_personen_ohne_konto_koennen")} icon={<Globe size={18} />} size="lg" onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>{tr("callRoster.schliessen")}</Button><Button loading={busy} onClick={() => save()}>{tr("chatMessageItem.speichern")}</Button></>}>
      <Input label={tr("calendarEventDialog.titel")} value={c.title} onChange={(e) => setC({ ...c, title: e.target.value })} />
      <Textarea2 label={tr("guildSettings.beschreibung")} value={c.description} onChange={(v) => setC({ ...c, description: v })} />
      <div className="grid grid-cols-2 gap-3 mt-2"><Input label={tr("workspaceDbExtras.button_text")} value={c.submitLabel} onChange={(e) => setC({ ...c, submitLabel: e.target.value })} /><Input label={tr("workspaceDbExtras.text_nach_dem_absenden")} value={c.successText} onChange={(e) => setC({ ...c, successText: e.target.value })} /></div>
      <div className="section-label mt-4 mb-1">{tr("workspaceDbExtras.felder_im_formular")}</div>
      <div className="rounded-xl border border-[var(--separator)] divide-y divide-[var(--separator)]">
        {avail.map((f) => { const on = c.fieldIds.includes(f.id); return (
          <div key={f.id} className="flex items-center gap-3 px-3 h-10"><CheckBox checked={on} label={`${f.name} anzeigen`} onChange={() => toggleField(f.id)} /><span className="flex-1 text-[13.5px] truncate">{f.name}</span>
            {on && <label className="flex items-center gap-1.5 text-[12.5px] text-fg-muted">{tr("workspaceDbExtras.pflicht")}<Switch checked={c.requiredIds.includes(f.id)} onChange={(v) => setC({ ...c, requiredIds: v ? [...c.requiredIds, f.id] : c.requiredIds.filter((x: string) => x !== f.id) })} /></label>}</div>
        ); })}
      </div>
      <p className="text-[12px] text-fg-subtle mt-1">{tr("workspaceDbExtras.verknuepfungen_personen_dateien_und_berechnete")}</p>
      <div className="mt-4 surface rounded-xl p-3">
        <Toggle checked={c.enabled} onChange={(v) => { setC({ ...c, enabled: v }); save({ enabled: v }); }} label={tr("workspaceDbExtras.oeffentlicher_link_aktiv")} description={tr("workspaceDbExtras.jeder_mit_dem_link_kann")} />
        {c.enabled && url && (
          <div className="mt-2 flex items-center gap-2"><input readOnly className="field !h-8 text-[12.5px] font-mono" value={url} onFocus={(e) => e.target.select()} aria-label={tr("workspaceDbExtras.oeffentlicher_link")} />
            <Button size="sm" kind="secondary" icon={<Copy size={13} />} onClick={() => { navigator.clipboard?.writeText(url); toast(tr("calendarFeedDialog.link_kopiert"), { kind: "success" }); }}>{tr("modals.kopieren")}</Button>
            <IconButton label={tr("workspaceDbExtras.neuen_link_erzeugen")} size="sm" onClick={async () => { if (await confirmDialog({ title: "Neuen Link erzeugen?", text: tr("workspaceDbExtras.der_bisherige_link_funktioniert_danach"), confirm: tr("connectorsProviderSheet.neu_erzeugen") })) save({ rotate: true }); }}><RefreshCw size={14} /></IconButton></div>
        )}
        {c.submissions > 0 && <div className="text-[12px] text-fg-subtle mt-2">{tr("workspaceDbExtras.submissions_antworten_ueber_den_oeffentlichen", { submissions: c.submissions })}</div>}
      </div>
    </Modal>
  );
}
function Textarea2({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <label className="block mt-2"><span className="text-[12.5px] font-medium text-fg-muted">{label}</span><textarea className="field !h-auto py-2 mt-1" rows={2} value={value} maxLength={1000} onChange={(e) => onChange(e.target.value)} /></label>;
}

// ---------------------------------------------------------------- Webhooks & API
export function IntegrationsModal({ table, onClose }: { table: any; onClose: () => void }) {
  const [tab, setTab] = useState<"hooks" | "api">("hooks");
  const [hooks, setHooks] = useState<any[] | null>(null);
  const [keys, setKeys] = useState<any[] | null>(null);
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [write, setWrite] = useState(false);
  const [secret, setSecret] = useState<{ label: string; value: string } | null>(null);
  const load = () => { api(`/tables/${table.id}/hooks`).then(setHooks).catch((e) => toast(e.message, { kind: "error" })); api(`/tables/${table.id}/api-keys`).then(setKeys).catch(() => {}); };
  useEffect(load, [table.id]);
  const copy = (t: string) => { navigator.clipboard?.writeText(t); toast(tr("channelSettings.kopiert"), { kind: "success" }); };
  return (
    <Modal title="Webhooks & API" subtitle={tr("workspaceDbExtras.tabelle_name_mit_anderen_systemen", { name: table.name })} icon={<Webhook size={18} />} size="lg" onClose={onClose}>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "hooks", label: "Webhooks", count: hooks?.length }, { value: "api", label: tr("workspaceDbExtras.api_zugriff"), count: keys?.length }]} />
      {secret && (
        <div className="mt-3 rounded-xl p-3 bg-warn/10 border border-warn/30"><div className="text-[13px] font-medium text-fg-strong">{tr("workspaceDbExtras.label_wird_nur_jetzt_angezeigt", { label: secret.label })}</div>
          <div className="flex gap-2 mt-1.5"><input readOnly className="field !h-8 font-mono text-[12.5px]" value={secret.value} onFocus={(e) => e.target.select()} aria-label={secret.label} /><Button size="sm" icon={<Copy size={13} />} onClick={() => copy(secret.value)}>{tr("modals.kopieren")}</Button></div></div>
      )}
      {tab === "hooks" ? (
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-[12.5px] text-fg-muted">{tr("workspaceDbExtras.bei_neuen_geaenderten_oder_geloeschten")} <code>X-Nexus-Signature</code> = HMAC-SHA256 über „Zeitstempel.Body“ mit deinem Geheimnis).</p>
          <div className="flex gap-2"><input className="field !h-9" placeholder="https://example.com/hook" aria-label={tr("connectorsProviderSheet.webhook_url")} value={url} onChange={(e) => setUrl(e.target.value)} />
            <Button disabled={!/^https?:\/\//.test(url)} onClick={async () => { try { const r = await api(`/tables/${table.id}/hooks`, { body: { url } }); setSecret({ label: tr("workspaceDbExtras.signatur_geheimnis"), value: r.secret }); setUrl(""); load(); } catch (e: any) { toast(e.message, { kind: "error" }); } }}>{tr("guildSettings.hinzufuegen")}</Button></div>
          {hooks && !hooks.length && <EmptyState icon={<Webhook size={22} />} title={tr("workspaceDbExtras.noch_keine_webhooks")} text={tr("workspaceDbExtras.fuege_eine_url_hinzu_um")} />}
          {hooks?.map((h) => (
            <div key={h.id} className="surface rounded-xl p-3 flex items-center gap-3">
              <div className="min-w-0 flex-1"><div className="text-[13px] text-fg-strong truncate font-mono">{h.url}</div>
                <div className="text-[12px] text-fg-muted mt-0.5 flex gap-2 items-center">{h.lastStatus ? <Badge tone={h.lastStatus >= 200 && h.lastStatus < 300 ? "ok" : "danger"}>{h.lastStatus >= 200 && h.lastStatus < 300 ? `OK ${h.lastStatus}` : h.lastStatus || tr("designsounds.fehler")}</Badge> : <Badge>{tr("workspaceDbExtras.noch_nicht_ausgeloest")}</Badge>}{!h.active && <Badge tone="warn">pausiert</Badge>}</div></div>
              <Button size="sm" kind="secondary" icon={<Send size={12} />} onClick={async () => { try { const r = await api(`/hooks/${h.id}/test`, { body: {} }); toast(r.ok ? `Test zugestellt (${r.status})` : `Test fehlgeschlagen (${r.status || "keine Antwort"})`, { kind: r.ok ? "success" : "error" }); load(); } catch (e: any) { toast(e.message, { kind: "error" }); } }}>{tr("connectorsProviderSheet.testen")}</Button>
              <Switch checked={h.active} onChange={async (v) => { await api(`/hooks/${h.id}`, { method: "PATCH", body: { active: v } }); load(); }} label={tr("userSettings.aktiv")} />
              <IconButton label={tr("channelSettings.webhook_loeschen")} tone="danger" size="sm" onClick={async () => { await api(`/hooks/${h.id}`, { method: "DELETE" }); load(); }}><Trash2 size={14} /></IconButton>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-[12.5px] text-fg-muted">{tr("workspaceDbExtras.mit_einem_schluessel_koennen_externe")}</p>
          <div className="flex gap-2 items-center"><input className="field !h-9" placeholder={tr("workspaceDbExtras.name_z_b_website")} aria-label={tr("workspaceDbExtras.schluesselname")} value={name} onChange={(e) => setName(e.target.value)} />
            <label className="flex items-center gap-1.5 text-[12.5px] text-fg-muted whitespace-nowrap">{tr("forumView.schreiben")}<Switch checked={write} onChange={setWrite} /></label>
            <Button disabled={!name.trim()} icon={<KeyRound size={14} />} onClick={async () => { try { const r = await api(`/tables/${table.id}/api-keys`, { body: { name, canWrite: write } }); setSecret({ label: tr("connectorsProviderSheet.api_schluessel"), value: r.key }); setName(""); load(); } catch (e: any) { toast(e.message, { kind: "error" }); } }}>{tr("workspaceDbExtras.erzeugen")}</Button></div>
          {keys?.map((k) => (
            <div key={k.id} className="surface rounded-xl p-3 flex items-center gap-3"><KeyRound size={15} className="text-fg-subtle" /><div className="flex-1 min-w-0"><div className="text-[13.5px] text-fg-strong">{k.name} <Badge tone={k.canWrite ? "warn" : "neutral"}>{k.canWrite ? "lesen + schreiben" : "nur lesen"}</Badge></div><div className="text-[12px] text-fg-muted font-mono">{k.prefix}… · {k.lastUsedAt ? "zuletzt genutzt " + new Date(k.lastUsedAt).toLocaleDateString(getLocale()) : "noch nie genutzt"}</div></div>
              <IconButton label={tr("workspaceDbExtras.schluessel_loeschen")} tone="danger" size="sm" onClick={async () => { if (await confirmDialog({ title: "Schlüssel löschen?", text: tr("workspaceDbExtras.programme_mit_diesem_schluessel_verlieren"), confirm: tr("chatChatPanel.loeschen"), danger: true })) { await api(`/api-keys/${k.id}`, { method: "DELETE" }); load(); } }}><Trash2 size={14} /></IconButton></div>
          ))}
          <pre className="text-[12px] leading-relaxed bg-bg-3 rounded-xl p-3 overflow-auto font-mono text-fg-muted">{`curl ${location.origin}/api/v1/rows?limit=50 \\\n  -H "Authorization: Bearer nxk_…"\n\ncurl -X POST ${location.origin}/api/v1/rows \\\n  -H "Authorization: Bearer nxk_…" -H "Content-Type: application/json" \\\n  -d '{"${table.fields[0]?.id ?? "title"}": tr("settingsAdminPages.neuer_eintrag")}'`}</pre>
        </div>
      )}
    </Modal>
  );
}
void FIELD_TYPES; void OptionPill; void Search; void Link2; void useRef;
