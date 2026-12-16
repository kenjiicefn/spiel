// Kanban-, Kalender- und Galerie-Ansicht einer Datenbank-Tabelle.
import { t, getLocale } from "../i18n";
import { useState } from "react";
import { Plus, ChevronLeft, ChevronRight, CalendarDays, Image as ImageIcon, Columns3 } from "lucide-react";
import { motion, AnimatePresence, springBouncy, spring } from "../design/motion";
import { Avatar, Button, EmptyState, IconButton } from "../components/ui";
import { type Field, type Row, OptionPill, optionColor, fmtNum, fmtDate, isImageUrl, plain } from "./dbShared";

type Common = { fields: Field[]; rows: Row[]; people: any[]; onOpen: (r: Row) => void; onUpdate: (rid: string, fid: string, v: any) => void; onAdd: (init?: Record<string, any>) => void };

/** Kleine Eigenschaften einer Karte (ohne Titel und Gruppenfeld). */
function CardProps({ r, fields, people, skip }: { r: Row; fields: Field[]; people: any[]; skip?: string[] }) {
  const shown = fields.slice(1).filter((f) => !skip?.includes(f.id) && f.type !== "file" && r.data[f.id] != null && r.data[f.id] !== "" && !(Array.isArray(r.data[f.id]) && !r.data[f.id].length)).slice(0, 4);
  if (!shown.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 mt-2">
      {shown.map((f) => {
        const v = r.data[f.id];
        if (f.type === "select") return <OptionPill key={f.id} value={v} options={f.options} small />;
        if (f.type === "multiselect") return (Array.isArray(v) ? v : [v]).slice(0, 3).map((x: string) => <OptionPill key={f.id + x} value={x} options={f.options} small />);
        if (f.type === "person") { const p = people.find((x) => x.id === v); return <span key={f.id} className="inline-flex items-center gap-1 text-[11.5px] text-fg-muted"><Avatar user={p ?? { display_name: "?" }} size={16} />{p?.nick ?? p?.display_name}</span>; }
        if (f.type === "date") return <span key={f.id} className="inline-flex items-center gap-1 text-[11.5px] text-fg-muted"><CalendarDays size={11} />{fmtDate(v)}</span>;
        if (f.type === "number") return <span key={f.id} className="text-[11.5px] text-fg-muted tabular-nums">{f.name}: <b className="text-fg font-semibold">{fmtNum(Number(v))}</b></span>;
        if (f.type === "checkbox") return v ? <span key={f.id} className="text-[11.5px] text-ok">✓ {f.name}</span> : null;
        return <span key={f.id} className="text-[11.5px] text-fg-muted truncate max-w-full">{plain(f, v, people)}</span>;
      })}
    </div>
  );
}

// ---------------------------------------------------------------- Kanban
export function Kanban({ fields, rows, people, onOpen, onUpdate, onAdd, group }: Common & { group: Field | undefined }) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  if (!group) return <EmptyState icon={<Columns3 size={24} />} title={t("workspaceDbBoards.kanban_braucht_ein_auswahlfeld")} text={t("workspaceDbBoards.lege_unter_felder_ein_feld_2")} />;
  const numField = fields.find((f) => f.type === "number");
  const cols = [...(group.options ?? []), ""];
  const titleF = fields[0];
  return (
    <div className="flex gap-3.5 items-start min-h-full pb-4">
      {cols.map((opt) => {
        const items = rows.filter((r) => (r.data[group.id] ?? "") === opt);
        const sum = numField ? items.reduce((s, r) => s + (Number(r.data[numField.id]) || 0), 0) : 0;
        const c = opt ? optionColor(opt, group.options) : "var(--fg-subtle)";
        const isOver = over === (opt || "__none") && dragId != null;
        return (
          <div key={opt || "__none"} className="flex-1 min-w-[236px] max-w-[320px] rounded-2xl p-2 transition-colors duration-200 flex flex-col max-h-full"
            style={{ background: isOver ? `color-mix(in oklab, ${c} 12%, var(--glass-subtle))` : "var(--glass-subtle)", border: `1px solid ${isOver ? `color-mix(in oklab, ${c} 45%, transparent)` : "var(--separator)"}` }}
            onDragOver={(e) => { e.preventDefault(); setOver(opt || "__none"); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
            onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData("text/row") || dragId; setOver(null); setDragId(null); if (id && rows.find((r) => r.id === id)?.data[group.id] !== (opt || null)) onUpdate(id, group.id, opt || null); }}>
            <div className="flex items-center gap-2 px-2 pt-1 pb-2.5">
              <span className="w-2 h-2 rounded-full" style={{ background: c }} />
              <span className="font-semibold text-[13.5px] text-fg-strong truncate">{opt || "Ohne " + group.name}</span>
              <span className="text-[12px] text-fg-subtle tabular-nums">{items.length}</span>
              <div className="flex-1" />
              {numField && sum !== 0 && <span className="text-[11.5px] text-fg-muted tabular-nums" title={`Summe ${numField.name}`}>Σ {fmtNum(sum)}</span>}
            </div>
            <div className="flex flex-col gap-2 min-h-[40px]">
              <AnimatePresence initial={false}>
                {items.map((r) => (
                  <motion.div key={r.id} layout layoutId={"k-" + r.id} transition={springBouncy} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: dragId === r.id ? 0.4 : 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}>
                    <div draggable onDragStart={(e) => { e.dataTransfer.setData("text/row", r.id); e.dataTransfer.effectAllowed = "move"; setDragId(r.id); }} onDragEnd={() => { setDragId(null); setOver(null); }}
                      onClick={() => onOpen(r)}
                      className="surface lift rounded-[14px] p-3 cursor-grab active:cursor-grabbing shadow-1 hover:shadow-2 transition-shadow">
                      <div className="font-medium text-[13.5px] text-fg-strong leading-snug break-words">{r.data[titleF.id] || <span className="text-fg-subtle">{t("socialMediaLibrary.ohne_titel")}</span>}</div>
                      <CardProps r={r} fields={fields} people={people} skip={[group.id]} />
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
            <button onClick={() => onAdd({ [group.id]: opt || null })} className="press mt-2 h-8 px-2 rounded-lg text-[13px] text-fg-muted hover:text-fg-strong hover:bg-bg-hover flex items-center gap-1.5"><Plus size={14} />{t("guildSettings.hinzufuegen")}</button>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- Kalender
export function CalendarView({ fields, rows, onOpen, onUpdate, onAdd, dateField }: Common & { dateField: Field | undefined }) {
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [over, setOver] = useState<string | null>(null);
  if (!dateField) return <EmptyState icon={<CalendarDays size={24} />} title={t("workspaceDbBoards.kalender_braucht_ein_datumsfeld")} text={t("workspaceDbBoards.lege_unter_felder_ein_feld")} />;
  const start = new Date(month); start.setDate(1 - ((month.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const key = (d: Date) => d.toLocaleDateString("sv-SE");
  const today = key(new Date());
  const titleF = fields[0];
  const statusF = fields.find((f) => f.type === "select");
  const undated = rows.filter((r) => !r.data[dateField.id]).length;
  return (
    <div className="flex flex-col h-full min-h-[560px]">
      <div className="flex items-center gap-2 mb-3">
        <h3 className="text-[18px] font-semibold text-fg-strong tracking-tight capitalize w-48" style={{ fontFamily: "var(--font-display)" }}>{month.toLocaleDateString(getLocale(), { month: "long", year: "numeric" })}</h3>
        <IconButton label={t("workspaceDbBoards.voriger_monat")} size="sm" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={16} /></IconButton>
        <Button kind="secondary" size="sm" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); }}>{t("designMobileNav.heute")}</Button>
        <IconButton label={t("calendarViews.naechster_monat")} size="sm" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={16} /></IconButton>
        <div className="flex-1" />
        {undated > 0 && <span className="text-[12px] text-fg-subtle">{t("workspaceDbBoards.undated_ohne_name", { undated, name: dateField.name })}</span>}
      </div>
      <div className="grid grid-cols-7 text-[12px] text-fg-muted font-medium mb-1.5">{["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => <div key={d} className="px-2">{d}</div>)}</div>
      <div className="grid grid-cols-7 grid-rows-6 flex-1 rounded-2xl overflow-hidden gap-px" style={{ background: "var(--separator)", border: "1px solid var(--separator)" }}>
        {days.map((d) => {
          const k = key(d);
          const items = rows.filter((r) => r.data[dateField.id] === k);
          const other = d.getMonth() !== month.getMonth();
          return (
            <div key={k} className="group relative p-1.5 min-h-[92px] flex flex-col gap-1 transition-colors"
              style={{ background: over === k ? "color-mix(in oklab, var(--brand) 12%, var(--bg-1))" : "var(--bg-1)" }}
              onDragOver={(e) => { e.preventDefault(); setOver(k); }} onDragLeave={() => setOver(null)}
              onDrop={(e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData("text/row"); if (id) onUpdate(id, dateField.id, k); }}>
              <div className="flex items-center justify-between">
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[12px] tabular-nums ${k === today ? "bg-brand text-brand-fg font-semibold" : other ? "text-fg-subtle" : "text-fg"}`}>{d.getDate()}</span>
                <button onClick={() => onAdd({ [dateField.id]: k })} aria-label={t("workspaceDbBoards.eintrag_an_diesem_tag")} className="opacity-0 group-hover:opacity-100 w-5 h-5 rounded-md flex items-center justify-center text-fg-muted hover:bg-bg-hover hover:text-fg-strong"><Plus size={13} /></button>
              </div>
              {items.slice(0, 4).map((r) => {
                const c = statusF && r.data[statusF.id] ? optionColor(r.data[statusF.id], statusF.options) : "var(--brand)";
                return (
                  <div key={r.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/row", r.id)} onClick={() => onOpen(r)}
                    className={`press text-[11.5px] font-medium truncate rounded-md px-1.5 py-0.5 cursor-pointer ${other ? "opacity-60" : ""}`}
                    style={{ background: `color-mix(in oklab, ${c} 18%, transparent)`, color: `color-mix(in oklab, ${c} 65%, var(--fg-strong))`, borderLeft: `2px solid ${c}` }}>
                    {r.data[titleF.id] || t("socialMediaLibrary.ohne_titel")}
                  </div>
                );
              })}
              {items.length > 4 && <span className="text-[11px] text-fg-subtle px-1">+{items.length - 4} weitere</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Galerie
export function Gallery({ fields, rows, people, onOpen, onAdd }: Common) {
  const titleF = fields[0];
  const imgFields = fields.filter((f) => f.type === "file" || f.type === "url");
  if (!rows.length) return <EmptyState icon={<ImageIcon size={24} />} title={t("workspaceDbBoards.noch_keine_karten")} text={t("workspaceDbBoards.jeder_eintrag_wird_hier_als")} action={<Button icon={<Plus size={15} />} onClick={() => onAdd()}>{t("workspaceDbBoards.eintrag_anlegen")}</Button>} />;
  return (
    <motion.div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }} initial="hidden" animate="show"
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.025 } } }}>
      {rows.map((r) => {
        const img = imgFields.map((f) => r.data[f.id]).find(isImageUrl);
        const title = r.data[titleF.id] || "Ohne Titel";
        const statusF = fields.find((f) => f.type === "select");
        const c = statusF && r.data[statusF.id] ? optionColor(r.data[statusF.id], statusF.options) : "var(--brand)";
        return (
          <motion.button key={r.id} onClick={() => onOpen(r)} variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }} transition={spring}
            className="surface lift text-left rounded-[14px] overflow-hidden shadow-1 hover:shadow-2 transition-shadow flex flex-col">
            <div className="aspect-[16/10] w-full relative overflow-hidden" style={{ background: `linear-gradient(135deg, color-mix(in oklab, ${c} 35%, var(--bg-2)), color-mix(in oklab, ${c} 10%, var(--bg-2)))` }}>
              {img ? <img src={img} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                : <span className="absolute inset-0 flex items-center justify-center text-[40px] font-semibold text-white/80 select-none" style={{ fontFamily: "var(--font-display)" }}>{String(title).slice(0, 1).toUpperCase()}</span>}
            </div>
            <div className="p-3">
              <div className="font-semibold text-[14px] text-fg-strong truncate">{title}</div>
              <CardProps r={r} fields={fields} people={people} />
            </div>
          </motion.button>
        );
      })}
    </motion.div>
  );
}
