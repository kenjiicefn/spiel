// Projekte verwalten: anlegen (Farbe/Emoji), bearbeiten, archivieren, löschen – mit Fortschrittsbalken.
import { t } from "../../i18n";
import { useState } from "react";
import { Archive, ArchiveRestore, FolderPlus, Pencil, Trash2 } from "lucide-react";
import { api } from "../../api";
import { Modal, Button, IconButton, Input, Textarea, toast, confirmDialog, EmptyState } from "../../components/ui";
import { motion, spring } from "../../design/motion";
import { type Project, PROJECT_COLORS, cx } from "./shared";

const EMOJIS = ["🚀", "🎯", "💼", "🛠️", "📣", "🎨", "📦", "💡", "📈", "🧾", "🤝", "🌱", "⚡", "🏁", "🧪", "📅"];

export function ProgressBar({ p, height = 6 }: { p: Project; height?: number }) {
  const pct = p.task_count ? Math.round((p.done_count / p.task_count) * 100) : 0;
  return (
    <div className="rounded-full bg-bg-3 overflow-hidden" style={{ height }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className="h-full rounded-full" style={{ background: p.color }} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={spring} />
    </div>
  );
}

export function ProjectForm({ guildId, project, onDone, onCancel }: { guildId: string; project?: Project; onDone: (p: Project) => void; onCancel: () => void }) {
  const [name, setName] = useState(project?.name ?? "");
  const [color, setColor] = useState(project?.color ?? PROJECT_COLORS[0]);
  const [icon, setIcon] = useState<string | null>(project?.icon ?? "🚀");
  const [description, setDescription] = useState(project?.description ?? "");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const body = { name: name.trim(), color, icon, description };
      const p = project ? await api<Project>(`/guilds/${guildId}/projects/${project.id}`, { method: "PATCH", body }) : await api<Project>(`/guilds/${guildId}/projects`, { body });
      toast(project ? t("tasksProjects.projekt_gespeichert") : `Projekt „${p.name}“ erstellt`, { kind: "success" });
      onDone(p);
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <div>
      <div className="flex items-end gap-3">
        <div className="w-11 h-11 mb-3 rounded-xl flex items-center justify-center text-[22px] shrink-0" style={{ background: `color-mix(in oklab, ${color} 22%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${color} 40%, transparent)` }}>
          {icon ?? <span className="w-3 h-3 rounded-full" style={{ background: color }} />}
        </div>
        <Input label="Name" autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} placeholder={t("crmForms.z_b_website_relaunch")} wrapClassName="flex-1" maxLength={80} />
      </div>
      <div className="section-label mb-1.5">Symbol</div>
      <div className="flex flex-wrap gap-1 mb-3">
        <button onClick={() => setIcon(null)} className={cx("w-8 h-8 rounded-lg flex items-center justify-center hover:bg-bg-hover", icon === null && "bg-bg-active ring-1 ring-brand/50")} aria-label={t("tasksProjects.kein_symbol")}><span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} /></button>
        {EMOJIS.map((e) => <button key={e} onClick={() => setIcon(e)} className={cx("w-8 h-8 rounded-lg text-[17px] hover:bg-bg-hover press", icon === e && "bg-bg-active ring-1 ring-brand/50")}>{e}</button>)}
      </div>
      <div className="section-label mb-1.5">{t("socialCampaigns.farbe")}</div>
      <div className="flex flex-wrap gap-2 mb-4">
        {PROJECT_COLORS.map((c) => (
          <button key={c} onClick={() => setColor(c)} aria-label={`Farbe ${c}`} className="w-7 h-7 rounded-full press transition-transform"
            style={{ background: c, boxShadow: color === c ? `0 0 0 2px var(--bg-1, #fff), 0 0 0 4px ${c}` : "inset 0 0 0 1px rgb(0 0 0 / .1)" }} />
        ))}
      </div>
      <Textarea label={t("guildSettings.beschreibung")} hint="optional" value={description} onChange={(e: any) => setDescription(e.target.value)} placeholder="Worum geht es in diesem Projekt?" />
      <div className="flex justify-end gap-2 mt-1">
        <Button kind="secondary" onClick={onCancel}>{t("chatChatDialogs.abbrechen")}</Button>
        <Button onClick={save} loading={busy} disabled={!name.trim()} sound={false}>{project ? t("chatMessageItem.speichern") : t("tasksExtras.projekt_erstellen")}</Button>
      </div>
    </div>
  );
}

export default function ProjectsModal({ guildId, projects, onClose, onChanged, startNew }: { guildId: string; projects: Project[]; onClose: () => void; onChanged: () => void; startNew?: boolean }) {
  const [edit, setEdit] = useState<Project | "new" | null>(startNew ? "new" : null);
  const active = projects.filter((p) => p.status === "active");
  const archived = projects.filter((p) => p.status === "archived");

  const archive = async (p: Project) => {
    await api(`/guilds/${guildId}/projects/${p.id}`, { method: "PATCH", body: { status: p.status === "active" ? "archived" : "active" } }).catch((e) => toast(e.message, { kind: "error" }));
    toast(p.status === "active" ? `„${p.name}“ archiviert` : `„${p.name}“ wiederhergestellt`, { kind: "info" });
    onChanged();
  };
  const del = async (p: Project) => {
    if (!(await confirmDialog({ title: t("guildSettings.name_loeschen", { name: p.name }), text: t("tasksProjects.die_aufgaben_bleiben_erhalten_und"), confirm: t("chatChatPanel.loeschen"), danger: true }))) return;
    try { await api(`/guilds/${guildId}/projects/${p.id}`, { method: "DELETE" }); toast(t("tasksProjects.projekt_geloescht"), { kind: "info" }); onChanged(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };

  const Row = ({ p }: { p: Project }) => (
    <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-bg-hover group">
      <div className="w-9 h-9 rounded-lg flex items-center justify-center text-[17px] shrink-0" style={{ background: `color-mix(in oklab, ${p.color} 20%, transparent)` }}>
        {p.icon ?? <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className={cx("font-medium truncate", p.status === "archived" ? "text-fg-muted" : "text-fg-strong")}>{p.name}</span>
          <span className="text-[12px] text-fg-muted tabular-nums shrink-0">{p.done_count}/{p.task_count} erledigt</span>
        </div>
        <div className="mt-1.5"><ProgressBar p={p} height={5} /></div>
      </div>
      <div className="flex opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
        <IconButton size="sm" label={t("chatMessageItem.bearbeiten")} onClick={() => setEdit(p)}><Pencil size={14} /></IconButton>
        <IconButton size="sm" label={p.status === "active" ? t("tasksProjects.archivieren") : t("tasksProjects.wiederherstellen")} onClick={() => archive(p)}>{p.status === "active" ? <Archive size={14} /> : <ArchiveRestore size={14} />}</IconButton>
        <IconButton size="sm" label={t("chatChatPanel.loeschen")} tone="danger" onClick={() => del(p)}><Trash2 size={14} /></IconButton>
      </div>
    </div>
  );

  return (
    <Modal size="md" onClose={onClose} icon={<FolderPlus size={18} />} title={edit === "new" ? t("tasksProjects.neues_projekt") : edit ? t("tasksProjects.projekt_bearbeiten") : t("modals.projekte")}
      subtitle={edit ? undefined : t("tasksProjects.buendle_aufgaben_und_verfolge_den")}>
      {edit ? (
        <ProjectForm guildId={guildId} project={edit === "new" ? undefined : edit} onCancel={() => (startNew && edit === "new" ? onClose() : setEdit(null))} onDone={() => { onChanged(); if (startNew) onClose(); else setEdit(null); }} />
      ) : (
        <div>
          {active.length === 0 && archived.length === 0 ? (
            <EmptyState icon={<FolderPlus size={24} />} title={t("tasksProjects.noch_keine_projekte")} text={t("tasksProjects.projekte_gruppieren_aufgaben_z_b")} />
          ) : (
            <div className="-mx-3 space-y-0.5">{active.map((p) => <Row key={p.id} p={p} />)}</div>
          )}
          {archived.length > 0 && (
            <>
              <div className="section-label mt-4 mb-1">{t("channelSettings.archiviert")}</div>
              <div className="-mx-3 space-y-0.5">{archived.map((p) => <Row key={p.id} p={p} />)}</div>
            </>
          )}
          <div className="flex justify-end mt-4"><Button icon={<FolderPlus size={15} />} onClick={() => setEdit("new")}>{t("tasksExtras.projekt_erstellen")}</Button></div>
        </div>
      )}
    </Modal>
  );
}
