import { t as tr, getLocale } from "../i18n";
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Database, Plus, Table2, Columns3, CalendarDays, History, Trash2, Settings2, Sparkles, Search, ArrowUpDown, ArrowUp, ArrowDown, Filter as FilterIcon, X, Download, Maximize2, LayoutGrid, ExternalLink, GripVertical, ClipboardList, Upload, Webhook, Layers, Pencil, ChevronRight } from "lucide-react";
import { useDeepLink } from "../deeplink";
import { api, getSocket, fmtTime } from "../api";
import { useTableCollab } from "../workspace/collab/useTableCollab";
import { PresenceBar, EditingNotice } from "../workspace/collab/PresenceBar";
import { CellMark } from "../workspace/collab/cellMarks";
import { useStore, can, P, type Channel } from "../store";
import { Modal, Button, Input, Textarea, IconButton, EmptyState, Skeleton, Avatar, toast, confirmDialog } from "../components/ui";
import { motion, AnimatePresence, spring, springSnappy } from "../design/motion";
import { playUi } from "../design/sounds";
import { type Field, type Row, type Filter, type Sort, FIELD_TYPES, fieldIcon, OptionPill, CheckBox, fmtNum, isImageUrl, fileNameOf, opsFor, applyFilters, downloadCsv, rv, isCalc } from "../workspace/dbShared";
import { CalcCell, RelationPicker, FieldConfig, ViewsBar, ImportModal, BulkEditModal, FormPanel, IntegrationsModal, fmtCalc, type ViewCfg } from "../workspace/DbExtras";
import { RecordSheet } from "../workspace/RecordSheet";
import { Kanban, CalendarView, Gallery } from "../workspace/DbBoards";

type ViewId = "table" | "kanban" | "calendar" | "gallery" | "form";
const VIEWS: [ViewId, typeof Table2, string][] = [["table", Table2, "Tabelle"], ["kanban", Columns3, "Kanban"], ["calendar", CalendarDays, "Kalender"], ["gallery", LayoutGrid, "Galerie"], ["form", ClipboardList, "Formular"]];

export default function DatabaseView({ channel }: { channel: Channel }) {
  const [table, setTable] = useState<any>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [view, setView] = useState<ViewId>(() => (localStorage.getItem("nexus.dbview." + channel.id) as ViewId) ?? "table");
  const [q, setQ] = useState("");
  const [hist, setHist] = useState<any[] | null>(null);
  const [editFields, setEditFields] = useState(false);
  const [askClaude, setAskClaude] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filters, setFilters] = useState<Filter[]>([]);
  const [sort, setSort] = useState<Sort>(null);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [focusRow, setFocusRow] = useState<string | null>(null);
  const [aggs, setAggs] = useState<Record<string, string>>({});
  const [tableGroup, setTableGroup] = useState<string | null>(null);
  const [savedViews, setSavedViews] = useState<{ id: string; name: string; config: ViewCfg }[]>([]);
  const [activeView, setActiveView] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [bulkEdit, setBulkEdit] = useState(false);
  const [integ, setInteg] = useState(false);
  const { members, guildId, me } = useStore();
  const collabRef = useRef<{ protect: (r: Row[]) => Row[] } | null>(null);
  const guildPerms = useStore((s) => s.guilds.find((g) => g.id === guildId)?.permissions);
  const canManage = can(channel.permissions ?? guildPerms, P.MANAGE_DATA);
  const people = members[guildId ?? ""] ?? [];
  const tableId = table?.id;
  const load = async () => {
    const t = await api(`/channels/${channel.id}/table`);
    const r = await api(`/tables/${t.id}/rows${q ? `?q=${encodeURIComponent(q)}` : ""}`);
    setTable(r.table); setRows(collabRef.current ? collabRef.current.protect(r.rows) : r.rows);
  };
  useEffect(() => { setTable(null); setSelected(new Set()); setFilters([]); setSort(null); setOpenId(null); setActiveView(null); setSavedViews([]); setTableGroup(null); setAggs({}); }, [channel.id]);
  useDeepLink({ channelId: channel.id }, (d) => { if (d.kind === "row") setOpenId(d.id); }); // Treffer → Zeile öffnen (Blatt erscheint, sobald die Zeilen geladen sind)
  const loadViews = () => tableId && api(`/tables/${tableId}/views`).then(setSavedViews).catch(() => {});
  useEffect(() => { loadViews(); }, [tableId]);
  useEffect(() => { const h = setTimeout(() => load().catch((e) => toast(e.message, { kind: "error" })), q ? 220 : 0); return () => clearTimeout(h); }, [channel.id, q]);
  useEffect(() => { localStorage.setItem("nexus.dbview." + channel.id, view); }, [view, channel.id]);
  useEffect(() => {
    const s = getSocket(); const h = (e: any) => e.tableId === tableId && (load(), loadViews());
    s.on("table:update", h); return () => { s.off("table:update", h); };
  }, [tableId, q]);
  const fields: Field[] = table?.fields ?? [];
  const shown = useMemo(() => applyFilters(rows, fields, filters, sort, people), [rows, fields, filters, sort, people]);
  // Live-Zusammenarbeit: Presence, markierte Zellen, Live-Änderungen, konfliktsichere Zell-Updates
  const collab = useTableCollab({ tableId, rows, setRows, fields, people, meId: me?.id, reload: load });
  collabRef.current = collab;

  const curCfg: ViewCfg = { view, filters, sort, groupBy: tableGroup, aggs, kanbanField: groupId };
  const active = savedViews.find((v) => v.id === activeView);
  const norm = (c?: ViewCfg) => JSON.stringify({ view: c?.view ?? "table", filters: (c?.filters ?? []).map((f: any) => [f.field, f.op, f.value]), sort: c?.sort ?? null, groupBy: c?.groupBy ?? null, aggs: c?.aggs ?? {}, kanbanField: c?.kanbanField ?? null });
  const dirty = !!active && norm(active.config) !== norm(curCfg);
  const applyCfg = (c?: ViewCfg) => {
    setView((c?.view as ViewId) ?? "table"); setFilters((c?.filters ?? []).map((f: any, i: number) => ({ id: Date.now() + i, field: f.field, op: f.op, value: f.value ?? "" })));
    setSort(c?.sort ?? null); setTableGroup(c?.groupBy ?? null); setAggs(c?.aggs ?? {}); setGroupId(c?.kanbanField ?? null);
  };
  const cleanCfg = () => ({ ...curCfg, filters: filters.map(({ field, op, value }) => ({ field, op, value })) });

  if (!table) return (
    <div className="flex-1 flex flex-col min-w-0">
      <div className="h-14 px-5 flex items-center gap-3"><Skeleton className="w-8 h-8 rounded-[9px]" /><Skeleton className="w-40 h-4" /></div>
      <div className="p-5 flex flex-col gap-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-9 rounded-lg" style={{ opacity: 1 - i * 0.13 }} />)}</div>
    </div>
  );

  const update = (rid: string, fid: string, v: any) => collab.saveCell(rid, fid, v);
  const addRow = async (init: Record<string, any> = {}) => {
    try {
      const r = await api(`/tables/${table.id}/rows`, { body: init });
      await load();
      if (view === "table") setFocusRow(r.id); else setOpenId(r.id);
    } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const deleteRows = async (ids: string[]) => {
    if (!ids.length) return;
    const ok = await confirmDialog({ title: ids.length === 1 ? "Eintrag löschen?" : tr("databaseView.length_eintraege_loeschen", { length: ids.length }), text: tr("databaseView.das_laesst_sich_im_aenderungsverlauf"), confirm: tr("chatChatPanel.loeschen"), danger: true });
    if (!ok) return;
    if (ids.length > 1) await api(`/tables/${table.id}/rows/bulk`, { body: { ids, delete: true } }).catch((e) => toast(e.message, { kind: "error" }));
    else await api(`/rows/${ids[0]}`, { method: "DELETE" }).catch(() => {});
    setSelected(new Set()); setOpenId(null);
    toast(ids.length === 1 ? tr("calendarTimeView.eintrag_geloescht") : tr("databaseView.length_eintraege_geloescht", { length: ids.length }), { kind: "success" });
    load();
  };
  const selectFields = fields.filter((f) => f.type === "select");
  const group = selectFields.find((f) => f.id === groupId) ?? selectFields[0];
  const dateField = fields.find((f) => f.type === "date");
  const openRow = rows.find((r) => r.id === openId);
  const exportCsv = (list: Row[]) => { downloadCsv(table.name, fields, list, people); toast(tr("databaseView.length_eintraege_als_csv_exportiert", { length: list.length }), { kind: "success" }); };

  return (
    <div className="flex-1 flex flex-col min-w-0 relative">
      <header className="min-h-14 px-4 md:px-5 py-1.5 flex items-center gap-x-3 gap-y-1 flex-wrap shrink-0">
        <div className="w-8 h-8 rounded-[9px] flex items-center justify-center text-brand shrink-0" style={{ background: "color-mix(in oklab, var(--brand) 15%, transparent)" }}><Database size={17} /></div>
        <div className="min-w-0 max-md:flex-1">
          <div className="font-semibold text-fg-strong tracking-tight truncate leading-tight">{table.name}</div>
          <div className="text-[12px] text-fg-muted leading-tight tabular-nums">{shown.length === rows.length ? tr("plural.items", { count: rows.length }) : tr("databaseView.length_von_length2_eintraegen", { length: shown.length, length2: rows.length })}</div>
        </div>
        <ViewSwitch value={view} onChange={setView} />
        <div className="flex-1 max-md:hidden" />
        <PresenceBar peers={collab.peers} />
        <div className="relative w-52 hidden lg:block">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("chatChatPanel.suchen")} className="field !h-8 !pl-8 text-[13px]" aria-label={tr("databaseView.eintraege_durchsuchen")} />
        </div>
        <IconButton label={tr("databaseView.claude_fragen")} onClick={() => setAskClaude(true)} className="!text-claude"><Sparkles size={17} /></IconButton>
        <IconButton label={tr("insights.als_csv_exportieren")} onClick={() => exportCsv(shown)}><Download size={17} /></IconButton>
        {canManage && <IconButton label={tr("crmView.csv_importieren")} onClick={() => setImporting(true)}><Upload size={17} /></IconButton>}
        {canManage && <IconButton label={tr("databaseView.webhooks_und_api")} onClick={() => setInteg(true)}><Webhook size={17} /></IconButton>}
        <IconButton label={tr("databaseView.felder")} onClick={() => setEditFields(true)}><Settings2 size={17} /></IconButton>
        <IconButton label={tr("connectorsHealth.verlauf")} onClick={async () => setHist(await api(`/tables/${table.id}/history`))}><History size={17} /></IconButton>
        <Button icon={<Plus size={15} />} onClick={() => addRow()} className="max-md:order-2 max-md:ml-auto">{tr("calendarView.neu")}</Button>
      </header>

      <ViewsBar views={savedViews} activeId={activeView} dirty={dirty} canEdit={canManage}
        onPick={(v) => { setActiveView(v?.id ?? null); applyCfg(v?.config); }}
        onSave={async (name) => { try { const r = await api(`/tables/${table.id}/views`, { body: { name, config: cleanCfg() } }); await loadViews(); setActiveView(r.id); toast(tr("databaseView.ansicht_gespeichert"), { kind: "success" }); } catch (e: any) { toast(e.message, { kind: "error" }); } }}
        onUpdate={async (id) => { await api(`/views/${id}`, { method: "PATCH", body: { config: cleanCfg() } }).catch((e) => toast(e.message, { kind: "error" })); loadViews(); toast(tr("databaseView.ansicht_aktualisiert"), { kind: "success" }); }}
        onRename={async (id, name) => { await api(`/views/${id}`, { method: "PATCH", body: { name } }).catch((e) => toast(e.message, { kind: "error" })); loadViews(); }}
        onDelete={async (id) => { if (await confirmDialog({ title: "Ansicht löschen?", text: tr("databaseView.die_eintraege_bleiben_erhalten"), confirm: tr("chatChatPanel.loeschen"), danger: true })) { await api(`/views/${id}`, { method: "DELETE" }); setActiveView(null); loadViews(); } }} />
      <Toolbar fields={fields} filters={filters} setFilters={setFilters} sort={sort} setSort={setSort} people={people}
        groupBy={view === "table" ? tableGroup : undefined} setGroupBy={setTableGroup}
        extra={view === "kanban" && selectFields.length > 1 ? (
          <label className="flex items-center gap-1.5 text-[12.5px] text-fg-muted">{tr("calendarTimeExtras.gruppieren_nach")}
            <select value={group?.id} onChange={(e) => setGroupId(e.target.value)} className="h-7 rounded-lg bg-bg-3 border border-[var(--separator)] px-2 text-[12.5px] text-fg-strong outline-none">{selectFields.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
          </label>
        ) : null} />

      <EditingNotice items={collab.notices} />
      <collab.Provider value={{ marks: collab.marks }}>
      <div className="flex-1 overflow-auto px-4 md:px-5 pb-5 relative" {...collab.handlers}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={view} className="min-h-full" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
            {view === "form" && <FormPanel table={table} people={people} guildId={guildId} canManage={canManage} onSubmitted={load} />}
            {view === "table" && (
              <TableGrid table={table} fields={fields} rows={shown} total={rows.length} people={people} sort={sort} setSort={setSort} selected={selected} setSelected={setSelected} groupBy={tableGroup} aggs={aggs} setAggs={setAggs}
                onUpdate={update} onOpen={(r) => setOpenId(r.id)} onAdd={() => addRow()} focusRow={focusRow} onFocused={() => setFocusRow(null)}
                onClearFilters={() => { setFilters([]); setQ(""); }} />
            )}
            {view === "kanban" && <Kanban fields={fields} rows={shown} people={people} group={group} onOpen={(r) => setOpenId(r.id)} onUpdate={update} onAdd={addRow} />}
            {view === "calendar" && <CalendarView fields={fields} rows={shown} people={people} dateField={dateField} onOpen={(r) => setOpenId(r.id)} onUpdate={update} onAdd={addRow} />}
            {view === "gallery" && <Gallery fields={fields} rows={shown} people={people} onOpen={(r) => setOpenId(r.id)} onUpdate={update} onAdd={addRow} />}
          </motion.div>
        </AnimatePresence>
      </div>
      </collab.Provider>
      {collab.dialog}

      {/* Mehrfachauswahl-Leiste */}
      <AnimatePresence>
        {selected.size > 0 && view === "table" && (
          <motion.div className="absolute bottom-5 left-1/2 -translate-x-1/2 glass-strong shadow-3 rounded-full pl-4 pr-1.5 h-11 flex items-center gap-1.5 z-20"
            initial={{ opacity: 0, y: 20, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.97 }} transition={spring}>
            <span className="text-[13px] font-medium text-fg-strong tabular-nums mr-2">{tr("databaseView.size_ausgewaehlt", { size: selected.size })}</span>
            <Button kind="ghost" size="sm" icon={<Download size={13} />} onClick={() => exportCsv(rows.filter((r) => selected.has(r.id)))}>CSV</Button>
            {canManage && <Button kind="ghost" size="sm" icon={<Pencil size={13} />} onClick={() => setBulkEdit(true)}>{tr("chatMessageItem.bearbeiten")}</Button>}
            <Button kind="ghost" size="sm" icon={<Trash2 size={13} />} className="!text-danger" onClick={() => deleteRows([...selected])}>{tr("chatChatPanel.loeschen")}</Button>
            <IconButton label={tr("tasksBulkBar.auswahl_aufheben")} size="sm" onClick={() => setSelected(new Set())}><X size={15} /></IconButton>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {openRow && <RecordSheet key={openRow.id} tableId={table.id} row={openRow} fields={fields} people={people} guildId={guildId} onClose={() => setOpenId(null)}
          onUpdate={(fid, v) => update(openRow.id, fid, v)} onDelete={() => deleteRows([openRow.id])} />}
      </AnimatePresence>
      {hist && <HistoryModal hist={hist} fields={fields} onClose={() => setHist(null)} />}
      {editFields && <FieldEditor table={table} guildId={guildId} onClose={() => { setEditFields(false); load(); }} />}
      {importing && <ImportModal table={table} onClose={() => setImporting(false)} onDone={load} />}
      {bulkEdit && <BulkEditModal table={table} ids={[...selected]} people={people} guildId={guildId} onClose={() => setBulkEdit(false)} onDone={() => { load(); setSelected(new Set()); }} />}
      {integ && <IntegrationsModal table={table} onClose={() => setInteg(false)} />}
      {askClaude && <AskClaude table={table} guildId={guildId} onClose={() => setAskClaude(false)} />}
    </div>
  );
}

// ---------------------------------------------------------------- Ansicht wählen (Buttons, damit sie per Rolle „button“ auffindbar sind)
function ViewSwitch({ value, onChange }: { value: ViewId; onChange: (v: ViewId) => void }) {
  return (
    <div className="inline-flex p-0.5 rounded-[10px] bg-bg-3 border border-[var(--separator)] md:ml-2 max-md:order-3">
      {VIEWS.map(([k, I, l]) => (
        <button key={k} aria-pressed={value === k} aria-label={l} onClick={() => { if (value !== k) playUi("tap"); onChange(k); }}
          className={`relative h-7 pointer-coarse:h-9 px-2.5 text-[13px] font-medium flex items-center gap-1.5 transition-colors ${value === k ? "text-fg-strong" : "text-fg-muted hover:text-fg"}`}>
          {value === k && <motion.span layoutId="db-view-pill" className="absolute inset-0 rounded-lg shadow-1" style={{ background: "var(--glass-strong)" }} transition={springSnappy} />}
          <I size={14} className="relative" /><span className="relative max-sm:hidden">{l}</span>
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Filter-/Sortier-Leiste
function Popover({ open, onClose, children, className = "" }: { open: boolean; onClose: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.parentElement?.contains(e.target as Node)) onClose(); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("mousedown", h); window.addEventListener("keydown", k);
    return () => { window.removeEventListener("mousedown", h); window.removeEventListener("keydown", k); };
  }, [open]);
  return (
    <AnimatePresence>
      {open && <motion.div ref={ref} className={`absolute top-full mt-1.5 left-0 z-30 glass-strong shadow-3 rounded-xl p-2 ${className}`}
        initial={{ opacity: 0, y: -4, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={springSnappy}>{children}</motion.div>}
    </AnimatePresence>
  );
}

const chip = "press h-7 px-2.5 rounded-full text-[12.5px] font-medium flex items-center gap-1.5 transition-colors";
function Toolbar({ fields, filters, setFilters, sort, setSort, people, extra, groupBy, setGroupBy }: { fields: Field[]; filters: Filter[]; setFilters: (f: Filter[]) => void; sort: Sort; setSort: (s: Sort) => void; people: any[]; extra?: ReactNode; groupBy?: string | null; setGroupBy?: (g: string | null) => void }) {
  const [grouping, setGrouping] = useState(false);
  const [adding, setAdding] = useState(false);
  const [sorting, setSorting] = useState(false);
  const [draft, setDraft] = useState<{ field: string; op: string; value: string }>({ field: fields[0]?.id ?? "", op: "", value: "" });
  const df = fields.find((f) => f.id === draft.field);
  const ops = df ? opsFor(df.type) : [];
  const op = ops.find((o) => o.id === draft.op) ?? ops[0];
  const label = (fl: Filter) => {
    const f = fields.find((x) => x.id === fl.field); const o = f && opsFor(f.type).find((x) => x.id === fl.op);
    const val = f?.type === "person" ? people.find((p) => p.id === fl.value)?.display_name ?? fl.value : f?.type === "date" && fl.value ? new Date(fl.value).toLocaleDateString(getLocale()) : fl.value;
    return <><b className="font-semibold">{f?.name}</b> {o?.label} {o?.needsValue && <span>„{val}“</span>}</>;
  };
  const addFilter = () => {
    if (!df || !op) return;
    if (op.needsValue && !draft.value) return;
    setFilters([...filters, { id: Date.now(), field: df.id, op: op.id, value: draft.value }]);
    setAdding(false); setDraft({ ...draft, value: "" });
  };
  const sf = sort && fields.find((f) => f.id === sort.field);
  return (
    <div className="px-4 md:px-5 pb-3 flex items-center gap-2 flex-wrap shrink-0 min-h-10">
      <div className="relative">
        <button className={`${chip} ${sort ? "bg-brand/15 text-brand" : "text-fg-muted hover:text-fg-strong hover:bg-bg-hover"}`} onClick={() => setSorting(!sorting)}>
          {sort ? (sort.dir === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} />}{sf ? sf.name : tr("databaseView.sortieren")}
          {sort && <span role="button" aria-label={tr("databaseView.sortierung_entfernen")} onClick={(e) => { e.stopPropagation(); setSort(null); }} className="ml-0.5 opacity-70 hover:opacity-100"><X size={12} /></span>}
        </button>
        <Popover open={sorting} onClose={() => setSorting(false)} className="w-56">
          <div className="section-label px-2 pb-1">{tr("databaseView.sortieren_nach")}</div>
          {fields.map((f) => {
            const I = fieldIcon(f.type);
            return (
              <div key={f.id} className="flex items-center gap-1">
                <span className="flex-1 flex items-center gap-2 px-2 h-8 text-[13px] text-fg truncate"><I size={13} className="text-fg-subtle shrink-0" />{f.name}</span>
                {(["asc", "desc"] as const).map((d) => (
                  <button key={d} aria-label={d === "asc" ? tr("databaseView.aufsteigend") : tr("databaseView.absteigend")} onClick={() => { setSort({ field: f.id, dir: d }); setSorting(false); }}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center ${sort?.field === f.id && sort.dir === d ? "bg-brand text-brand-fg" : "text-fg-muted hover:bg-bg-hover"}`}>{d === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />}</button>
                ))}
              </div>
            );
          })}
        </Popover>
      </div>
      {groupBy !== undefined && setGroupBy && (
        <div className="relative">
          <button className={`${chip} ${groupBy ? "bg-brand/15 text-brand" : "text-fg-muted hover:text-fg-strong hover:bg-bg-hover"}`} onClick={() => setGrouping(!grouping)}>
            <Layers size={13} />{groupBy ? `Gruppiert: ${fields.find((f) => f.id === groupBy)?.name ?? ""}` : tr("databaseView.gruppieren")}
            {groupBy && <span role="button" aria-label={tr("databaseView.gruppierung_entfernen")} onClick={(e) => { e.stopPropagation(); setGroupBy(null); }} className="ml-0.5 opacity-70 hover:opacity-100"><X size={12} /></span>}
          </button>
          <Popover open={grouping} onClose={() => setGrouping(false)} className="w-56">
            <div className="section-label px-2 pb-1">{tr("calendarTimeExtras.gruppieren_nach")}</div>
            {fields.filter((f) => !["file", "relation"].includes(f.type) || f.type === "relation").map((f) => { const I = fieldIcon(f.type); return (
              <button key={f.id} onClick={() => { setGroupBy(f.id); setGrouping(false); }} className={`w-full flex items-center gap-2 px-2 h-8 rounded-lg text-[13px] text-left hover:bg-bg-hover ${groupBy === f.id ? "text-brand font-medium" : "text-fg"}`}><I size={13} className="text-fg-subtle shrink-0" />{f.name}</button>
            ); })}
          </Popover>
        </div>
      )}
      <span className="w-px h-4 bg-[var(--separator)]" />
      <AnimatePresence initial={false}>
        {filters.map((fl) => (
          <motion.span key={fl.id} layout initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }} transition={springSnappy}
            className={`${chip} bg-brand/12 text-fg-strong`} style={{ background: "color-mix(in oklab, var(--brand) 13%, transparent)" }}>
            <FilterIcon size={12} className="text-brand" /><span className="truncate max-w-64">{label(fl)}</span>
            <button aria-label={tr("databaseView.filter_entfernen")} onClick={() => setFilters(filters.filter((x) => x.id !== fl.id))} className="opacity-60 hover:opacity-100"><X size={12} /></button>
          </motion.span>
        ))}
      </AnimatePresence>
      <div className="relative">
        <button className={`${chip} text-fg-muted hover:text-fg-strong hover:bg-bg-hover`} onClick={() => setAdding(!adding)}><Plus size={13} />Filter</button>
        <Popover open={adding} onClose={() => setAdding(false)} className="w-72 !p-3">
          <div className="flex flex-col gap-2">
            <select className="field !h-8 text-[13px]" value={draft.field} onChange={(e) => setDraft({ field: e.target.value, op: "", value: "" })}>{fields.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
            <select className="field !h-8 text-[13px]" value={op?.id} onChange={(e) => setDraft({ ...draft, op: e.target.value })}>{ops.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
            {op?.needsValue && df && (
              df.type === "select" || df.type === "multiselect" ? <select className="field !h-8 text-[13px]" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })}><option value="">{tr("databaseView.wert_waehlen")}</option>{df.options?.map((o) => <option key={o}>{o}</option>)}</select>
              : df.type === "person" ? <select className="field !h-8 text-[13px]" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })}><option value="">{tr("databaseView.person_waehlen")}</option>{people.map((p) => <option key={p.id} value={p.id}>{p.nick ?? p.display_name}</option>)}</select>
              : <input autoFocus className="field !h-8 text-[13px]" type={df.type === "number" ? "number" : df.type === "date" ? "date" : "text"} value={draft.value} placeholder={tr("databaseView.wert")} onChange={(e) => setDraft({ ...draft, value: e.target.value })} onKeyDown={(e) => e.key === "Enter" && addFilter()} />
            )}
            <Button size="sm" onClick={addFilter} disabled={op?.needsValue && !draft.value}>{tr("databaseView.filter_anwenden")}</Button>
          </div>
        </Popover>
      </div>
      {filters.length > 1 && <button className="text-[12px] text-fg-subtle hover:text-fg" onClick={() => setFilters([])}>{tr("databaseView.alle_entfernen")}</button>}
      <div className="flex-1" />
      {extra}
    </div>
  );
}

// ---------------------------------------------------------------- Zusammenfassungen
const AGG_LABEL: Record<string, string> = { sum: tr("calendarTimeExtras.summe"), avg: tr("databaseView.durchschnitt"), min: "Minimum", max: "Maximum", count: tr("databaseView.anzahl"), countValues: tr("databaseView.ausgefuellt") };
const isNumField = (f: Field, rows: Row[]) => f.type === "number" || (isCalc(f) && rows.some((r) => typeof rv(r, f) === "number"));
function aggOf(rows: Row[], f: Field, agg: string): number | null {
  if (agg === "count") return rows.length;
  const vs = rows.map((r) => rv(r, f)).filter((v) => v != null && v !== "");
  if (agg === "countValues") return vs.length;
  const ns = vs.map(Number).filter((n) => !Number.isNaN(n));
  if (!ns.length) return null;
  return agg === "avg" ? ns.reduce((a, b) => a + b, 0) / ns.length : agg === "min" ? Math.min(...ns) : agg === "max" ? Math.max(...ns) : ns.reduce((a, b) => a + b, 0);
}
function groupRows(rows: Row[], f: Field | undefined): { key: string; rows: Row[] }[] {
  if (!f) return [{ key: "", rows }];
  const m = new Map<string, Row[]>();
  for (const r of rows) {
    const v = rv(r, f); const keys = Array.isArray(v) ? (v.length ? v.map(String) : [""]) : [v == null || v === "" ? "" : f.type === "checkbox" ? (v ? tr("databaseView.ja") : tr("databaseView.nein")) : String(v)];
    for (const k of keys) { if (!m.has(k)) m.set(k, []); m.get(k)!.push(r); }
  }
  const out = [...m.entries()].map(([key, rs]) => ({ key, rows: rs }));
  out.sort((a, b) => { if (a.key === "") return 1; if (b.key === "") return -1; if (f.type === "select" && f.options) return (f.options.indexOf(a.key) + 1 || 999) - (f.options.indexOf(b.key) + 1 || 999); return a.key.localeCompare(b.key, "de", { numeric: true }); });
  return out;
}

// ---------------------------------------------------------------- Tabelle
function TableGrid({ table, fields, rows, total, people, sort, setSort, selected, setSelected, onUpdate, onOpen, onAdd, focusRow, onFocused, onClearFilters, groupBy, aggs, setAggs }: {
  groupBy: string | null; aggs: Record<string, string>; setAggs: (a: Record<string, string>) => void; table: any; fields: Field[]; rows: Row[]; total: number; people: any[]; sort: Sort; setSort: (s: Sort) => void; selected: Set<string>; setSelected: (s: Set<string>) => void;
  onUpdate: (rid: string, fid: string, v: any) => void; onOpen: (r: Row) => void; onAdd: () => void; focusRow: string | null; onFocused: () => void; onClearFilters: () => void;
}) {
  const lsKey = "nexus.dbcols." + table.id;
  const [widths, setWidths] = useState<Record<string, number>>(() => { try { return JSON.parse(localStorage.getItem(lsKey) ?? "{}"); } catch { return {}; } });
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  useEffect(() => {
    if (!focusRow) return;
    const el = bodyRef.current?.querySelector<HTMLInputElement>(`tr[data-row="${focusRow}"] input`);
    if (el) { el.focus(); el.scrollIntoView({ block: "nearest" }); }
    onFocused();
  }, [focusRow, rows]);
  const w = (f: Field, i: number) => widths[f.id] ?? (i === 0 ? 280 : f.type === "checkbox" ? 110 : f.type === "number" ? 130 : 190);
  const startResize = (e: React.PointerEvent, f: Field, i: number) => {
    e.preventDefault(); e.stopPropagation();
    const x0 = e.clientX, w0 = w(f, i);
    let latest = w0;
    const move = (ev: PointerEvent) => { latest = Math.max(80, Math.min(640, w0 + ev.clientX - x0)); setWidths((p) => ({ ...p, [f.id]: latest })); };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); setWidths((p) => { const n = { ...p, [f.id]: latest }; localStorage.setItem(lsKey, JSON.stringify(n)); return n; }); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  const allSel = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const someSel = rows.some((r) => selected.has(r.id));
  const totalWidth = 44 + fields.reduce((s, f, i) => s + w(f, i), 0) + 48;
  const gf = groupBy ? fields.find((f) => f.id === groupBy) : undefined;
  const groups = useMemo(() => groupRows(rows, gf), [rows, gf]);
  const [collapsedG, setCollapsedG] = useState<Set<string>>(new Set());
  const fmtAgg = (f: Field, n: number | null) => (n == null ? "–" : f.type === "number" || isCalc(f) ? fmtCalc(f, n) : fmtNum(n));
      const renderRow = (r: Row) => {
            const sel = selected.has(r.id);
            return (
              <tr key={r.id} data-row={r.id} className={`group/row transition-colors ${sel ? "bg-brand/10" : "hover:bg-bg-hover"}`}>
                <td className="border-b border-[var(--separator)] h-10">
                  <div className={`flex justify-center ${sel ? "" : "opacity-0 group-hover/row:opacity-100 focus-within:opacity-100"}`}>
                    <CheckBox checked={sel} label={tr("databaseView.eintrag_auswaehlen")} onChange={(v) => { const n = new Set(selected); if (v) n.add(r.id); else n.delete(r.id); setSelected(n); }} />
                  </div>
                </td>
                {fields.map((f, i) => (
                  <td key={f.id} data-field={f.id} className="border-b border-[var(--separator)] p-0 h-10 relative">
                    <Cell r={r} f={f} people={people} onUpdate={onUpdate} tableId={table.id} />
                    <CellMark rid={r.id} fid={f.id} />
                    {i === 0 && (
                      <button onClick={() => onOpen(r)} className="absolute right-1.5 top-1/2 -translate-y-1/2 h-6 px-1.5 rounded-md text-[11.5px] font-medium flex items-center gap-1 opacity-0 group-hover/row:opacity-100 glass-strong shadow-1 text-fg-muted hover:text-fg-strong">
                        <Maximize2 size={11} />{tr("chatchatState.oeffnen")}
                      </button>
                    )}
                  </td>
                ))}
                <td className="border-b border-[var(--separator)]" />
              </tr>
            );
      };

  return (
    <div className="rounded-2xl border border-[var(--separator)] overflow-hidden" style={{ background: "var(--glass-subtle)", minWidth: "min-content" }}>
      <table className="text-[13.5px] border-separate border-spacing-0 table-fixed" style={{ width: Math.max(totalWidth, 0), minWidth: "100%" }}>
        <colgroup><col style={{ width: 44 }} />{fields.map((f, i) => <col key={f.id} style={{ width: w(f, i) }} />)}<col /></colgroup>
        <thead>
          <tr>
            <th className="sticky top-0 z-10 h-10 glass-strong border-b border-[var(--separator)]" style={{ backdropFilter: "blur(20px)" }}>
              <div className="flex justify-center"><CheckBox checked={allSel} indeterminate={!allSel && someSel} label={tr("tasksView.alle_auswaehlen")} onChange={(v) => setSelected(v ? new Set(rows.map((r) => r.id)) : new Set())} /></div>
            </th>
            {fields.map((f, i) => {
              const I = fieldIcon(f.type);
              const active = sort?.field === f.id;
              return (
                <th key={f.id} className="sticky top-0 z-10 h-10 text-left font-medium text-fg-muted border-b border-[var(--separator)] glass-strong relative group/th" style={{ backdropFilter: "blur(20px)" }}>
                  <button className="w-full h-10 px-3 flex items-center gap-2 hover:text-fg-strong text-[12.5px]" title={tr("databaseView.klicken_zum_sortieren")}
                    onClick={() => setSort(!active ? { field: f.id, dir: "asc" } : sort!.dir === "asc" ? { field: f.id, dir: "desc" } : null)}>
                    <I size={13} className="shrink-0 text-fg-subtle" /><span className="truncate">{f.name}</span>
                    {active && (sort!.dir === "asc" ? <ArrowUp size={12} className="text-brand shrink-0" /> : <ArrowDown size={12} className="text-brand shrink-0" />)}
                  </button>
                  <span onPointerDown={(e) => startResize(e, f, i)} className="absolute right-0 top-2 bottom-2 w-2 cursor-col-resize flex justify-center opacity-0 group-hover/th:opacity-100" aria-hidden>
                    <span className="w-[2px] h-full rounded bg-brand/60" />
                  </span>
                </th>
              );
            })}
            <th className="sticky top-0 z-10 h-10 glass-strong border-b border-[var(--separator)]" style={{ backdropFilter: "blur(20px)" }} />
          </tr>
        </thead>
        <tbody ref={bodyRef}>
          {groups.map((g) => {
            const open = !collapsedG.has(g.key);
            return (
              <Fragment key={"g" + g.key}>
                {gf && (
                  <tr className="bg-bg-3/50">
                    <td className="h-9 border-b border-[var(--separator)]"><button aria-label={open ? tr("databaseView.gruppe_zuklappen") : tr("databaseView.gruppe_aufklappen")} onClick={() => { const n = new Set(collapsedG); if (open) n.add(g.key); else n.delete(g.key); setCollapsedG(n); }} className="w-full h-9 flex items-center justify-center text-fg-muted hover:text-fg-strong"><motion.span animate={{ rotate: open ? 90 : 0 }} transition={springSnappy} className="flex"><ChevronRight size={14} /></motion.span></button></td>
                    {fields.map((f, i) => (
                      <td key={f.id} className={`h-9 px-3 border-b border-[var(--separator)] text-[12.5px] ${i > 0 ? "text-right tabular-nums text-fg-muted" : ""}`}>
                        {i === 0 ? <span className="flex items-center gap-2">{gf.type === "select" && g.key ? <OptionPill value={g.key} options={gf.options} small /> : <b className="text-fg-strong">{g.key || "(leer)"}</b>}<span className="text-fg-subtle font-normal">{g.rows.length}</span></span>
                          : isNumField(f, rows) ? <span title={AGG_LABEL[aggs[f.id] ?? "sum"]}>{fmtAgg(f, aggOf(g.rows, f, aggs[f.id] ?? "sum"))}</span> : null}
                      </td>
                    ))}
                    <td className="border-b border-[var(--separator)]" />
                  </tr>
                )}
                {open && g.rows.map(renderRow)}
              </Fragment>
            );
          })}
          <tr>
            <td colSpan={fields.length + 2} className="p-0">
              <button onClick={onAdd} className="w-full h-10 px-3 text-left text-fg-muted hover:text-fg-strong hover:bg-bg-hover flex items-center gap-2 text-[13px]"><Plus size={14} />{tr("settingsAdminPages.neuer_eintrag")}</button>
            </td>
          </tr>
        </tbody>
        {rows.length > 0 && fields.some((f) => isNumField(f, rows)) && (
          <tfoot>
            <tr className="text-[12px] text-fg-muted">
              <td className="h-9 border-t border-[var(--separator)]" />
              {fields.map((f) => (
                <td key={f.id} className={`h-9 px-3 border-t border-[var(--separator)] tabular-nums ${isNumField(f, rows) ? "text-right" : ""}`}>
                  {isNumField(f, rows) ? (
                    <span className="inline-flex items-center gap-1.5 justify-end">
                      <select aria-label={`Berechnung ${f.name}`} value={aggs[f.id] ?? "sum"} onChange={(e) => setAggs({ ...aggs, [f.id]: e.target.value })} className="bg-transparent text-fg-subtle outline-none cursor-pointer hover:text-fg text-[12px]">
                        {Object.entries(AGG_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      </select>
                      <span className="text-fg-strong font-medium">{fmtAgg(f, aggOf(rows, f, aggs[f.id] ?? "sum"))}</span>
                    </span>
                  ) : null}
                </td>
              ))}
              <td className="border-t border-[var(--separator)]" />
            </tr>
          </tfoot>
        )}
      </table>
      {!rows.length && <div className="sticky left-0 max-w-[calc(100vw-2.5rem)]">{total ? (
        <EmptyState icon={<FilterIcon size={22} />} title={tr("chatChatPanel.keine_treffer")} text={tr("databaseView.kein_eintrag_passt_zu_suche")} action={<Button kind="secondary" onClick={onClearFilters}>{tr("settingsAdminPages.filter_zuruecksetzen")}</Button>} />
      ) : (
        <EmptyState icon={<Table2 size={24} />} title={tr("settingsAdminPages.noch_keine_eintraege")} text={tr("databaseView.lege_den_ersten_eintrag_an")} action={<Button icon={<Plus size={15} />} onClick={onAdd}>{tr("databaseView.ersten_eintrag_anlegen")}</Button>} />
      )}</div>}
    </div>
  );
}

/** Inline-Bearbeitung einer Zelle. Texteingaben sind echte <input>-Felder (Tastatur, E2E). */
function Cell({ r, f, people, onUpdate, tableId }: { r: Row; f: Field; people: any[]; onUpdate: (rid: string, fid: string, v: any) => void; tableId: string }) {
  const v = r.data[f.id];
  const k = r.id + f.id + JSON.stringify(v ?? null);
  const inp = "w-full h-10 bg-transparent outline-none px-3 rounded-none focus:bg-bg-0/40 focus:shadow-[inset_0_0_0_2px_var(--brand)] transition-shadow";
  const keys = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { e.currentTarget.value = v ?? ""; e.currentTarget.blur(); } };
  switch (f.type) {
    case "formula": case "rollup": return <CalcCell r={r} f={f} />;
    case "relation": return <RelationPicker compact tableId={tableId} field={f} value={Array.isArray(v) ? v : []} links={r.links?.[f.id] ?? []} onChange={(x) => onUpdate(r.id, f.id, x)} />;
    case "checkbox": return <div className="h-10 px-3 flex items-center"><CheckBox checked={!!v} label={f.name} onChange={(x) => onUpdate(r.id, f.id, x)} /></div>;
    case "select": return (
      <div className="relative h-10 px-2.5 flex items-center">
        {v ? <OptionPill value={v} options={f.options} /> : <span className="text-fg-subtle text-[12.5px] opacity-0 group-hover/row:opacity-100">{tr("databaseView.waehlen")}</span>}
        <select aria-label={f.name} value={v ?? ""} onChange={(e) => onUpdate(r.id, f.id, e.target.value || null)} className="absolute inset-0 opacity-0 cursor-pointer">
          <option value="">–</option>{f.options?.map((o) => <option key={o}>{o}</option>)}
        </select>
      </div>
    );
    case "person": {
      const p = people.find((x) => x.id === v);
      return (
        <div className="relative h-10 px-3 flex items-center gap-2 min-w-0">
          {p ? <><Avatar user={p} size={20} /><span className="truncate">{p.nick ?? p.display_name}</span></> : <span className="text-fg-subtle text-[12.5px] opacity-0 group-hover/row:opacity-100">{tr("databaseView.zuweisen")}</span>}
          <select aria-label={f.name} value={v ?? ""} onChange={(e) => onUpdate(r.id, f.id, e.target.value || null)} className="absolute inset-0 opacity-0 cursor-pointer">
            <option value="">{tr("socialEditor.niemand")}</option>{people.map((x) => <option key={x.id} value={x.id}>{x.nick ?? x.display_name}</option>)}
          </select>
        </div>
      );
    }
    case "multiselect": {
      const arr: string[] = Array.isArray(v) ? v : v ? [v] : [];
      return (
        <div className="relative h-10 px-2.5 flex items-center gap-1 overflow-hidden group/ms">
          {arr.map((x) => <OptionPill key={x} value={x} options={f.options} small />)}
          <input key={k} defaultValue={arr.join(", ")} aria-label={f.name} onBlur={(e) => e.target.value !== arr.join(", ") && onUpdate(r.id, f.id, e.target.value)} onKeyDown={keys}
            className={`${inp} absolute inset-0 opacity-0 focus:opacity-100`} style={{ background: "var(--bg-1)" }} placeholder="a, b" />
        </div>
      );
    }
    case "date": return <input key={k} type="date" aria-label={f.name} defaultValue={v ?? ""} onChange={(e) => e.target.value !== (v ?? "") && onUpdate(r.id, f.id, e.target.value || null)} className={inp + " tabular-nums " + (v ? "text-fg" : "text-transparent focus:text-fg group-hover/row:text-fg-subtle")} />;
    case "number": return <input key={k} type="number" aria-label={f.name} defaultValue={v ?? ""} onBlur={(e) => String(v ?? "") !== e.target.value && onUpdate(r.id, f.id, e.target.value === "" ? null : e.target.value)} onKeyDown={keys} className={inp + " text-right tabular-nums"} />;
    case "url": return (
      <div className="flex items-center h-10 group/url">
        <input key={k} defaultValue={v ?? ""} aria-label={f.name} onBlur={(e) => e.target.value !== (v ?? "") && onUpdate(r.id, f.id, e.target.value)} onKeyDown={keys} className={inp + " text-brand"} />
        {v && <a href={v} target="_blank" rel="noreferrer" aria-label={tr("databaseView.link_oeffnen")} className="px-2 text-fg-muted hover:text-fg-strong opacity-0 group-hover/url:opacity-100"><ExternalLink size={13} /></a>}
      </div>
    );
    case "file": return (
      <div className="h-10 px-3 flex items-center gap-2 min-w-0 text-[12.5px]">
        {v ? (isImageUrl(v) ? <img src={v} alt="" className="h-7 w-10 object-cover rounded-md" /> : <a href={v} target="_blank" rel="noreferrer" className="text-brand truncate">{fileNameOf(v)}</a>)
          : <span className="text-fg-subtle opacity-0 group-hover/row:opacity-100">{tr("databaseView.ueber_oeffnen_hochladen")}</span>}
      </div>
    );
    default: return <input key={k} defaultValue={v ?? ""} aria-label={f.name} onBlur={(e) => e.target.value !== (v ?? "") && onUpdate(r.id, f.id, e.target.value)} onKeyDown={keys} className={inp + " text-fg-strong"} placeholder="" />;
  }
}

// ---------------------------------------------------------------- Dialoge
function HistoryModal({ hist, fields, onClose }: { hist: any[]; fields: Field[]; onClose: () => void }) {
  const name = (id: string) => fields.find((f) => f.id === id)?.name ?? id;
  const verb: Record<string, [string, string]> = { create: ["hat angelegt", "var(--ok)"], update: [tr("databaseView.hat_geaendert"), "var(--info)"], delete: [tr("databaseView.hat_geloescht"), "var(--danger)"] };
  return (
    <Modal title={tr("databaseView.aenderungsverlauf")} subtitle={tr("databaseView.die_letzten_200_aenderungen_an")} icon={<History size={18} />} size="lg" onClose={onClose}>
      {!hist.length && <EmptyState icon={<History size={22} />} title={tr("chatCodePanel.noch_keine_aenderungen")} />}
      <div className="flex flex-col">
        {hist.map((h) => (
          <div key={h.id} className="flex gap-3 py-2.5" style={{ borderBottom: "1px solid var(--separator)" }}>
            <span className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ background: verb[h.action]?.[1] ?? "var(--fg-muted)" }} />
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px]"><b className={h.is_bot ? "text-claude" : "text-fg-strong"}>{h.actor_name ?? tr("callcalls.unbekannt")}</b> <span className="text-fg-muted">{verb[h.action]?.[0] ?? h.action}</span> <span className="text-fg-subtle text-[12px] ml-1">{fmtTime(h.at)}</span></div>
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1 text-[12px] text-fg-muted">
                {Object.entries(h.data ?? {}).slice(0, 6).map(([k, v]) => <span key={k} className="truncate max-w-72"><span className="text-fg-subtle">{name(k)}:</span> {v == null ? "–" : Array.isArray(v) ? v.join(", ") : String(v)}</span>)}
              </div>
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

function AskClaude({ table, guildId, onClose }: { table: any; guildId: string | null; onClose: () => void }) {
  const [t, setT] = useState("");
  const send = async () => {
    const c = useStore.getState().guilds.find((g) => g.id === guildId)?.channels.find((x) => x.type === "claude");
    if (!c) { toast(tr("databaseView.kein_claude_kanal_vorhanden"), { kind: "error" }); return; }
    await api(`/channels/${c.id}/messages`, { body: { content: `${t}\n(Tabelle „${table.name}“, ID ${table.id})` } });
    onClose(); useStore.getState().select(guildId, c.id);
  };
  return (
    <Modal title={tr("databaseView.claude_fragen")} subtitle={tr("databaseView.claude_arbeitet_mit_deinen_rechten", { name: table.name })} icon={<Sparkles size={18} />} onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button><Button disabled={!t.trim()} onClick={send}>{tr("chatComposer.senden_2")}</Button></>}>
      <Textarea autoFocus value={t} onChange={(e: any) => setT(e.target.value)} placeholder={tr("databaseView.z_b_lege_5_beispielaufgaben")}
        onKeyDown={(e: any) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && t.trim()) send(); }} />
    </Modal>
  );
}

function FieldEditor({ table, guildId, onClose }: { table: any; guildId: string | null; onClose: () => void }) {
  const [fields, setFields] = useState<any[]>(table.fields);
  const [tables, setTables] = useState<any[]>([]);
  useEffect(() => { if (guildId) api(`/guilds/${guildId}/tables`).then(setTables).catch(() => {}); }, [guildId]);
  const [name, setName] = useState(table.name);
  const [dragI, setDragI] = useState<number | null>(null);
  const upd = (i: number, p: any) => setFields(fields.map((f, j) => (j === i ? { ...f, ...p } : f)));
  const save = async () => {
    try { await api(`/tables/${table.id}`, { method: "PATCH", body: { name, fields } }); toast(tr("databaseView.felder_gespeichert"), { kind: "success" }); onClose(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const newId = () => { let i = fields.length + 1; while (fields.some((f) => f.id === "feld_" + i)) i++; return "feld_" + i; };
  return (
    <Modal title={tr("databaseView.tabelle_bearbeiten")} subtitle={tr("databaseView.felder_umbenennen_typ_aendern_ziehen")} icon={<Settings2 size={18} />} size="lg" onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={save}>{tr("chatMessageItem.speichern")}</Button></>}>
      <Input label={tr("databaseView.name_der_tabelle")} value={name} onChange={(e: any) => setName(e.target.value)} />
      <div className="section-label mt-2 mb-2">{tr("databaseView.felder")}</div>
      <div className="flex flex-col gap-2">
        {fields.map((f, i) => (
          <div key={i} draggable onDragStart={() => setDragI(i)} onDragOver={(e) => { e.preventDefault(); if (dragI != null && dragI !== i) { const n = [...fields]; const [m] = n.splice(dragI, 1); n.splice(i, 0, m); setFields(n); setDragI(i); } }} onDragEnd={() => setDragI(null)}
            className={`surface !rounded-xl p-2 flex gap-2 items-start transition-opacity ${dragI === i ? "opacity-50" : ""}`}>
            <GripVertical size={15} className="text-fg-subtle mt-2.5 cursor-grab shrink-0" />
            <div className="flex-1 min-w-0 grid grid-cols-[1fr_170px] gap-2">
              <input className="field !h-9" value={f.name} aria-label={tr("databaseView.feldname")} onChange={(e) => upd(i, { name: e.target.value, id: f.id || e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 40) })} />
              <select className="field !h-9" value={f.type} aria-label={tr("databaseView.feldtyp")} onChange={(e) => upd(i, { type: e.target.value })}>{FIELD_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
              <FieldConfig field={f} fields={fields} tables={tables} onChange={(p) => upd(i, p)} />
              {(f.type === "select" || f.type === "multiselect") && (
                <div className="col-span-2">
                  <input className="field !h-9" placeholder={tr("databaseView.optionen_mit_komma_getrennt")} defaultValue={(f.options ?? []).join(", ")} onBlur={(e) => upd(i, { options: e.target.value.split(",").map((s: string) => s.trim()).filter(Boolean) })} />
                  {!!f.options?.length && <div className="flex flex-wrap gap-1 mt-1.5">{f.options.map((o: string) => <OptionPill key={o} value={o} options={f.options} small />)}</div>}
                </div>
              )}
            </div>
            <IconButton label={tr("databaseView.feld_entfernen")} tone="danger" disabled={fields.length <= 1} onClick={() => setFields(fields.filter((_, j) => j !== i))}><Trash2 size={15} /></IconButton>
          </div>
        ))}
      </div>
      <Button kind="secondary" className="mt-3" icon={<Plus size={14} />} onClick={() => setFields([...fields, { id: newId(), name: tr("databaseView.neues_feld"), type: "text" }])}>{tr("databaseView.feld_hinzufuegen")}</Button>
      <p className="text-[12px] text-fg-subtle mt-3">{tr("databaseView.das_erste_feld_ist_der")}</p>
    </Modal>
  );
}

