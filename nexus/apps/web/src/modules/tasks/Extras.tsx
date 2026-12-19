// Aufgaben+: Dialoge für Labels, Vorlagen, Regeln sowie CSV-Import/Export.
import { t as tr, getLocale } from "../../i18n";
import { useEffect, useRef, useState } from "react";
import { ArrowRightLeft, Download, FileUp, FolderPlus, LayoutTemplate, Plus, Tag, Trash2, Upload, Workflow, Pencil, Check } from "lucide-react";
import { api, BASE } from "../../api";
import { Modal, Button, IconButton, Input, Textarea, Select, Segmented, Switch, toast, confirmDialog, EmptyState } from "../../components/ui";
import { motion, spring } from "../../design/motion";
import { type Project, type LabelInfo, type Status, STATUS_META, STATUS_ORDER, PROJECT_COLORS, StatusIcon, cx, addDays, today, labelColor, memberName } from "./shared";
import { useStore } from "../../store";

// ------------------------------------------------------------------ Labels verwalten
export function LabelsModal({ guildId, labels, onClose, onChanged }: { guildId: string; labels: LabelInfo[]; onClose: () => void; onChanged: () => void }) {
  const [edit, setEdit] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [newName, setNewName] = useState("");
  const base = `/guilds/${guildId}/tasks/labels`;
  const run = async (fn: () => Promise<any>) => { try { await fn(); onChanged(); } catch (e: any) { toast(e.message, { kind: "error" }); } };
  const setColor = (l: string, c: string) => run(() => api(`${base}/color`, { method: "PUT", body: { name: l, color: c } }));
  const rename = (l: string) => { const n = name.trim(); setEdit(null); if (n && n !== l) run(() => api(`${base}/rename`, { body: { from: l, to: n } })); };
  const del = async (l: string) => { if (await confirmDialog({ title: tr("tasksExtras.label_l_loeschen", { l }), text: tr("tasksExtras.es_wird_von_allen_aufgaben"), confirm: tr("chatChatPanel.loeschen"), danger: true })) run(() => api(`${base}?name=${encodeURIComponent(l)}`, { method: "DELETE" })); };
  const add = () => { const n = newName.trim(); if (!n) return; setNewName(""); run(() => api(`${base}/color`, { method: "PUT", body: { name: n, color: PROJECT_COLORS[Math.floor(Math.random() * 8)] } })); };
  return (
    <Modal size="md" icon={<Tag size={18} />} title="Labels" subtitle={tr("tasksExtras.farben_und_namen_fuer_den")} onClose={onClose}>
      <div className="flex gap-2 mb-3">
        <Input aria-label={tr("tasksExtras.neues_label_2")} value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder={tr("tasksExtras.neues_label")} wrapClassName="flex-1" maxLength={32} />
        <Button icon={<Plus size={15} />} onClick={add} disabled={!newName.trim()} sound={false}>{tr("connectorsProviderSheet.anlegen")}</Button>
      </div>
      {labels.length === 0 ? <EmptyState icon={<Tag size={22} />} title={tr("tasksExtras.noch_keine_labels")} text={tr("tasksExtras.labels_vergibst_du_in_der")} /> : (
        <div className="-mx-2 space-y-0.5">
          {labels.map((l) => (
            <div key={l.label} className="flex items-center gap-2 px-2 h-11 md:h-10 rounded-lg hover:bg-bg-hover group">
              <ColorDot color={l.color ?? labelColor(l.label)} onPick={(c) => setColor(l.label, c)} />
              {edit === l.label ? (
                <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onBlur={() => rename(l.label)} onKeyDown={(e) => { if (e.key === "Enter") rename(l.label); if (e.key === "Escape") setEdit(null); }}
                  className="flex-1 h-8 px-2 rounded-lg bg-bg-3 border border-[var(--separator)] text-[13.5px] text-fg-strong outline-none focus:ring-2 ring-brand/40" maxLength={32} />
              ) : <span className="flex-1 truncate text-[14px] text-fg-strong">{l.label}</span>}
              <span className="text-[12px] text-fg-muted tabular-nums">{l.count} {l.count === 1 ? tr("calendarEventDialog.aufgabe") : tr("crmDetail.aufgaben")}</span>
              <span className="flex md:opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                <IconButton size="sm" label={tr("tasksExtras.umbenennen")} onClick={() => { setEdit(l.label); setName(l.label); }}><Pencil size={14} /></IconButton>
                <IconButton size="sm" label={tr("chatChatPanel.loeschen")} tone="danger" onClick={() => del(l.label)}><Trash2 size={14} /></IconButton>
              </span>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

export function ColorDot({ color, onPick }: { color: string; onPick: (c: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative">
      <button type="button" aria-label={tr("tasksExtras.farbe_aendern")} onClick={() => setOpen((o) => !o)} className="w-5 h-5 rounded-full press shrink-0" style={{ background: color, boxShadow: "inset 0 0 0 1px rgb(0 0 0 / .12)" }} />
      {open && (
        <span className="absolute left-0 top-7 z-20 glass-strong rounded-xl p-2 shadow-2 grid grid-cols-5 gap-1.5 w-[148px]">
          {PROJECT_COLORS.map((c) => (
            <button key={c} type="button" aria-label={`Farbe ${c}`} onClick={() => { onPick(c); setOpen(false); }} className="w-6 h-6 rounded-full press flex items-center justify-center" style={{ background: c }}>
              {c === color && <Check size={12} className="text-white" strokeWidth={3} />}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

// ------------------------------------------------------------------ Vorlagen
type Tpl = { id: string; kind: "task" | "project"; name: string; data: any };

/** „Titel | 3“, „- Unteraufgabe | 1“ → Vorlagen-Aufgaben */
export function parseTemplateLines(text: string) {
  const out: any[] = [];
  for (const raw of text.split("\n")) {
    if (!raw.trim()) continue;
    const sub = /^\s*[-–•*]\s+/.test(raw) || /^\s{2,}\S/.test(raw);
    const body = raw.replace(/^\s*[-–•*]\s+/, "").trim();
    const m = body.match(/^(.*?)\s*\|\s*(\d{1,4})\s*$/);
    const t: any = { title: (m ? m[1] : body).trim() };
    if (!t.title) continue;
    if (m) t.offset_days = Number(m[2]);
    if (sub && out.length) (out[out.length - 1].subtasks ??= []).push(t); else out.push(t);
  }
  return out;
}
const countT = (l: any[] = []): number => l.reduce((a, t) => a + 1 + countT(t.subtasks), 0);
const linesFrom = (tasks: any[] = []) => tasks.flatMap((t) => [`${t.title}${t.offset_days != null ? ` | ${t.offset_days}` : ""}`, ...(t.subtasks ?? []).map((s: any) => `- ${s.title}${s.offset_days != null ? ` | ${s.offset_days}` : ""}`)]).join("\n");

export function TemplatesModal({ guildId, projects, currentProject, onClose, onCreated }: { guildId: string; projects: Project[]; currentProject?: string; onClose: () => void; onCreated: (projectId?: string) => void }) {
  const [list, setList] = useState<Tpl[] | null>(null);
  const [tab, setTab] = useState<"project" | "task">("project");
  const [mode, setMode] = useState<"list" | "edit" | "use">("list");
  const [cur, setCur] = useState<Tpl | null>(null);
  const [name, setName] = useState(""); const [text, setText] = useState(""); const [desc, setDesc] = useState(""); const [color, setColor] = useState(PROJECT_COLORS[0]);
  const [fromProject, setFromProject] = useState(currentProject && projects.some((p) => p.id === currentProject) ? currentProject : "");
  const [start, setStart] = useState(today()); const [useName, setUseName] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => api<Tpl[]>(`/guilds/${guildId}/tasks/templates`).then(setList).catch((e) => toast(e.message, { kind: "error" }));
  useEffect(() => { load(); }, []);
  const shown = (list ?? []).filter((t) => t.kind === tab);

  const openEdit = (t: Tpl | null) => {
    setCur(t); setName(t?.name ?? "");
    if (tab === "project") { setText(linesFrom(t?.data.tasks)); setDesc(t?.data.project?.description ?? ""); setColor(t?.data.project?.color ?? PROJECT_COLORS[0]); }
    else { setText(t?.data.title ?? ""); setDesc(t?.data.description ?? ""); }
    setMode("edit");
  };
  const save = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const body: any = { kind: tab, name: name.trim(), data: tab === "project" ? { project: { color, description: desc }, tasks: parseTemplateLines(text) } : { title: text.trim() || name.trim(), description: desc } };
      if (cur) await api(`/guilds/${guildId}/tasks/templates/${cur.id}`, { method: "PATCH", body }); else await api(`/guilds/${guildId}/tasks/templates`, { body });
      toast(tr("crmTemplates.vorlage_gespeichert"), { kind: "success" }); setMode("list"); load();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const fromCurrent = async () => {
    if (!fromProject || !name.trim()) return;
    setBusy(true);
    try { await api(`/guilds/${guildId}/tasks/templates`, { body: { kind: "project", name: name.trim(), data: {}, from_project: fromProject } }); toast(tr("tasksExtras.projekt_als_vorlage_gespeichert"), { kind: "success" }); setMode("list"); load(); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const del = async (t: Tpl) => { if (await confirmDialog({ title: tr("tasksExtras.vorlage_name_loeschen", { name: t.name }), confirm: tr("chatChatPanel.loeschen"), danger: true })) { await api(`/guilds/${guildId}/tasks/templates/${t.id}`, { method: "DELETE" }).catch((e) => toast(e.message, { kind: "error" })); load(); } };
  const use = async () => {
    if (!cur) return;
    setBusy(true);
    try {
      const r: any = await api(`/guilds/${guildId}/tasks/templates/${cur.id}/use`, { body: { name: useName.trim() || undefined, start, project_id: currentProject && currentProject !== "all" && currentProject !== "none" ? currentProject : undefined } });
      toast(cur.kind === "project" ? tr("tasksExtras.projekt_name_mit_created_aufgaben", { name: r.project.name, created: r.created }) : `${r.key} angelegt`, { kind: "success" });
      onCreated(cur.kind === "project" ? r.project.id : undefined); onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };

  return (
    <Modal size="lg" icon={<LayoutTemplate size={18} />} onClose={onClose}
      title={mode === "list" ? tr("crmView.vorlagen") : mode === "use" ? `„${cur?.name}“ verwenden` : cur ? tr("crmTemplates.vorlage_bearbeiten") : tr("crmTemplates.neue_vorlage")}
      subtitle={mode === "list" ? tr("tasksExtras.wiederkehrende_ablaeufe_mit_einem_klick") : undefined}>
      {mode === "list" && (
        <div>
          <div className="flex items-center gap-3 mb-3">
            <Segmented size="sm" value={tab} onChange={setTab} options={[{ value: "project", label: tr("tasksExtras.projektvorlagen") }, { value: "task", label: tr("tasksExtras.aufgabenvorlagen") }]} />
            <div className="flex-1" />
            <Button size="sm" icon={<Plus size={14} />} onClick={() => openEdit(null)} sound={false}>{tr("crmTemplates.neue_vorlage")}</Button>
          </div>
          {list === null ? <div className="h-24" /> : shown.length === 0 ? (
            <EmptyState icon={<LayoutTemplate size={24} />} title={tab === "project" ? tr("tasksExtras.noch_keine_projektvorlagen") : tr("tasksExtras.noch_keine_aufgabenvorlagen")}
              text={tab === "project" ? tr("tasksExtras.speichere_ein_bestehendes_projekt_als") : tr("tasksExtras.z_b_monatsabschluss_mit_beschreibung")} />
          ) : (
            <div className="-mx-2 space-y-0.5">
              {shown.map((t, i) => (
                <motion.div key={t.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0, transition: { ...spring, delay: i * 0.02 } }} className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-bg-hover group">
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ background: `color-mix(in oklab, ${t.data.project?.color ?? "var(--brand)"} 20%, transparent)` }}><LayoutTemplate size={16} className="text-fg-muted" /></div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-fg-strong truncate">{t.name}</div>
                    <div className="text-[12px] text-fg-muted">{t.kind === "project" ? `${countT(t.data.tasks)} Aufgaben` : t.data.title}</div>
                  </div>
                  <span className="flex md:opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                    <IconButton size="sm" label={tr("chatMessageItem.bearbeiten")} onClick={() => { setTab(t.kind); openEdit(t); }}><Pencil size={14} /></IconButton>
                    <IconButton size="sm" label={tr("chatChatPanel.loeschen")} tone="danger" onClick={() => del(t)}><Trash2 size={14} /></IconButton>
                  </span>
                  <Button size="sm" kind="secondary" onClick={() => { setCur(t); setUseName(""); setStart(today()); setMode("use"); }} sound={false}>{tr("tasksExtras.verwenden")}</Button>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}
      {mode === "edit" && (
        <div>
          <Input label={tr("tasksExtras.name_der_vorlage")} autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={tab === "project" ? "z. B. Kunden-Onboarding" : "z. B. Monatsabschluss"} maxLength={80} />
          {tab === "project" ? (
            <>
              <Textarea label={tr("crmDetail.aufgaben")} hint="eine pro Zeile · „- “ davor = Unteraufgabe · „| 5“ am Ende = fällig nach 5 Tagen" value={text} onChange={(e: any) => setText(e.target.value)} rows={8}
                placeholder={"Kickoff-Termin | 2\nVertrag unterschreiben | 5\n- Entwurf prüfen | 3\nZugänge einrichten | 7"} />
              <div className="section-label mb-1.5">{tr("socialCampaigns.farbe")}</div>
              <div className="flex flex-wrap gap-2 mb-3">{PROJECT_COLORS.map((c) => <button key={c} onClick={() => setColor(c)} aria-label={`Farbe ${c}`} className="w-7 h-7 rounded-full press" style={{ background: c, boxShadow: color === c ? `0 0 0 2px var(--bg-1, #fff), 0 0 0 4px ${c}` : "inset 0 0 0 1px rgb(0 0 0 / .1)" }} />)}</div>
            </>
          ) : (
            <>
              <Input label={tr("tasksExtras.aufgabentitel")} value={text} onChange={(e) => setText(e.target.value)} placeholder={tr("tasksExtras.titel_der_angelegten_aufgabe")} maxLength={300} />
              <Textarea label={tr("guildSettings.beschreibung")} hint={tr("tasksExtras.markdown_z_b_eine_checkliste")} value={desc} onChange={(e: any) => setDesc(e.target.value)} rows={5} />
            </>
          )}
          {!cur && tab === "project" && projects.length > 0 && (
            <div className="rounded-xl glass-subtle p-3 mb-3">
              <div className="text-[13px] font-medium text-fg-strong mb-2">{tr("tasksExtras.oder_ein_bestehendes_projekt_uebernehmen")}</div>
              <div className="flex gap-2">
                <Select aria-label={tr("calendarTimeExtras.projekt")} value={fromProject} onChange={(e: any) => setFromProject(e.target.value)} className="flex-1">
                  <option value="">{tr("tasksExtras.projekt_waehlen")}</option>{projects.filter((p) => p.status === "active").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
                <Button kind="secondary" onClick={fromCurrent} disabled={!fromProject || !name.trim()} loading={busy} sound={false}>{tr("chatClaudeSessions.uebernehmen")}</Button>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2"><Button kind="secondary" onClick={() => setMode("list")}>{tr("chatChatDialogs.zurueck")}</Button><Button onClick={save} loading={busy} disabled={!name.trim() || (tab === "project" && !parseTemplateLines(text).length)} sound={false}>{tr("chatMessageItem.speichern")}</Button></div>
        </div>
      )}
      {mode === "use" && cur && (
        <div>
          <Input label={cur.kind === "project" ? tr("tasksExtras.projektname") : tr("calendarEventDialog.titel")} hint="optional" value={useName} onChange={(e) => setUseName(e.target.value)} placeholder={cur.name} maxLength={80} />
          <Input label={tr("calendarEventDialog.startdatum")} type="date" value={start} onChange={(e) => setStart(e.target.value)} hint={tr("tasksExtras.faelligkeiten_der_vorlage_zaehlen_ab")} />
          {cur.kind === "project" && <div className="text-[12.5px] text-fg-muted mb-3">Es werden {countT(cur.data.tasks)} Aufgaben angelegt{cur.data.tasks?.some((t: any) => t.offset_days != null) ? tr("tasksExtras.die_letzte_faellig_am_v", { v: new Date(addDays(start, Math.max(...cur.data.tasks.map((t: any) => t.offset_days ?? 0)))+"T12:00").toLocaleDateString(getLocale(), { day: "numeric", month: "long" }) }) : ""}.</div>}
          <div className="flex justify-end gap-2"><Button kind="secondary" onClick={() => setMode("list")}>{tr("chatChatDialogs.zurueck")}</Button><Button icon={<FolderPlus size={15} />} onClick={use} loading={busy} sound={false}>{cur.kind === "project" ? tr("tasksExtras.projekt_erstellen") : tr("tasksExtras.aufgabe_anlegen")}</Button></div>
        </div>
      )}
    </Modal>
  );
}

// ------------------------------------------------------------------ Regeln
type Rule = { id: string; project_id: string | null; name: string; trigger_status: Status; action: any; enabled: boolean };

export function RulesModal({ guild, projects, onClose }: { guild: any; projects: Project[]; onClose: () => void }) {
  const gid = guild.id;
  const members = useStore((s) => s.members[gid]) ?? [];
  const [rules, setRules] = useState<Rule[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [trigger, setTrigger] = useState<Status>("done");
  const [project, setProject] = useState("");
  const [type, setType] = useState<"assign" | "label" | "message" | "comment">("label");
  const [person, setPerson] = useState(""); const [label, setLabel] = useState(""); const [channel, setChannel] = useState(""); const [text, setText] = useState("");
  const channels = (guild.channels ?? []).filter((c: any) => c.type === "text");
  const load = () => api<Rule[]>(`/guilds/${gid}/tasks/rules`).then(setRules).catch((e) => toast(e.message, { kind: "error" }));
  useEffect(() => { load(); }, []);
  const describe = (a: any) => a.type === "assign" ? (a.user_id ? tr("tasksExtras.weise_v_zu", { v: memberName(members, a.user_id) }) : tr("tasksExtras.entferne_die_zuweisung")) : a.type === "label" ? tr("tasksExtras.setze_das_label_label", { label: a.label })
    : a.type === "message" ? tr("tasksExtras.poste_in_v_text", { v: channels.find((c: any) => c.id === a.channel_id)?.name ?? tr("connectorsProviderSheet.kanal"), text: a.text }) : `kommentiere: „${a.text}“`;
  const valid = type === "assign" ? true : type === "label" ? !!label.trim() : type === "message" ? !!channel && !!text.trim() : !!text.trim();
  const save = async () => {
    const action = type === "assign" ? { type, user_id: person || null } : type === "label" ? { type, label: label.trim() } : type === "message" ? { type, channel_id: channel, text: text.trim() } : { type, text: text.trim() };
    try { await api(`/guilds/${gid}/tasks/rules`, { body: { trigger_status: trigger, project_id: project || null, action } }); setAdding(false); setLabel(""); setText(""); toast(tr("tasksExtras.regel_gespeichert"), { kind: "success" }); load(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const toggle = async (r: Rule) => { setRules((l) => l && l.map((x) => (x.id === r.id ? { ...x, enabled: !x.enabled } : x))); await api(`/guilds/${gid}/tasks/rules/${r.id}`, { method: "PATCH", body: { trigger_status: r.trigger_status, project_id: r.project_id, action: r.action, name: r.name, enabled: !r.enabled } }).catch((e) => { toast(e.message, { kind: "error" }); load(); }); };
  const del = async (r: Rule) => { await api(`/guilds/${gid}/tasks/rules/${r.id}`, { method: "DELETE" }).catch((e) => toast(e.message, { kind: "error" })); load(); };

  return (
    <Modal size="lg" icon={<Workflow size={18} />} title={tr("tasksExtras.regeln")} subtitle={tr("tasksExtras.wenn_eine_aufgabe_ihren_status")} onClose={onClose}>
      {rules === null ? <div className="h-20" /> : rules.length === 0 && !adding ? (
        <EmptyState icon={<Workflow size={24} />} title={tr("tasksExtras.noch_keine_regeln")} text={tr("tasksExtras.z_b_wenn_eine_aufgabe")}
          action={<Button icon={<Plus size={15} />} onClick={() => setAdding(true)} sound={false}>{tr("tasksExtras.regel_anlegen")}</Button>} />
      ) : (
        <div className="-mx-2 space-y-1 mb-3">
          {rules.map((r) => (
            <div key={r.id} className={cx("flex items-center gap-3 px-3 py-2.5 rounded-xl glass-subtle", !r.enabled && "opacity-60")}>
              <ArrowRightLeft size={15} className="text-fg-muted shrink-0" />
              <div className="flex-1 min-w-0 text-[13.5px] text-fg leading-snug">
                {tr("tasksExtras.wenn")} <span className="inline-flex items-center gap-1 font-medium text-fg-strong align-middle"><StatusIcon status={r.trigger_status} size={13} />{STATUS_META[r.trigger_status].label}</span>
                {r.project_id && <> in <b className="font-medium text-fg-strong">{projects.find((p) => p.id === r.project_id)?.name ?? tr("calendarTimeExtras.projekt")}</b></>}, dann {describe(r.action)}.
              </div>
              <Switch checked={r.enabled} onChange={() => toggle(r)} label={tr("tasksExtras.regel_aktiv")} />
              <IconButton size="sm" label={tr("tasksExtras.regel_loeschen")} tone="danger" onClick={() => del(r)}><Trash2 size={14} /></IconButton>
            </div>
          ))}
        </div>
      )}
      {adding ? (
        <div className="rounded-xl surface p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select label={tr("tasksExtras.wenn_der_status_wechselt_zu")} value={trigger} onChange={(e: any) => setTrigger(e.target.value)}>{STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}</Select>
            <Select label={tr("tasksExtras.in_projekt")} value={project} onChange={(e: any) => setProject(e.target.value)}><option value="">{tr("tasksExtras.alle_projekte")}</option>{projects.filter((p) => p.status === "active").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
          </div>
          <Select label={tr("tasksExtras.dann")} value={type} onChange={(e: any) => setType(e.target.value)}>
            <option value="label">{tr("tasksExtras.label_setzen")}</option><option value="assign">{tr("tasksExtras.person_zuweisen")}</option><option value="message">{tr("tasksExtras.nachricht_in_kanal_posten")}</option><option value="comment">{tr("tasksExtras.kommentar_schreiben")}</option>
          </Select>
          {type === "assign" && <Select label="Person" value={person} onChange={(e: any) => setPerson(e.target.value)}><option value="">{tr("tasksExtras.niemand_zuweisung_entfernen")}</option>{members.map((m: any) => <option key={m.id} value={m.id}>{m.nick ?? m.display_name}</option>)}</Select>}
          {type === "label" && <Input label="Label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={tr("tasksExtras.z_b_geprueft")} maxLength={32} />}
          {type === "message" && <Select label={tr("connectorsProviderSheet.kanal")} value={channel} onChange={(e: any) => setChannel(e.target.value)}><option value="">{tr("tasksExtras.kanal_waehlen")}</option>{channels.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}</Select>}
          {(type === "message" || type === "comment") && <Textarea label="Text" hint="Platzhalter: {key} {title} {assignee} {status} {project}" value={text} onChange={(e: any) => setText(e.target.value)} rows={2} placeholder="✅ {key} „{title}“ ist {status}" />}
          <div className="flex justify-end gap-2"><Button kind="secondary" onClick={() => setAdding(false)}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={save} disabled={!valid} sound={false}>{tr("tasksExtras.regel_speichern")}</Button></div>
        </div>
      ) : rules && rules.length > 0 && <Button kind="secondary" icon={<Plus size={15} />} onClick={() => setAdding(true)} sound={false}>{tr("tasksExtras.regel_hinzufuegen")}</Button>}
    </Modal>
  );
}

// ------------------------------------------------------------------ CSV Import / Export
export function CsvModal({ guildId, onClose, onImported }: { guildId: string; onClose: () => void; onImported: () => void }) {
  const [csv, setCsv] = useState("");
  const [res, setRes] = useState<{ preview?: number; created?: number; errors: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const doExport = async () => {
    try {
      const r = await fetch(`${BASE}/api/guilds/${guildId}/tasks/export`, { credentials: "include" });
      if (!r.ok) throw new Error(tr("tasksExtras.export_fehlgeschlagen"));
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a"); a.href = url; a.download = `aufgaben-${today()}.csv`; a.click(); URL.revokeObjectURL(url);
      toast(tr("tasksExtras.export_gestartet"), { kind: "success" });
    } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const run = async (dry: boolean) => {
    setBusy(true);
    try {
      const r: any = await api(`/guilds/${guildId}/tasks/import`, { body: { csv, dry_run: dry } });
      setRes(r);
      if (!dry) { toast(`${r.created} Aufgaben importiert`, { kind: "success" }); onImported(); if (!r.errors.length) onClose(); }
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const pick = async (f?: File | null) => { if (!f) return; setCsv(await f.text()); setRes(null); };
  return (
    <Modal size="lg" icon={<FileUp size={18} />} title={tr("tasksExtras.import_export")} subtitle={tr("tasksExtras.aufgaben_als_csv_mitnehmen_oder")} onClose={onClose}>
      <div className="rounded-xl glass-subtle p-3.5 flex items-center gap-3 mb-4">
        <div className="flex-1"><div className="font-medium text-fg-strong text-[14px]">{tr("tasksExtras.alle_aufgaben_exportieren")}</div><div className="text-[12.5px] text-fg-muted">{tr("tasksExtras.semikolon_getrennte_csv_oeffnet_direkt")}</div></div>
        <Button kind="secondary" icon={<Download size={15} />} onClick={doExport} sound={false}>{tr("tasksExtras.csv_laden")}</Button>
      </div>
      <div className="section-label mb-1.5">{tr("calendarFeedDialog.importieren")}</div>
      <div className="text-[12.5px] text-fg-muted mb-2">{tr("tasksExtras.kopfzeile_mit")} <b>{tr("calendarEventDialog.titel")}</b>; optional Beschreibung, Status, Priorität, Zuweisung, Projekt, Fällig, Start, Schätzung (min), Labels, Wiederholung. Fehlende Projekte werden angelegt.</div>
      <div className="flex gap-2 mb-2">
        <input ref={file} type="file" accept=".csv,text/csv,text/plain" hidden onChange={(e) => pick(e.target.files?.[0])} aria-label={tr("tasksExtras.csv_datei_waehlen")} />
        <Button kind="secondary" icon={<Upload size={15} />} onClick={() => file.current?.click()} sound={false}>{tr("userSettings.datei_waehlen")}</Button>
        <span className="text-[12.5px] text-fg-muted self-center">{tr("tasksExtras.oder_inhalt_einfuegen")}</span>
      </div>
      <Textarea aria-label={tr("tasksExtras.csv_inhalt")} value={csv} onChange={(e: any) => { setCsv(e.target.value); setRes(null); }} rows={6} placeholder={"Titel;Status;Fällig;Projekt\nAngebot schreiben;In Arbeit;morgen;Vertrieb"} className="font-mono text-[12.5px]" />
      {res && (
        <div className={cx("rounded-xl p-3 text-[13px] mb-3", res.errors.length ? "bg-warn/10" : "bg-ok/10")}>
          <div className="font-medium text-fg-strong">{res.preview !== undefined ? tr("tasksExtras.preview_aufgaben_bereit_zum_import", { preview: res.preview }) : `${res.created} Aufgaben importiert`}{res.errors.length ? ` · ${res.errors.length} Hinweise` : ""}</div>
          {res.errors.slice(0, 6).map((e, i) => <div key={i} className="text-fg-muted text-[12.5px] mt-0.5">{e}</div>)}
          {res.errors.length > 6 && <div className="text-fg-muted text-[12.5px]">… und {res.errors.length - 6} weitere</div>}
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button kind="secondary" onClick={() => run(true)} disabled={!csv.trim()} loading={busy} sound={false}>{tr("tasksExtras.pruefen")}</Button>
        <Button onClick={() => run(false)} disabled={!csv.trim()} loading={busy} sound={false}>{tr("calendarFeedDialog.importieren")}</Button>
      </div>
    </Modal>
  );
}

