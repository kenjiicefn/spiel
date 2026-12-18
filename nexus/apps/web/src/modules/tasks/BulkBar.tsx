// Sammelbearbeitung: schwebende Leiste bei Mehrfachauswahl.
import { t, getLocale } from "../../i18n";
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
  const fmt = (n: number) => new Date(addDays(today(), n) + "T12:00").toLocaleDateString(getLocale(), { day: "numeric", month: "short" });
  return (
    <motion.div role="toolbar" aria-label={t("tasksBulkBar.sammelbearbeitung")} initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.97 }} transition={springSnappy}
      className="fixed z-40 left-1/2 -translate-x-1/2 bottom-[calc(16px+env(safe-area-inset-bottom))] max-md:bottom-[calc(76px+env(safe-area-inset-bottom))] max-w-[calc(100vw-16px)] glass-strong rounded-2xl shadow-3 px-2 py-1.5 flex items-center gap-0.5 overflow-x-auto [scrollbar-width:none]">
      <span className="px-2.5 text-[13px] font-semibold text-fg-strong tabular-nums whitespace-nowrap" data-bulk-count>{t("tasksBulkBar.count_ausgewaehlt", { count })}</span>
      <span className="w-px h-5 bg-[var(--separator)] mx-1 shrink-0" />
      <Picker search={false} items={statusItems()} onSelect={(v) => onPatch({ status: v as Status })} width={200}
        trigger={() => <Btn label={t("tasksBulkBar.status_fuer_auswahl")}><StatusIcon status="in_progress" size={14} />Status</Btn>} />
      <Picker items={memberItems(members, meId)} onSelect={(v) => onPatch({ assignee_id: v || null })} width={240} placeholder={t("tasksBulkBar.person_suchen")}
        trigger={() => <Btn label={t("tasksBulkBar.zuweisung_fuer_auswahl")}><User2 size={14} />{t("tasksBulkBar.zuweisen")}</Btn>} />
      <Picker search={false} items={priorityItems()} onSelect={(v) => onPatch({ priority: Number(v) })} width={200}
        trigger={() => <Btn label={t("tasksBulkBar.prioritaet_fuer_auswahl")}><PriorityIcon priority={3} size={14} />{t("tasksBulkBar.prioritaet")}</Btn>} />
      <Picker search={false} width={230} onSelect={(v) => (v === "none" ? onPatch({ due_date: null }) : v.startsWith("+") ? onPatch({ shift_days: Number(v) }) : onPatch({ due_date: v }))}
        items={[
          { value: today(), label: t("designMobileNav.heute"), hint: fmt(0) }, { value: addDays(today(), 1), label: t("calendarViews.morgen"), hint: fmt(1) }, { value: addDays(today(), 7), label: t("tasksBulkBar.in_einer_woche"), hint: fmt(7) },
          { value: "+1", label: t("tasksBulkBar.um_1_tag_verschieben") }, { value: "+7", label: t("tasksBulkBar.um_1_woche_verschieben") }, { value: "none", label: t("tasksBulkBar.faelligkeit_entfernen") },
        ]}
        footer={<input type="date" onChange={(e) => e.target.value && onPatch({ due_date: e.target.value })} className="field !h-8 !text-[12.5px]" aria-label={t("tasksBulkBar.datum_waehlen")} />}
        trigger={() => <Btn label={t("tasksBulkBar.datum_fuer_auswahl")}><CalendarDays size={14} />{t("calendarTimeView.datum")}</Btn>} />
      <Picker width={240} placeholder={t("tasksBulkBar.label_suchen")} items={labels.map((l) => ({ value: l.label, label: l.label, icon: <span className="w-2 h-2 rounded-full" style={{ background: l.color ?? "var(--brand)" }} /> }))}
        onSelect={(v) => onPatch({ add_labels: [v] })}
        footer={<input placeholder={t("tasksBulkBar.neues_label_enter")} aria-label={t("tasksBulkBar.neues_label_fuer_auswahl")} className="field !h-8 !text-[12.5px]" onKeyDown={(e) => { const v = (e.target as HTMLInputElement).value.trim(); if (e.key === "Enter" && v) { onPatch({ add_labels: [v] }); (e.target as HTMLInputElement).value = ""; } }} />}
        trigger={() => <Btn label={t("tasksBulkBar.label_fuer_auswahl")}><Tag size={14} />Label</Btn>} />
      <Picker width={240} placeholder={t("tasksBulkBar.projekt_suchen")}
        items={[{ value: "", label: t("tasksBulkBar.kein_projekt"), icon: <FolderKanban size={14} className="text-fg-subtle" /> }, ...projects.filter((p) => p.status === "active").map((p) => ({ value: p.id, label: p.name, icon: p.icon ? <span>{p.icon}</span> : <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} /> }))]}
        onSelect={(v) => onPatch({ project_id: v || null })} trigger={() => <Btn label={t("tasksBulkBar.projekt_fuer_auswahl")}><FolderKanban size={14} />{t("calendarTimeExtras.projekt")}</Btn>} />
      <span className="w-px h-5 bg-[var(--separator)] mx-1 shrink-0" />
      <button onClick={onDelete} aria-label={t("tasksBulkBar.auswahl_loeschen")} className="h-10 md:h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-[13px] font-medium text-danger hover:bg-danger/10 press"><Trash2 size={14} />{t("chatChatPanel.loeschen")}</button>
      <button onClick={onClear} aria-label={t("tasksBulkBar.auswahl_aufheben")} className="h-10 w-10 md:h-8 md:w-8 rounded-lg inline-flex items-center justify-center text-fg-muted hover:text-fg-strong hover:bg-bg-hover press"><X size={15} /></button>
    </motion.div>
  );
}
