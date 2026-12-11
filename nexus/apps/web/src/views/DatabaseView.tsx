import { useEffect, useState } from "react";
import { Database, Plus, Table2, Columns3, CalendarDays, History, Trash2, Settings2, Sparkles } from "lucide-react";
import { api, getSocket, fmtTime } from "../api";
import { useStore, type Channel } from "../store";
import { Modal, Btn, Input, Select, toast } from "../components/ui";

const TYPES = ["text", "number", "date", "select", "multiselect", "checkbox", "person", "url"];

export default function DatabaseView({ channel }: { channel: Channel }) {
  const [table, setTable] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [view, setView] = useState<"table" | "kanban" | "calendar">(() => (localStorage.getItem("nexus.dbview." + channel.id) as any) ?? "table");
  const [q, setQ] = useState("");
  const [hist, setHist] = useState<any[] | null>(null);
  const [editFields, setEditFields] = useState(false);
  const { members, guildId } = useStore();
  const people = members[guildId ?? ""] ?? [];
  const load = async () => {
    const t = await api(`/channels/${channel.id}/table`);
    const r = await api(`/tables/${t.id}/rows${q ? `?q=${encodeURIComponent(q)}` : ""}`);
    setTable(r.table); setRows(r.rows);
  };
  useEffect(() => { load().catch((e) => toast(e.message)); }, [channel.id, q]);
  useEffect(() => { localStorage.setItem("nexus.dbview." + channel.id, view); }, [view]);
  useEffect(() => {
    const s = getSocket(); const h = (e: any) => e.tableId === table?.id && load();
    s.on("table:update", h); return () => { s.off("table:update", h); };
  }, [table?.id, q]);
  if (!table) return <div className="flex-1 chat-bg" />;
  const fields: any[] = table.fields;
  const update = (rid: string, fid: string, v: any) => api(`/rows/${rid}`, { method: "PATCH", body: { [fid]: v } }).catch((e) => toast(e.message));
  const addRow = (init: any = {}) => api(`/tables/${table.id}/rows`, { body: init }).then(load);
  const statusField = fields.find((f) => f.type === "select");
  const dateField = fields.find((f) => f.type === "date");
  const cell = (r: any, f: any) => {
    const v = r.data[f.id];
    const common = "w-full bg-transparent outline-none px-2 py-1.5 focus:bg-bg-0 rounded";
    switch (f.type) {
      case "checkbox": return <input type="checkbox" defaultChecked={!!v} onChange={(e) => update(r.id, f.id, e.target.checked)} className="mx-2" />;
      case "select": return <select defaultValue={v ?? ""} onChange={(e) => update(r.id, f.id, e.target.value)} className={common}><option value="">–</option>{f.options?.map((o: string) => <option key={o}>{o}</option>)}</select>;
      case "person": return <select defaultValue={v ?? ""} onChange={(e) => update(r.id, f.id, e.target.value)} className={common}><option value="">–</option>{people.map((p: any) => <option key={p.id} value={p.id}>{p.nick ?? p.display_name}</option>)}</select>;
      case "date": return <input type="date" defaultValue={v ?? ""} onBlur={(e) => e.target.value !== (v ?? "") && update(r.id, f.id, e.target.value)} className={common} />;
      case "number": return <input type="number" defaultValue={v ?? ""} onBlur={(e) => String(v ?? "") !== e.target.value && update(r.id, f.id, e.target.value)} className={common + " text-right"} />;
      case "url": return <div className="flex"><input defaultValue={v ?? ""} onBlur={(e) => e.target.value !== (v ?? "") && update(r.id, f.id, e.target.value)} className={common} />{v && <a href={v} target="_blank" className="px-1 text-[#00a8fc]">↗</a>}</div>;
      case "multiselect": return <input defaultValue={(v ?? []).join(", ")} onBlur={(e) => update(r.id, f.id, e.target.value)} className={common} placeholder="a, b" />;
      default: return <input defaultValue={v ?? ""} onBlur={(e) => e.target.value !== (v ?? "") && update(r.id, f.id, e.target.value)} className={common} />;
    }
  };
  return (
    <div className="flex-1 flex flex-col chat-bg min-w-0">
      <header className="h-12 px-4 flex items-center gap-2 shadow-[0_1px_0_rgba(0,0,0,.25)] shrink-0">
        <Database size={20} className="text-fg-muted" /><span className="font-semibold text-fg-strong">{table.name}</span>
        <span className="text-xs text-fg-muted">{rows.length} Einträge</span>
        <div className="flex bg-bg-0 rounded ml-4">
          {[["table", Table2, "Tabelle"], ["kanban", Columns3, "Kanban"], ["calendar", CalendarDays, "Kalender"]].map(([k, I, l]: any) => (
            <button key={k} onClick={() => setView(k)} className={`px-2 py-1 rounded text-sm flex items-center gap-1 ${view === k ? "bg-bg-active text-fg-strong" : "text-fg-muted"}`}><I size={15} />{l}</button>
          ))}
        </div>
        <div className="flex-1" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Suchen" className="bg-bg-0 rounded px-2 py-1 text-sm w-40 outline-none" />
        <button title="Claude fragen" onClick={() => { const t = prompt("Was soll Claude mit dieser Tabelle machen?"); if (t) { const c = useStore.getState().guilds.find((g) => g.id === guildId)?.channels.find((x) => x.type === "claude"); if (c) api(`/channels/${c.id}/messages`, { body: { content: `${t}\n(Tabelle „${table.name}“, ID ${table.id})` } }).then(() => useStore.getState().select(guildId, c.id)); else toast("Kein Claude-Kanal vorhanden"); } }} className="text-claude p-1"><Sparkles size={18} /></button>
        <button title="Felder" onClick={() => setEditFields(true)} className="text-fg-muted hover:text-fg p-1"><Settings2 size={18} /></button>
        <button title="Verlauf" onClick={async () => setHist(await api(`/tables/${table.id}/history`))} className="text-fg-muted hover:text-fg p-1"><History size={18} /></button>
        <Btn onClick={() => addRow()} className="flex items-center gap-1 !py-1.5"><Plus size={16} />Neu</Btn>
      </header>
      <div className="flex-1 overflow-auto p-4">
        {view === "table" && (
          <table className="text-sm border-collapse min-w-full">
            <thead><tr>{fields.map((f) => <th key={f.id} className="text-left text-xs uppercase text-fg-muted font-semibold px-2 py-2 border-b border-bg-active min-w-40">{f.name}</th>)}<th className="w-10 border-b border-bg-active" /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id + r.updated_at} className="border-b border-bg-3 hover:bg-bg-hover group">
                  {fields.map((f) => <td key={f.id} className="p-0">{cell(r, f)}</td>)}
                  <td><button className="opacity-0 group-hover:opacity-100 text-danger p-1" onClick={() => confirm("Eintrag löschen?") && api(`/rows/${r.id}`, { method: "DELETE" }).then(load)}><Trash2 size={15} /></button></td>
                </tr>
              ))}
              <tr><td colSpan={fields.length + 1}><button onClick={() => addRow()} className="text-fg-muted hover:text-fg px-2 py-2 flex items-center gap-1"><Plus size={15} />Neuer Eintrag</button></td></tr>
            </tbody>
          </table>
        )}
        {view === "kanban" && (statusField ? (
          <div className="flex gap-3 items-start">
            {[...(statusField.options ?? []), ""].map((opt: string) => (
              <div key={opt || "none"} className="w-72 shrink-0 bg-bg-1 rounded-lg p-2"
                onDragOver={(e) => e.preventDefault()} onDrop={(e) => { const id = e.dataTransfer.getData("row"); update(id, statusField.id, opt).then(load); }}>
                <div className="text-xs font-semibold uppercase text-fg-muted px-1 mb-2">{opt || "Ohne Status"} · {rows.filter((r) => (r.data[statusField.id] ?? "") === opt).length}</div>
                {rows.filter((r) => (r.data[statusField.id] ?? "") === opt).map((r) => (
                  <div key={r.id} draggable onDragStart={(e) => e.dataTransfer.setData("row", r.id)} className="bg-bg-3 rounded p-2 mb-2 cursor-grab text-sm shadow">
                    <div className="font-medium text-fg-strong">{r.data[fields[0].id] || "Ohne Titel"}</div>
                    {fields.slice(1).filter((f) => f.id !== statusField.id && r.data[f.id] != null && r.data[f.id] !== "").map((f) => (
                      <div key={f.id} className="text-xs text-fg-muted">{f.name}: {f.type === "person" ? people.find((p: any) => p.id === r.data[f.id])?.display_name : String(r.data[f.id])}</div>
                    ))}
                  </div>
                ))}
                <button onClick={() => addRow({ [statusField.id]: opt })} className="text-fg-muted hover:text-fg text-sm flex items-center gap-1 px-1"><Plus size={14} />Hinzufügen</button>
              </div>
            ))}
          </div>
        ) : <div className="text-fg-muted">Für Kanban braucht die Tabelle ein Auswahlfeld (select).</div>)}
        {view === "calendar" && (dateField ? <Calendar rows={rows} field={dateField} title={fields[0]} /> : <div className="text-fg-muted">Für den Kalender braucht die Tabelle ein Datumsfeld.</div>)}
      </div>
      {hist && (
        <Modal title="Änderungsverlauf" wide onClose={() => setHist(null)}>
          {hist.map((h) => <div key={h.id} className="py-1.5 border-b border-bg-3 text-sm"><b className={h.is_bot ? "text-claude" : ""}>{h.actor_name ?? "?"}</b> {{ create: "erstellt", update: "ändert", delete: "löscht" }[h.action as string]} <span className="text-fg-muted">{fmtTime(h.at)}</span><pre className="text-xs text-fg-muted whitespace-pre-wrap">{JSON.stringify(h.data)}</pre></div>)}
        </Modal>
      )}
      {editFields && <FieldEditor table={table} onClose={() => { setEditFields(false); load(); }} />}
    </div>
  );
}

function Calendar({ rows, field, title }: any) {
  const [month, setMonth] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const start = new Date(month); start.setDate(1 - ((month.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const key = (d: Date) => d.toLocaleDateString("sv-SE");
  return (
    <div>
      <div className="flex items-center gap-3 mb-2"><button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button>
        <b>{month.toLocaleDateString("de-DE", { month: "long", year: "numeric" })}</b><button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button></div>
      <div className="grid grid-cols-7 gap-px bg-bg-3 rounded overflow-hidden text-sm">
        {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => <div key={d} className="bg-bg-1 p-1 text-center text-xs text-fg-muted">{d}</div>)}
        {days.map((d) => (
          <div key={d.toISOString()} className={`bg-bg-2 min-h-24 p-1 ${d.getMonth() !== month.getMonth() ? "opacity-40" : ""}`} style={{ background: "var(--bg-1)" }}>
            <div className="text-xs text-fg-muted">{d.getDate()}</div>
            {rows.filter((r: any) => r.data[field.id] === key(d)).map((r: any) => <div key={r.id} className="bg-brand/40 rounded px-1 text-xs truncate mt-0.5">{r.data[title.id] || "–"}</div>)}
          </div>
        ))}
      </div>
    </div>
  );
}

function FieldEditor({ table, onClose }: { table: any; onClose: () => void }) {
  const [fields, setFields] = useState<any[]>(table.fields);
  const [name, setName] = useState(table.name);
  const upd = (i: number, p: any) => setFields(fields.map((f, j) => (j === i ? { ...f, ...p } : f)));
  const save = async () => { try { await api(`/tables/${table.id}`, { method: "PATCH", body: { name, fields } }); onClose(); } catch (e: any) { toast(e.message); } };
  return (
    <Modal title="Tabelle bearbeiten" wide onClose={onClose} footer={<><Btn kind="ghost" onClick={onClose}>Abbrechen</Btn><Btn onClick={save}>Speichern</Btn></>}>
      <Input label="Name" value={name} onChange={(e: any) => setName(e.target.value)} />
      {fields.map((f, i) => (
        <div key={i} className="flex gap-2 items-end">
          <div className="flex-1"><Input label={i === 0 ? "Feldname" : undefined} value={f.name} onChange={(e: any) => upd(i, { name: e.target.value, id: f.id || e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 40) })} /></div>
          <div className="w-36"><Select label={i === 0 ? "Typ" : undefined} value={f.type} onChange={(e: any) => upd(i, { type: e.target.value })}>{TYPES.map((t) => <option key={t}>{t}</option>)}</Select></div>
          {(f.type === "select" || f.type === "multiselect") && <div className="flex-1"><Input label={i === 0 ? "Optionen" : undefined} value={(f.options ?? []).join(", ")} onChange={(e: any) => upd(i, { options: e.target.value.split(",").map((s: string) => s.trim()).filter(Boolean) })} /></div>}
          <button className="mb-4 text-danger" onClick={() => setFields(fields.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
        </div>
      ))}
      <Btn kind="secondary" onClick={() => setFields([...fields, { id: "feld_" + (fields.length + 1), name: "Neues Feld", type: "text" }])}>+ Feld</Btn>
    </Modal>
  );
}
