// Sammelbearbeitung: schwebende Leiste bei Mehrfachauswahl.
import { CalendarDays, FolderKanban, Tag, Trash2, User2, X } from "lucide-react";
import { motion } from "../../design/motion";
import { springSnappy } from "../../design/motion";
import { Picker, StatusIcon, statusItems, memberItems, priorityItems, PriorityIcon, addDays, today, cx, type Project, type LabelInfo, type Status } from "./shared";

export type BulkPatch = { status?: Status; priority?: number; assignee_id?: string | null; due_date?: string | null; project_id?: string | null; add_labels?: string[]; shift_days?: number };

const Btn = ({ children, danger, label }: { children: React.ReactNode; danger?: boolean; label: string }) => (
  <button aria-label={label} className={cx("h-10 md:h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap hover:bg-bg-hover press", danger ? "text-danger" : "text-fg-strong")}>{children}</button>
);

export default function BulkBar({ count, projects, labels, members, meId, onPatch, onDelete, onClear }: {
  count: number; projects: Project[]; labels: LabelInfo[]; members: any[]; meId?: string; onPatch: (p: BulkPatch) => void; onDelete: () => void; onClear: () => void;
}) {
  const fmt = (n: number) => new Date(addDays(today(), n) + "T12:00").toLocaleDateString("de-DE", { day: "numeric", month: "short" });
  return (
    <motion.div role="toolbar" aria-label="Sammelbearbeitung" initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.97 }} transition={springSnappy}
      className="fixed z-40 left-1/2 -translate-x-1/2 bottom-[calc(16px+env(safe-area-inset-bottom))] max-md:bottom-[calc(76px+env(safe-area-inset-bottom))] max-w-[calc(100vw-16px)] glass-strong rounded-2xl shadow-3 px-2 py-1.5 flex items-center gap-0.5 overflow-x-auto [scrollbar-width:none]">
      <span className="px-2.5 text-[13px] font-semibold text-fg-strong tabular-nums whitespace-nowrap" data-bulk-count>{count} ausgewählt</span>
      <span className="w-px h-5 bg-[var(--separator)] mx-1 shrink-0" />
      <Picker search={false} items={statusItems()} onSelect={(v) => onPatch({ status: v as Status })} width={200}
        trigger={() => <Btn label="Status für Auswahl"><StatusIcon status="in_progress" size={14} />Status</Btn>} />
      <Picker items={memberItems(members, meId)} onSelect={(v) => onPatch({ assignee_id: v || null })} width={240} placeholder="Person suchen …"
        trigger={() => <Btn label="Zuweisung für Auswahl"><User2 size={14} />Zuweisen</Btn>} />
      <Picker search={false} items={priorityItems()} onSelect={(v) => onPatch({ priority: Number(v) })} width={200}
        trigger={() => <Btn label="Priorität für Auswahl"><PriorityIcon priority={3} size={14} />Priorität</Btn>} />
      <Picker search={false} width={230} onSelect={(v) => (v === "none" ? onPatch({ due_date: null }) : v.startsWith("+") ? onPatch({ shift_days: Number(v) }) : onPatch({ due_date: v }))}
        items={[
          { value: today(), label: "Heute", hint: fmt(0) }, { value: addDays(today(), 1), label: "Morgen", hint: fmt(1) }, { value: addDays(today(), 7), label: "In einer Woche", hint: fmt(7) },
          { value: "+1", label: "Um 1 Tag verschieben" }, { value: "+7", label: "Um 1 Woche verschieben" }, { value: "none", label: "Fälligkeit entfernen" },
        ]}
        footer={<input type="date" onChange={(e) => e.target.value && onPatch({ due_date: e.target.value })} className="field !h-8 !text-[12.5px]" aria-label="Datum wählen" />}
        trigger={() => <Btn label="Datum für Auswahl"><CalendarDays size={14} />Datum</Btn>} />
      <Picker width={240} placeholder="Label suchen …" items={labels.map((l) => ({ value: l.label, label: l.label, icon: <span className="w-2 h-2 rounded-full" style={{ background: l.color ?? "var(--brand)" }} /> }))}
        onSelect={(v) => onPatch({ add_labels: [v] })}
        footer={<input placeholder="Neues Label + Enter" aria-label="Neues Label für Auswahl" className="field !h-8 !text-[12.5px]" onKeyDown={(e) => { const v = (e.target as HTMLInputElement).value.trim(); if (e.key === "Enter" && v) { onPatch({ add_labels: [v] }); (e.target as HTMLInputElement).value = ""; } }} />}
        trigger={() => <Btn label="Label für Auswahl"><Tag size={14} />Label</Btn>} />
      <Picker width={240} placeholder="Projekt suchen …"
        items={[{ value: "", label: "Kein Projekt", icon: <FolderKanban size={14} className="text-fg-subtle" /> }, ...projects.filter((p) => p.status === "active").map((p) => ({ value: p.id, label: p.name, icon: p.icon ? <span>{p.icon}</span> : <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} /> }))]}
        onSelect={(v) => onPatch({ project_id: v || null })} trigger={() => <Btn label="Projekt für Auswahl"><FolderKanban size={14} />Projekt</Btn>} />
      <span className="w-px h-5 bg-[var(--separator)] mx-1 shrink-0" />
      <button onClick={onDelete} aria-label="Auswahl löschen" className="h-10 md:h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-[13px] font-medium text-danger hover:bg-danger/10 press"><Trash2 size={14} />Löschen</button>
      <button onClick={onClear} aria-label="Auswahl aufheben" className="h-10 w-10 md:h-8 md:w-8 rounded-lg inline-flex items-center justify-center text-fg-muted hover:text-fg-strong hover:bg-bg-hover press"><X size={15} /></button>
    </motion.div>
  );
}
