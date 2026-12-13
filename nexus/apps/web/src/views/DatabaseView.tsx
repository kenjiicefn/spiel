import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Database, Plus, Table2, Columns3, CalendarDays, History, Trash2, Settings2, Sparkles, Search, ArrowUpDown, ArrowUp, ArrowDown, Filter as FilterIcon, X, Download, Maximize2, LayoutGrid, ExternalLink, GripVertical } from "lucide-react";
import { api, getSocket, fmtTime } from "../api";
import { useStore, type Channel } from "../store";
import { Modal, Button, Input, Textarea, IconButton, EmptyState, Skeleton, Avatar, toast, confirmDialog } from "../components/ui";
import { motion, AnimatePresence, spring, springSnappy } from "../design/motion";
import { playUi } from "../design/sounds";
import { type Field, type Row, type Filter, type Sort, FIELD_TYPES, fieldIcon, OptionPill, CheckBox, fmtNum, isImageUrl, fileNameOf, opsFor, applyFilters, downloadCsv } from "../workspace/dbShared";
import { RecordSheet } from "../workspace/RecordSheet";
import { Kanban, CalendarView, Gallery } from "../workspace/DbBoards";

type ViewId = "table" | "kanban" | "calendar" | "gallery";
const VIEWS: [ViewId, typeof Table2, string][] = [["table", Table2, "Tabelle"], ["kanban", Columns3, "Kanban"], ["calendar", CalendarDays, "Kalender"], ["gallery", LayoutGrid, "Galerie"]];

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
  const { members, guildId } = useStore();
  const people = members[guildId ?? ""] ?? [];
  const tableId = table?.id;
  const load = async () => {
    const t = await api(`/channels/${channel.id}/table`);
    const r = await api(`/tables/${t.id}/rows${q ? `?q=${encodeURIComponent(q)}` : ""}`);
    setTable(r.table); setRows(r.rows);
  };
  useEffect(() => { setTable(null); setSelected(new Set()); setFilters([]); setSort(null); setOpenId(null); }, [channel.id]);
  useEffect(() => { const h = setTimeout(() => load().catch((e) => toast(e.message, { kind: "error" })), q ? 220 : 0); return () => clearTimeout(h); }, [channel.id, q]);
  useEffect(() => { localStorage.setItem("nexus.dbview." + channel.id, view); }, [view, channel.id]);
  useEffect(() => {
    const s = getSocket(); const h = (e: any) => e.tableId === tableId && load();
    s.on("table:update", h); return () => { s.off("table:update", h); };
  }, [tableId, q]);
  const fields: Field[] = table?.fields ?? [];
  const shown = useMemo(() => applyFilters(rows, fields, filters, sort, people), [rows, fields, filters, sort, people]);

  if (!table) return (
    <div className="flex-1 flex flex-col min-w-0">
      <div className="h-14 px-5 flex items-center gap-3"><Skeleton className="w-8 h-8 rounded-[9px]" /><Skeleton className="w-40 h-4" /></div>
      <div className="p-5 flex flex-col gap-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-9 rounded-lg" style={{ opacity: 1 - i * 0.13 }} />)}</div>
    </div>
  );

  const update = async (rid: string, fid: string, v: any) => {
    setRows((rs) => rs.map((r) => (r.id === rid ? { ...r, data: { ...r.data, [fid]: v } } : r)));
    try { await api(`/rows/${rid}`, { method: "PATCH", body: { [fid]: v } }); }
    catch (e: any) { toast(e.message, { kind: "error" }); load(); }
  };
  const addRow = async (init: Record<string, any> = {}) => {
    try {
      const r = await api(`/tables/${table.id}/rows`, { body: init });
      await load();
      if (view === "table") setFocusRow(r.id); else setOpenId(r.id);
    } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const deleteRows = async (ids: string[]) => {
    if (!ids.length) return;
    const ok = await confirmDialog({ title: ids.length === 1 ? "Eintrag löschen?" : `${ids.length} Einträge löschen?`, text: "Das lässt sich im Änderungsverlauf nachvollziehen, aber nicht rückgängig machen.", confirm: "Löschen", danger: true });
    if (!ok) return;
    await Promise.all(ids.map((id) => api(`/rows/${id}`, { method: "DELETE" }).catch(() => {})));
    setSelected(new Set()); setOpenId(null);
    toast(ids.length === 1 ? "Eintrag gelöscht" : `${ids.length} Einträge gelöscht`, { kind: "success" });
    load();
  };
  const selectFields = fields.filter((f) => f.type === "select");
  const group = selectFields.find((f) => f.id === groupId) ?? selectFields[0];
  const dateField = fields.find((f) => f.type === "date");
  const openRow = rows.find((r) => r.id === openId);
  const exportCsv = (list: Row[]) => { downloadCsv(table.name, fields, list, people); toast(`${list.length} Einträge als CSV exportiert`, { kind: "success" }); };

  return (
    <div className="flex-1 flex flex-col min-w-0 relative">
      <header className="min-h-14 px-4 md:px-5 py-1.5 flex items-center gap-x-3 gap-y-1 flex-wrap shrink-0">
        <div className="w-8 h-8 rounded-[9px] flex items-center justify-center text-brand shrink-0" style={{ background: "color-mix(in oklab, var(--brand) 15%, transparent)" }}><Database size={17} /></div>
        <div className="min-w-0 max-md:flex-1">
          <div className="font-semibold text-fg-strong tracking-tight truncate leading-tight">{table.name}</div>
          <div className="text-[12px] text-fg-muted leading-tight tabular-nums">{shown.length === rows.length ? `${rows.length} Einträge` : `${shown.length} von ${rows.length} Einträgen`}</div>
        </div>
        <ViewSwitch value={view} onChange={setView} />
        <div className="flex-1 max-md:hidden" />
        <div className="relative w-52 hidden lg:block">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Suchen" className="field !h-8 !pl-8 text-[13px]" aria-label="Einträge durchsuchen" />
        </div>
        <IconButton label="Claude fragen" onClick={() => setAskClaude(true)} className="!text-claude"><Sparkles size={17} /></IconButton>
        <IconButton label="Als CSV exportieren" onClick={() => exportCsv(shown)}><Download size={17} /></IconButton>
        <IconButton label="Felder" onClick={() => setEditFields(true)}><Settings2 size={17} /></IconButton>
        <IconButton label="Verlauf" onClick={async () => setHist(await api(`/tables/${table.id}/history`))}><History size={17} /></IconButton>
        <Button icon={<Plus size={15} />} onClick={() => addRow()} className="max-md:order-2 max-md:ml-auto">Neu</Button>
      </header>

      <Toolbar fields={fields} filters={filters} setFilters={setFilters} sort={sort} setSort={setSort} people={people}
        extra={view === "kanban" && selectFields.length > 1 ? (
          <label className="flex items-center gap-1.5 text-[12.5px] text-fg-muted">Gruppieren nach
            <select value={group?.id} onChange={(e) => setGroupId(e.target.value)} className="h-7 rounded-lg bg-bg-3 border border-[var(--separator)] px-2 text-[12.5px] text-fg-strong outline-none">{selectFields.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
          </label>
        ) : null} />

      <div className="flex-1 overflow-auto px-4 md:px-5 pb-5 relative">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={view} className="min-h-full" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
            {view === "table" && (
              <TableGrid table={table} fields={fields} rows={shown} total={rows.length} people={people} sort={sort} setSort={setSort} selected={selected} setSelected={setSelected}
                onUpdate={update} onOpen={(r) => setOpenId(r.id)} onAdd={() => addRow()} focusRow={focusRow} onFocused={() => setFocusRow(null)}
                onClearFilters={() => { setFilters([]); setQ(""); }} />
            )}
            {view === "kanban" && <Kanban fields={fields} rows={shown} people={people} group={group} onOpen={(r) => setOpenId(r.id)} onUpdate={update} onAdd={addRow} />}
            {view === "calendar" && <CalendarView fields={fields} rows={shown} people={people} dateField={dateField} onOpen={(r) => setOpenId(r.id)} onUpdate={update} onAdd={addRow} />}
            {view === "gallery" && <Gallery fields={fields} rows={shown} people={people} onOpen={(r) => setOpenId(r.id)} onUpdate={update} onAdd={addRow} />}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Mehrfachauswahl-Leiste */}
      <AnimatePresence>
        {selected.size > 0 && view === "table" && (
          <motion.div className="absolute bottom-5 left-1/2 -translate-x-1/2 glass-strong shadow-3 rounded-full pl-4 pr-1.5 h-11 flex items-center gap-1.5 z-20"
            initial={{ opacity: 0, y: 20, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.97 }} transition={spring}>
            <span className="text-[13px] font-medium text-fg-strong tabular-nums mr-2">{selected.size} ausgewählt</span>
            <Button kind="ghost" size="sm" icon={<Download size={13} />} onClick={() => exportCsv(rows.filter((r) => selected.has(r.id)))}>CSV</Button>
            <Button kind="ghost" size="sm" icon={<Trash2 size={13} />} className="!text-danger" onClick={() => deleteRows([...selected])}>Löschen</Button>
            <IconButton label="Auswahl aufheben" size="sm" onClick={() => setSelected(new Set())}><X size={15} /></IconButton>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {openRow && <RecordSheet key={openRow.id} row={openRow} fields={fields} people={people} guildId={guildId} onClose={() => setOpenId(null)}
          onUpdate={(fid, v) => update(openRow.id, fid, v)} onDelete={() => deleteRows([openRow.id])} />}
      </AnimatePresence>
      {hist && <HistoryModal hist={hist} fields={fields} onClose={() => setHist(null)} />}
      {editFields && <FieldEditor table={table} onClose={() => { setEditFields(false); load(); }} />}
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
function Toolbar({ fields, filters, setFilters, sort, setSort, people, extra }: { fields: Field[]; filters: Filter[]; setFilters: (f: Filter[]) => void; sort: Sort; setSort: (s: Sort) => void; people: any[]; extra?: ReactNode }) {
  const [adding, setAdding] = useState(false);
  const [sorting, setSorting] = useState(false);
  const [draft, setDraft] = useState<{ field: string; op: string; value: string }>({ field: fields[0]?.id ?? "", op: "", value: "" });
  const df = fields.find((f) => f.id === draft.field);
  const ops = df ? opsFor(df.type) : [];
  const op = ops.find((o) => o.id === draft.op) ?? ops[0];
  const label = (fl: Filter) => {
    const f = fields.find((x) => x.id === fl.field); const o = f && opsFor(f.type).find((x) => x.id === fl.op);
    const val = f?.type === "person" ? people.find((p) => p.id === fl.value)?.display_name ?? fl.value : f?.type === "date" && fl.value ? new Date(fl.value).toLocaleDateString("de-DE") : fl.value;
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
          {sort ? (sort.dir === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} />}{sf ? sf.name : "Sortieren"}
          {sort && <span role="button" aria-label="Sortierung entfernen" onClick={(e) => { e.stopPropagation(); setSort(null); }} className="ml-0.5 opacity-70 hover:opacity-100"><X size={12} /></span>}
        </button>
        <Popover open={sorting} onClose={() => setSorting(false)} className="w-56">
          <div className="section-label px-2 pb-1">Sortieren nach</div>
          {fields.map((f) => {
            const I = fieldIcon(f.type);
            return (
              <div key={f.id} className="flex items-center gap-1">
                <span className="flex-1 flex items-center gap-2 px-2 h-8 text-[13px] text-fg truncate"><I size={13} className="text-fg-subtle shrink-0" />{f.name}</span>
                {(["asc", "desc"] as const).map((d) => (
                  <button key={d} aria-label={d === "asc" ? "Aufsteigend" : "Absteigend"} onClick={() => { setSort({ field: f.id, dir: d }); setSorting(false); }}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center ${sort?.field === f.id && sort.dir === d ? "bg-brand text-brand-fg" : "text-fg-muted hover:bg-bg-hover"}`}>{d === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />}</button>
                ))}
              </div>
            );
          })}
        </Popover>
      </div>
      <span className="w-px h-4 bg-[var(--separator)]" />
      <AnimatePresence initial={false}>
        {filters.map((fl) => (
          <motion.span key={fl.id} layout initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }} transition={springSnappy}
            className={`${chip} bg-brand/12 text-fg-strong`} style={{ background: "color-mix(in oklab, var(--brand) 13%, transparent)" }}>
            <FilterIcon size={12} className="text-brand" /><span className="truncate max-w-64">{label(fl)}</span>
            <button aria-label="Filter entfernen" onClick={() => setFilters(filters.filter((x) => x.id !== fl.id))} className="opacity-60 hover:opacity-100"><X size={12} /></button>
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
              df.type === "select" || df.type === "multiselect" ? <select className="field !h-8 text-[13px]" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })}><option value="">Wert wählen …</option>{df.options?.map((o) => <option key={o}>{o}</option>)}</select>
              : df.type === "person" ? <select className="field !h-8 text-[13px]" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })}><option value="">Person wählen …</option>{people.map((p) => <option key={p.id} value={p.id}>{p.nick ?? p.display_name}</option>)}</select>
              : <input autoFocus className="field !h-8 text-[13px]" type={df.type === "number" ? "number" : df.type === "date" ? "date" : "text"} value={draft.value} placeholder="Wert" onChange={(e) => setDraft({ ...draft, value: e.target.value })} onKeyDown={(e) => e.key === "Enter" && addFilter()} />
            )}
            <Button size="sm" onClick={addFilter} disabled={op?.needsValue && !draft.value}>Filter anwenden</Button>
          </div>
        </Popover>
      </div>
      {filters.length > 1 && <button className="text-[12px] text-fg-subtle hover:text-fg" onClick={() => setFilters([])}>Alle entfernen</button>}
      <div className="flex-1" />
      {extra}
    </div>
  );
}

// ---------------------------------------------------------------- Tabelle
function TableGrid({ table, fields, rows, total, people, sort, setSort, selected, setSelected, onUpdate, onOpen, onAdd, focusRow, onFocused, onClearFilters }: {
  table: any; fields: Field[]; rows: Row[]; total: number; people: any[]; sort: Sort; setSort: (s: Sort) => void; selected: Set<string>; setSelected: (s: Set<string>) => void;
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
  const nums = fields.filter((f) => f.type === "number");
  const totalWidth = 44 + fields.reduce((s, f, i) => s + w(f, i), 0) + 48;
  return (
    <div className="rounded-2xl border border-[var(--separator)] overflow-hidden" style={{ background: "var(--glass-subtle)", minWidth: "min-content" }}>
      <table className="text-[13.5px] border-separate border-spacing-0 table-fixed" style={{ width: Math.max(totalWidth, 0), minWidth: "100%" }}>
        <colgroup><col style={{ width: 44 }} />{fields.map((f, i) => <col key={f.id} style={{ width: w(f, i) }} />)}<col /></colgroup>
        <thead>
          <tr>
            <th className="sticky top-0 z-10 h-10 glass-strong border-b border-[var(--separator)]" style={{ backdropFilter: "blur(20px)" }}>
              <div className="flex justify-center"><CheckBox checked={allSel} indeterminate={!allSel && someSel} label="Alle auswählen" onChange={(v) => setSelected(v ? new Set(rows.map((r) => r.id)) : new Set())} /></div>
            </th>
            {fields.map((f, i) => {
              const I = fieldIcon(f.type);
              const active = sort?.field === f.id;
              return (
                <th key={f.id} className="sticky top-0 z-10 h-10 text-left font-medium text-fg-muted border-b border-[var(--separator)] glass-strong relative group/th" style={{ backdropFilter: "blur(20px)" }}>
                  <button className="w-full h-10 px-3 flex items-center gap-2 hover:text-fg-strong text-[12.5px]" title="Klicken zum Sortieren"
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
          {rows.map((r) => {
            const sel = selected.has(r.id);
            return (
              <tr key={r.id} data-row={r.id} className={`group/row transition-colors ${sel ? "bg-brand/10" : "hover:bg-bg-hover"}`}>
                <td className="border-b border-[var(--separator)] h-10">
                  <div className={`flex justify-center ${sel ? "" : "opacity-0 group-hover/row:opacity-100 focus-within:opacity-100"}`}>
                    <CheckBox checked={sel} label="Eintrag auswählen" onChange={(v) => { const n = new Set(selected); if (v) n.add(r.id); else n.delete(r.id); setSelected(n); }} />
                  </div>
                </td>
                {fields.map((f, i) => (
                  <td key={f.id} className="border-b border-[var(--separator)] p-0 h-10 relative">
                    <Cell r={r} f={f} people={people} onUpdate={onUpdate} />
                    {i === 0 && (
                      <button onClick={() => onOpen(r)} className="absolute right-1.5 top-1/2 -translate-y-1/2 h-6 px-1.5 rounded-md text-[11.5px] font-medium flex items-center gap-1 opacity-0 group-hover/row:opacity-100 glass-strong shadow-1 text-fg-muted hover:text-fg-strong">
                        <Maximize2 size={11} />Öffnen
                      </button>
                    )}
                  </td>
                ))}
                <td className="border-b border-[var(--separator)]" />
              </tr>
            );
          })}
          <tr>
            <td colSpan={fields.length + 2} className="p-0">
              <button onClick={onAdd} className="w-full h-10 px-3 text-left text-fg-muted hover:text-fg-strong hover:bg-bg-hover flex items-center gap-2 text-[13px]"><Plus size={14} />Neuer Eintrag</button>
            </td>
          </tr>
        </tbody>
        {nums.length > 0 && rows.length > 0 && (
          <tfoot>
            <tr className="text-[12px] text-fg-muted">
              <td className="h-9 border-t border-[var(--separator)]" />
              {fields.map((f) => (
                <td key={f.id} className={`h-9 px-3 border-t border-[var(--separator)] tabular-nums ${f.type === "number" ? "text-right" : ""}`}>
                  {f.type === "number" ? <><span className="text-fg-subtle mr-1.5">Summe</span><span className="text-fg-strong font-medium">{fmtNum(rows.reduce((s, r) => s + (Number(r.data[f.id]) || 0), 0))}</span></> : null}
                </td>
              ))}
              <td className="border-t border-[var(--separator)]" />
            </tr>
          </tfoot>
        )}
      </table>
      {!rows.length && <div className="sticky left-0 max-w-[calc(100vw-2.5rem)]">{total ? (
        <EmptyState icon={<FilterIcon size={22} />} title="Keine Treffer" text="Kein Eintrag passt zu Suche und Filtern." action={<Button kind="secondary" onClick={onClearFilters}>Filter zurücksetzen</Button>} />
      ) : (
        <EmptyState icon={<Table2 size={24} />} title="Noch keine Einträge" text="Lege den ersten Eintrag an – oder bitte Claude, die Tabelle für dich zu füllen." action={<Button icon={<Plus size={15} />} onClick={onAdd}>Ersten Eintrag anlegen</Button>} />
      )}</div>}
    </div>
  );
}

/** Inline-Bearbeitung einer Zelle. Texteingaben sind echte <input>-Felder (Tastatur, E2E). */
function Cell({ r, f, people, onUpdate }: { r: Row; f: Field; people: any[]; onUpdate: (rid: string, fid: string, v: any) => void }) {
  const v = r.data[f.id];
  const k = r.id + f.id + JSON.stringify(v ?? null);
  const inp = "w-full h-10 bg-transparent outline-none px-3 rounded-none focus:bg-bg-0/40 focus:shadow-[inset_0_0_0_2px_var(--brand)] transition-shadow";
  const keys = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { e.currentTarget.value = v ?? ""; e.currentTarget.blur(); } };
  switch (f.type) {
    case "checkbox": return <div className="h-10 px-3 flex items-center"><CheckBox checked={!!v} label={f.name} onChange={(x) => onUpdate(r.id, f.id, x)} /></div>;
    case "select": return (
      <div className="relative h-10 px-2.5 flex items-center">
        {v ? <OptionPill value={v} options={f.options} /> : <span className="text-fg-subtle text-[12.5px] opacity-0 group-hover/row:opacity-100">Wählen …</span>}
        <select aria-label={f.name} value={v ?? ""} onChange={(e) => onUpdate(r.id, f.id, e.target.value || null)} className="absolute inset-0 opacity-0 cursor-pointer">
          <option value="">–</option>{f.options?.map((o) => <option key={o}>{o}</option>)}
        </select>
      </div>
    );
    case "person": {
      const p = people.find((x) => x.id === v);
      return (
        <div className="relative h-10 px-3 flex items-center gap-2 min-w-0">
          {p ? <><Avatar user={p} size={20} /><span className="truncate">{p.nick ?? p.display_name}</span></> : <span className="text-fg-subtle text-[12.5px] opacity-0 group-hover/row:opacity-100">Zuweisen …</span>}
          <select aria-label={f.name} value={v ?? ""} onChange={(e) => onUpdate(r.id, f.id, e.target.value || null)} className="absolute inset-0 opacity-0 cursor-pointer">
            <option value="">Niemand</option>{people.map((x) => <option key={x.id} value={x.id}>{x.nick ?? x.display_name}</option>)}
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
        {v && <a href={v} target="_blank" rel="noreferrer" aria-label="Link öffnen" className="px-2 text-fg-muted hover:text-fg-strong opacity-0 group-hover/url:opacity-100"><ExternalLink size={13} /></a>}
      </div>
    );
    case "file": return (
      <div className="h-10 px-3 flex items-center gap-2 min-w-0 text-[12.5px]">
        {v ? (isImageUrl(v) ? <img src={v} alt="" className="h-7 w-10 object-cover rounded-md" /> : <a href={v} target="_blank" rel="noreferrer" className="text-brand truncate">{fileNameOf(v)}</a>)
          : <span className="text-fg-subtle opacity-0 group-hover/row:opacity-100">Über „Öffnen“ hochladen</span>}
      </div>
    );
    default: return <input key={k} defaultValue={v ?? ""} aria-label={f.name} onBlur={(e) => e.target.value !== (v ?? "") && onUpdate(r.id, f.id, e.target.value)} onKeyDown={keys} className={inp + " text-fg-strong"} placeholder="" />;
  }
}

// ---------------------------------------------------------------- Dialoge
function HistoryModal({ hist, fields, onClose }: { hist: any[]; fields: Field[]; onClose: () => void }) {
  const name = (id: string) => fields.find((f) => f.id === id)?.name ?? id;
  const verb: Record<string, [string, string]> = { create: ["hat angelegt", "var(--ok)"], update: ["hat geändert", "var(--info)"], delete: ["hat gelöscht", "var(--danger)"] };
  return (
    <Modal title="Änderungsverlauf" subtitle="Die letzten 200 Änderungen an dieser Tabelle" icon={<History size={18} />} size="lg" onClose={onClose}>
      {!hist.length && <EmptyState icon={<History size={22} />} title="Noch keine Änderungen" />}
      <div className="flex flex-col">
        {hist.map((h) => (
          <div key={h.id} className="flex gap-3 py-2.5" style={{ borderBottom: "1px solid var(--separator)" }}>
            <span className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ background: verb[h.action]?.[1] ?? "var(--fg-muted)" }} />
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px]"><b className={h.is_bot ? "text-claude" : "text-fg-strong"}>{h.actor_name ?? "Unbekannt"}</b> <span className="text-fg-muted">{verb[h.action]?.[0] ?? h.action}</span> <span className="text-fg-subtle text-[12px] ml-1">{fmtTime(h.at)}</span></div>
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
    if (!c) { toast("Kein Claude-Kanal vorhanden", { kind: "error" }); return; }
    await api(`/channels/${c.id}/messages`, { body: { content: `${t}\n(Tabelle „${table.name}“, ID ${table.id})` } });
    onClose(); useStore.getState().select(guildId, c.id);
  };
  return (
    <Modal title="Claude fragen" subtitle={`Claude arbeitet mit deinen Rechten an „${table.name}“.`} icon={<Sparkles size={18} />} onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>Abbrechen</Button><Button disabled={!t.trim()} onClick={send}>Senden</Button></>}>
      <Textarea autoFocus value={t} onChange={(e: any) => setT(e.target.value)} placeholder="z. B. „Lege 5 Beispielaufgaben für den Launch an“ oder „Was ist überfällig?“"
        onKeyDown={(e: any) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && t.trim()) send(); }} />
    </Modal>
  );
}

function FieldEditor({ table, onClose }: { table: any; onClose: () => void }) {
  const [fields, setFields] = useState<any[]>(table.fields);
  const [name, setName] = useState(table.name);
  const [dragI, setDragI] = useState<number | null>(null);
  const upd = (i: number, p: any) => setFields(fields.map((f, j) => (j === i ? { ...f, ...p } : f)));
  const save = async () => {
    try { await api(`/tables/${table.id}`, { method: "PATCH", body: { name, fields } }); toast("Felder gespeichert", { kind: "success" }); onClose(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const newId = () => { let i = fields.length + 1; while (fields.some((f) => f.id === "feld_" + i)) i++; return "feld_" + i; };
  return (
    <Modal title="Tabelle bearbeiten" subtitle="Felder umbenennen, Typ ändern, ziehen zum Umsortieren" icon={<Settings2 size={18} />} size="lg" onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>Abbrechen</Button><Button onClick={save}>Speichern</Button></>}>
      <Input label="Name der Tabelle" value={name} onChange={(e: any) => setName(e.target.value)} />
      <div className="section-label mt-2 mb-2">Felder</div>
      <div className="flex flex-col gap-2">
        {fields.map((f, i) => (
          <div key={i} draggable onDragStart={() => setDragI(i)} onDragOver={(e) => { e.preventDefault(); if (dragI != null && dragI !== i) { const n = [...fields]; const [m] = n.splice(dragI, 1); n.splice(i, 0, m); setFields(n); setDragI(i); } }} onDragEnd={() => setDragI(null)}
            className={`surface !rounded-xl p-2 flex gap-2 items-start transition-opacity ${dragI === i ? "opacity-50" : ""}`}>
            <GripVertical size={15} className="text-fg-subtle mt-2.5 cursor-grab shrink-0" />
            <div className="flex-1 min-w-0 grid grid-cols-[1fr_170px] gap-2">
              <input className="field !h-9" value={f.name} aria-label="Feldname" onChange={(e) => upd(i, { name: e.target.value, id: f.id || e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 40) })} />
              <select className="field !h-9" value={f.type} aria-label="Feldtyp" onChange={(e) => upd(i, { type: e.target.value })}>{FIELD_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}{f.type === "relation" && <option value="relation">Verknüpfung</option>}</select>
              {(f.type === "select" || f.type === "multiselect") && (
                <div className="col-span-2">
                  <input className="field !h-9" placeholder="Optionen, mit Komma getrennt" defaultValue={(f.options ?? []).join(", ")} onBlur={(e) => upd(i, { options: e.target.value.split(",").map((s: string) => s.trim()).filter(Boolean) })} />
                  {!!f.options?.length && <div className="flex flex-wrap gap-1 mt-1.5">{f.options.map((o: string) => <OptionPill key={o} value={o} options={f.options} small />)}</div>}
                </div>
              )}
            </div>
            <IconButton label="Feld entfernen" tone="danger" disabled={fields.length <= 1} onClick={() => setFields(fields.filter((_, j) => j !== i))}><Trash2 size={15} /></IconButton>
          </div>
        ))}
      </div>
      <Button kind="secondary" className="mt-3" icon={<Plus size={14} />} onClick={() => setFields([...fields, { id: newId(), name: "Neues Feld", type: "text" }])}>Feld hinzufügen</Button>
      <p className="text-[12px] text-fg-subtle mt-3">Das erste Feld ist der Titel eines Eintrags.</p>
    </Modal>
  );
}

