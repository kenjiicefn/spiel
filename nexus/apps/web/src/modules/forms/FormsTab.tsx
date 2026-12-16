// Formular-Baukasten: Liste mit Link zum Kopieren, Builder (Felder, Aktion, Spamschutz, Upload), Antworten.
import { t, fmtDateTime, fmtDate } from "../../i18n";
import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Bell, Copy, ExternalLink, FileInput, Inbox, LifeBuoy, Mail, MessageSquare, Paperclip, Plus, Star, Trash2, UserPlus, CheckCircle2, ListChecks, Eye, Pencil, Undo2, ShieldCheck } from "lucide-react";
import { api, fileUrl, fmtBytes } from "../../api";
import { useStore } from "../../store";
import { Badge, Button, confirmDialog, Input, IconButton, Segmented, Select, Sheet, Skeleton, Switch, Textarea, toast, Toggle, Chip } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { HubEmpty, rise } from "../tasks/hubkit";
import { useHubUpdates } from "../tasks/shared";
import { blankField, copyText, FIELD_MAPS, FIELD_TYPES, publicUrl, rel, TEMPLATES, type Form, type FormAction, type FormField, type Submission } from "./shared";

const COLOR = "#ac8e68";
const TPL_ICON: Record<string, any> = { mail: Mail, life: LifeBuoy, star: Star };

export default function FormsTab({ guild }: { guild: any }) {
  const gid = guild.id;
  const [forms, setForms] = useState<Form[] | null>(null);
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState<Partial<Form> | null>(null);
  const [view, setView] = useState<Form | null>(null);
  const load = useCallback(() => api<Form[]>(`/guilds/${gid}/forms`).then((f) => { setForms(f); setErr(""); }).catch((e) => setErr(e.message)), [gid]);
  useEffect(() => { setForms(null); load(); }, [load]);
  useHubUpdates(gid, ["forms"], load);

  const toggle = async (f: Form, enabled: boolean) => {
    setForms((x) => x?.map((y) => (y.id === f.id ? { ...y, enabled } : y)) ?? x);
    try { await api(`/guilds/${gid}/forms/${f.id}`, { method: "PATCH", body: { enabled } }); } catch (e: any) { toast(e.message, { kind: "error" }); load(); }
  };
  const remove = async (f: Form) => {
    if (!(await confirmDialog({ title: t("forms.formular_loeschen"), text: t("forms.formular_loeschen_text", { name: f.name }), confirm: t("forms.loeschen"), danger: true }))) return;
    try { await api(`/guilds/${gid}/forms/${f.id}`, { method: "DELETE" }); playUi("success"); load(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const fromTemplate = (id: string) => {
    const tp = TEMPLATES.find((x) => x.id === id)!;
    setEdit({ name: tp.name(), title: tp.name(), action: tp.action, fields: tp.fields(), thank_you: t("forms.danke_standard") });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-[13px] text-fg-muted max-w-[560px]">{t("forms.formulare_intro")}</p>
        <Button icon={<Plus size={15} />} onClick={() => setEdit({})} data-testid="new-form">{t("forms.neues_formular")}</Button>
      </div>
      {err && !forms && <div className="text-danger text-[13px]" role="alert">{err}</div>}
      {!forms && !err && <div className="space-y-2.5" aria-busy="true" aria-label={t("app.laedt")}>{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[92px] !rounded-2xl" style={{ animationDelay: `${i * 80}ms` }} />)}</div>}
      {forms && forms.length === 0 && (
        <HubEmpty icon={<FileInput size={30} />} color={COLOR} title={t("forms.noch_kein_formular")} text={t("forms.noch_kein_formular_text")}
          actions={<div className="grid gap-2.5 sm:grid-cols-3 w-full max-w-[720px]">
            {TEMPLATES.map((tp, i) => { const I = TPL_ICON[tp.icon]; return (
              <button key={tp.id} {...rise(i)} onClick={() => fromTemplate(tp.id)} className={`surface p-3.5 text-left hover:bg-bg-hover transition-colors press min-h-11 ${rise(i).className}`}>
                <I size={18} style={{ color: COLOR }} /><div className="font-semibold text-fg-strong mt-2 text-[14px]">{tp.name()}</div><div className="text-[12.5px] text-fg-muted mt-0.5">{tp.text()}</div>
              </button>); })}
          </div>} />
      )}
      {forms && forms.length > 0 && (
        <ul className="space-y-2.5">
          {forms.map((f, i) => (
            <li key={f.id} {...rise(i)} className={`surface p-4 min-w-0 ${rise(i).className}`} data-form={f.slug}>
              <div className="flex items-start gap-3 flex-wrap">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-fg-strong text-[15px] truncate">{f.name}</span>
                    <Badge tone={f.enabled ? "ok" : "neutral"}>{f.enabled ? t("forms.aktiv") : t("forms.pausiert")}</Badge>
                    <Badge tone="info">{f.action === "lead" ? t("forms.aktion_lead_kurz") : f.action === "task" ? t("forms.aktion_task_kurz") : t("forms.aktion_message_kurz")}</Badge>
                    {(f.new_submissions ?? 0) > 0 && <Badge tone="brand">{t("forms.n_neu", { count: f.new_submissions })}</Badge>}
                  </div>
                  <div className="text-[12.5px] text-fg-muted mt-1">{t("forms.antworten_gesamt", { count: f.submissions ?? 0 })}{f.last_submission_at ? ` · ${t("forms.zuletzt", { when: rel(f.last_submission_at) })}` : ""} · {t("forms.n_felder", { count: f.fields.length })}</div>
                </div>
                <Switch checked={f.enabled} onChange={(v) => toggle(f, v)} label={t("forms.formular_aktiv")} />
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-bg-3/60 border border-[var(--separator)] pl-3 pr-1 py-1 min-w-0">
                <code className="text-[12.5px] text-fg truncate flex-1 select-all" data-link>{publicUrl(f.path)}</code>
                <IconButton label={t("forms.link_kopieren")} size="sm" onClick={() => copyText(publicUrl(f.path), t("forms.link_kopiert"))} data-copy-link><Copy size={14} /></IconButton>
                <a href={publicUrl(f.path)} target="_blank" rel="noreferrer" aria-label={t("forms.seite_oeffnen")} title={t("forms.seite_oeffnen")} className="press inline-flex items-center justify-center w-7 h-7 rounded-lg text-fg-muted hover:text-fg-strong hover:bg-bg-hover"><ExternalLink size={14} /></a>
              </div>
              <div className="mt-3 flex items-center gap-2 flex-wrap">
                <Button kind="secondary" size="sm" icon={<Inbox size={14} />} onClick={() => setView(f)}>{t("forms.antworten")}</Button>
                <Button kind="glass" size="sm" icon={<Pencil size={14} />} onClick={() => setEdit(f)}>{t("forms.bearbeiten")}</Button>
                <div className="flex-1" />
                <IconButton label={t("forms.formular_loeschen")} tone="danger" size="sm" onClick={() => remove(f)}><Trash2 size={14} /></IconButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      {edit && <Builder guild={guild} initial={edit} onClose={() => setEdit(null)} onSaved={(f) => { setEdit(null); load(); if (!edit.id) toast(t("forms.formular_ist_online"), { kind: "success", action: { label: t("forms.link_kopieren"), onClick: () => copyText(publicUrl(f.path), t("forms.link_kopiert")) } }); }} />}
      {view && <Responses gid={gid} form={view} onClose={() => { setView(null); load(); }} />}
    </div>
  );
}

// ------------------------------------------------------------------ Builder
function Builder({ guild, initial, onClose, onSaved }: { guild: any; initial: Partial<Form>; onClose: () => void; onSaved: (f: Form) => void }) {
  const gid = guild.id;
  const members = (useStore((s) => s.members[gid]) ?? []).filter((m: any) => !m.is_bot);
  const channels = (guild.channels ?? []).filter((c: any) => ["text", "announcement", "forum"].includes(c.type));
  const [pipelines, setPipelines] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  useEffect(() => { api<any[]>(`/guilds/${gid}/pipelines`).then(setPipelines).catch(() => {}); api<any[]>(`/guilds/${gid}/projects`).then(setProjects).catch(() => {}); }, [gid]);
  const isNew = !initial.id;
  const [f, setF] = useState<Partial<Form>>(() => ({
    name: "", title: "", description: "", submit_label: "", thank_you: "", action: "lead" as FormAction, action_config: {}, allow_upload: false, max_upload_mb: 5, max_files: 3, notify_user_ids: [], enabled: true, min_seconds: 3,
    ...initial,
    fields: initial.fields?.length ? initial.fields.map((x) => ({ ...x })) : [
      { key: "name", label: t("forms.f_name"), type: "text", required: true, map: "name" }, { key: "email", label: t("forms.f_email"), type: "email", required: true, map: "email" },
      { key: "phone", label: t("forms.f_phone"), type: "phone", required: false, map: "phone" }, { key: "message", label: t("forms.f_message"), type: "textarea", required: true, map: "message" }],
  }));
  const [slug, setSlug] = useState(initial.slug ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const fields = f.fields as FormField[];
  const setField = (i: number, p: Partial<FormField>) => set({ fields: fields.map((x, k) => (k === i ? { ...x, ...p } : x)) });
  const move = (i: number, d: -1 | 1) => { const a = [...fields]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; set({ fields: a }); };
  const cfg = f.action_config ?? {};
  const setCfg = (p: Record<string, string>) => set({ action_config: { ...cfg, ...p } });

  const save = async () => {
    setError("");
    if (!f.name?.trim()) return setError(t("forms.name_fehlt"));
    const clean = fields.filter((x) => x.label.trim()).map((x) => ({ ...x, options: x.type === "select" ? (x.options ?? []).map((o) => o.trim()).filter(Boolean) : undefined }));
    if (!clean.length) return setError(t("forms.mind_ein_feld"));
    if (clean.some((x) => x.type === "select" && !x.options?.length)) return setError(t("forms.auswahl_braucht_optionen"));
    if (f.action === "message" && !cfg.channel_id) return setError(t("forms.kanal_waehlen"));
    setBusy(true);
    try {
      const body = { ...f, fields: clean, ...(slug && slug !== initial.slug ? { slug } : {}) };
      delete (body as any).id; delete (body as any).path; delete (body as any).guild_id; delete (body as any).created_at; delete (body as any).updated_at; delete (body as any).created_by;
      delete (body as any).submissions; delete (body as any).new_submissions; delete (body as any).last_submission_at;
      const r = isNew ? await api<Form>(`/guilds/${gid}/forms`, { body }) : await api<Form>(`/guilds/${gid}/forms/${initial.id}`, { method: "PATCH", body });
      playUi("success");
      onSaved(r);
    } catch (e: any) { setError(e.message); setBusy(false); }
  };

  return (
    <Sheet width={640} onClose={onClose} title={isNew ? t("forms.neues_formular") : t("forms.formular_bearbeiten")}
      footer={<div className="flex items-center gap-2 w-full">{error && <div role="alert" className="text-[12.5px] text-danger flex-1 min-w-0">{error}</div>}<div className="flex-1" /><Button kind="secondary" onClick={onClose}>{t("forms.abbrechen")}</Button><Button loading={busy} onClick={save} data-testid="save-form">{isNew ? t("forms.formular_anlegen") : t("forms.speichern")}</Button></div>}>
      <div className="space-y-6 pb-2">
        <section>
          <Input label={t("forms.name")} hint={t("forms.name_hint")} value={f.name ?? ""} onChange={(e) => set({ name: e.target.value, ...(isNew && (!f.title || f.title === f.name) ? { title: e.target.value } : {}) })} maxLength={100} autoFocus data-testid="form-name" />
          <Input label={t("forms.ueberschrift")} value={f.title ?? ""} onChange={(e) => set({ title: e.target.value })} maxLength={150} />
          <Textarea label={t("forms.einleitung")} value={f.description ?? ""} onChange={(e: any) => set({ description: e.target.value })} maxLength={2000} rows={2} />
          <div className="field-link">
            <Input label={t("forms.link_name")} hint={t("forms.link_name_hint")} value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} placeholder={isNew ? t("forms.automatisch") : ""} maxLength={60} />
            <div className="text-[12px] text-fg-subtle -mt-2 mb-1 break-all">{publicUrl(`/f/${slug || "…"}`)}</div>
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between mb-2"><h3 className="section-label">{t("forms.felder")}</h3><span className="text-[12px] text-fg-subtle">{t("forms.n_felder", { count: fields.length })}</span></div>
          <ul className="space-y-2.5">
            {fields.map((x, i) => (
              <li key={i} className="surface p-3 min-w-0" data-field-row>
                <div className="flex items-start gap-2">
                  <div className="flex flex-col pt-1"><IconButton label={t("forms.nach_oben")} size="sm" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={13} /></IconButton><IconButton label={t("forms.nach_unten")} size="sm" disabled={i === fields.length - 1} onClick={() => move(i, 1)}><ArrowDown size={13} /></IconButton></div>
                  <div className="flex-1 min-w-0 grid gap-x-3 sm:grid-cols-[1fr_150px]">
                    <Input label={t("forms.beschriftung")} value={x.label} onChange={(e) => setField(i, { label: e.target.value })} maxLength={120} wrapClassName="!mb-2" data-field-label />
                    <Select label={t("forms.feldtyp")} value={x.type} onChange={(e: any) => setField(i, { type: e.target.value, ...(e.target.value === "select" && !x.options?.length ? { options: [""] } : {}) })}>{FIELD_TYPES.map((o) => <option key={o.value} value={o.value}>{o.label()}</option>)}</Select>
                  </div>
                  <IconButton label={t("forms.feld_entfernen")} tone="danger" size="sm" onClick={() => set({ fields: fields.filter((_, k) => k !== i) })}><Trash2 size={14} /></IconButton>
                </div>
                {x.type === "select" && <Textarea label={t("forms.optionen")} hint={t("forms.optionen_hint")} rows={3} value={(x.options ?? []).join("\n")} onChange={(e: any) => setField(i, { options: e.target.value.split("\n") })} />}
                <div className="flex items-center gap-x-4 gap-y-2 flex-wrap pl-9">
                  <label className="inline-flex items-center gap-2 text-[13px] text-fg min-h-9 cursor-pointer"><input type="checkbox" className="w-4 h-4 accent-[var(--brand)]" checked={x.required} onChange={(e) => setField(i, { required: e.target.checked })} />{t("forms.pflichtfeld")}</label>
                  {f.action === "lead" && !["checkbox", "number", "date", "select"].includes(x.type) && (
                    <label className="inline-flex items-center gap-2 text-[13px] text-fg-muted min-h-9">{t("forms.crm_zuordnung")}
                      <select className="field !h-8 !py-0 !w-auto" value={x.map ?? ""} onChange={(e) => setField(i, { map: e.target.value as any })} aria-label={t("forms.crm_zuordnung")}>{FIELD_MAPS.map((o) => <option key={o.value} value={o.value}>{o.label()}</option>)}</select>
                    </label>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <div className="flex gap-2 flex-wrap mt-2.5">
            <Button kind="glass" size="sm" icon={<Plus size={14} />} onClick={() => set({ fields: [...fields, blankField()] })} data-testid="add-field">{t("forms.feld_hinzufuegen")}</Button>
          </div>
        </section>

        <section>
          <h3 className="section-label mb-2">{t("forms.was_passiert_mit_antworten")}</h3>
          <Segmented<FormAction> value={f.action as FormAction} onChange={(v) => set({ action: v })} options={[{ value: "lead", label: t("forms.aktion_lead") }, { value: "task", label: t("forms.aktion_task") }, { value: "message", label: t("forms.aktion_message") }]} />
          <p className="text-[12.5px] text-fg-muted mt-2 mb-3">{f.action === "lead" ? t("forms.aktion_lead_text") : f.action === "task" ? t("forms.aktion_task_text") : t("forms.aktion_message_text")}</p>
          {f.action === "lead" && <Select label={t("forms.pipeline")} value={cfg.pipeline_id ?? ""} onChange={(e: any) => setCfg({ pipeline_id: e.target.value })}><option value="">{t("forms.standard_pipeline")}</option>{pipelines.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>}
          {f.action === "task" && <div className="grid gap-x-3 sm:grid-cols-2">
            <Select label={t("forms.projekt")} value={cfg.project_id ?? ""} onChange={(e: any) => setCfg({ project_id: e.target.value })}><option value="">{t("forms.kein_projekt")}</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
            <Select label={t("forms.zugewiesen_an")} value={cfg.assignee_id ?? ""} onChange={(e: any) => setCfg({ assignee_id: e.target.value })}><option value="">{t("forms.niemand")}</option>{members.map((m: any) => <option key={m.id} value={m.id}>{m.display_name}</option>)}</Select>
          </div>}
          {f.action === "message" && <Select label={t("forms.kanal")} value={cfg.channel_id ?? ""} onChange={(e: any) => setCfg({ channel_id: e.target.value })} data-testid="form-channel"><option value="">{t("forms.kanal_waehlen_option")}</option>{channels.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}</Select>}
          <Textarea label={t("forms.danke_text")} hint={t("forms.danke_text_hint")} value={f.thank_you ?? ""} onChange={(e: any) => set({ thank_you: e.target.value })} maxLength={1000} rows={2} placeholder={t("forms.danke_standard")} />
          <Input label={t("forms.button_text")} value={f.submit_label ?? ""} onChange={(e) => set({ submit_label: e.target.value })} maxLength={40} placeholder={t("forms.absenden")} />
        </section>

        <section>
          <h3 className="section-label mb-2 flex items-center gap-1.5"><Bell size={13} />{t("forms.benachrichtigung")}</h3>
          <p className="text-[12.5px] text-fg-muted mb-2">{t("forms.benachrichtigung_text")}</p>
          <div className="flex gap-1.5 flex-wrap">
            {members.map((m: any) => { const on = (f.notify_user_ids ?? []).includes(m.id); return <Chip key={m.id} active={on} onClick={() => set({ notify_user_ids: on ? (f.notify_user_ids ?? []).filter((x) => x !== m.id) : [...(f.notify_user_ids ?? []), m.id] })}>{m.display_name}</Chip>; })}
          </div>
          <div className="text-[12px] text-fg-subtle mt-1.5">{(f.notify_user_ids ?? []).length ? t("forms.nur_ausgewaehlte") : t("forms.alle_mit_datenrecht")}</div>
        </section>

        <section>
          <h3 className="section-label mb-2 flex items-center gap-1.5"><Paperclip size={13} />{t("forms.datei_upload")}</h3>
          <Toggle checked={!!f.allow_upload} onChange={(v) => set({ allow_upload: v })} label={t("forms.uploads_erlauben")} description={t("forms.uploads_erlauben_text")} />
          {f.allow_upload && <div className="grid gap-x-3 grid-cols-2 mt-3">
            <Input label={t("forms.max_dateien")} type="number" min={1} max={5} value={f.max_files ?? 3} onChange={(e) => set({ max_files: Math.min(5, Math.max(1, Number(e.target.value) || 1)) })} />
            <Input label={t("forms.max_mb")} type="number" min={1} max={10} value={f.max_upload_mb ?? 5} onChange={(e) => set({ max_upload_mb: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })} />
          </div>}
        </section>

        <section>
          <h3 className="section-label mb-2 flex items-center gap-1.5"><ShieldCheck size={13} />{t("forms.spamschutz")}</h3>
          <ul className="text-[12.5px] text-fg-muted space-y-1 list-disc pl-5 mb-3"><li>{t("forms.spam_honeypot")}</li><li>{t("forms.spam_limit")}</li><li>{t("forms.spam_upload")}</li></ul>
          <Input label={t("forms.mindestzeit")} hint={t("forms.sekunden")} type="number" min={0} max={120} value={f.min_seconds ?? 3} onChange={(e) => set({ min_seconds: Math.min(120, Math.max(0, Number(e.target.value) || 0)) })} />
        </section>
      </div>
    </Sheet>
  );
}

// ------------------------------------------------------------------ Antworten
function Responses({ gid, form, onClose }: { gid: string; form: Form; onClose: () => void }) {
  const [rows, setRows] = useState<Submission[] | null>(null);
  const [filter, setFilter] = useState<"all" | "new">("all");
  const [err, setErr] = useState("");
  const load = useCallback(() => api<Submission[]>(`/guilds/${gid}/forms/${form.id}/submissions`).then((r) => { setRows(r); setErr(""); }).catch((e) => setErr(e.message)), [gid, form.id]);
  useEffect(() => { load(); }, [load]);
  useHubUpdates(gid, ["forms"], load);
  const select = useStore((s) => s.select);
  const mark = async (s: Submission, status: "new" | "handled") => { try { await api(`/guilds/${gid}/form-submissions/${s.id}`, { method: "PATCH", body: { status } }); if (status === "handled") playUi("complete"); load(); } catch (e: any) { toast(e.message, { kind: "error" }); } };
  const del = async (s: Submission) => {
    if (!(await confirmDialog({ title: t("forms.antwort_loeschen"), text: t("forms.antwort_loeschen_text"), confirm: t("forms.loeschen"), danger: true }))) return;
    try { await api(`/guilds/${gid}/form-submissions/${s.id}`, { method: "DELETE" }); load(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const shown = (rows ?? []).filter((r) => filter === "all" || r.status === "new");
  const goto = (hub: string) => { onClose(); select(gid, `hub:${hub}`); };
  return (
    <Sheet width={560} onClose={onClose} title={t("forms.antworten_titel", { name: form.name })}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <Segmented<"all" | "new"> size="sm" value={filter} onChange={setFilter} options={[{ value: "all", label: t("forms.alle") }, { value: "new", label: t("forms.nur_neue") }]} />
        <span className="text-[12px] text-fg-subtle">{t("forms.n_eintraege", { count: rows?.length ?? 0 })}</span>
      </div>
      {err && <div role="alert" className="text-danger text-[13px]">{err}</div>}
      {!rows && !err && <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 !rounded-xl" />)}</div>}
      {rows && shown.length === 0 && <HubEmpty compact icon={<Inbox size={24} />} color={COLOR} title={filter === "new" ? t("forms.keine_neuen") : t("forms.noch_keine_antworten")} text={filter === "new" ? t("forms.keine_neuen_text") : t("forms.noch_keine_antworten_text")}
        actions={filter === "all" ? <Button kind="secondary" size="sm" icon={<Copy size={13} />} onClick={() => copyText(publicUrl(form.path), t("forms.link_kopiert"))}>{t("forms.link_kopieren")}</Button> : undefined} />}
      <ul className="space-y-2.5">
        {shown.map((s, i) => (
          <li key={s.id} {...rise(i)} data-submission className={`surface p-3.5 min-w-0 ${rise(i).className}`}>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[12px] text-fg-muted">{fmtDateTime(s.created_at)}</span>
              {s.status === "new" ? <Badge tone="brand">{t("forms.neu")}</Badge> : <Badge tone="ok"><CheckCircle2 size={11} />{t("forms.erledigt")}</Badge>}
              <div className="flex-1" />
              {s.status === "new" ? <IconButton label={t("forms.als_erledigt_markieren")} size="sm" onClick={() => mark(s, "handled")}><CheckCircle2 size={15} /></IconButton> : <IconButton label={t("forms.wieder_oeffnen")} size="sm" onClick={() => mark(s, "new")}><Undo2 size={15} /></IconButton>}
              <IconButton label={t("forms.antwort_loeschen")} tone="danger" size="sm" onClick={() => del(s)}><Trash2 size={14} /></IconButton>
            </div>
            <dl className="space-y-1.5">
              {form.fields.filter((fl) => s.data[fl.key] !== undefined && s.data[fl.key] !== "").map((fl) => (
                <div key={fl.key} className="min-w-0"><dt className="text-[11.5px] text-fg-subtle">{fl.label}</dt><dd className="text-[13.5px] text-fg-strong whitespace-pre-wrap break-words">{s.data[fl.key] === true ? t("forms.ja") : s.data[fl.key] === false ? t("forms.nein") : String(s.data[fl.key])}</dd></div>
              ))}
            </dl>
            {s.files.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{s.files.map((fi) => <a key={fi.id} href={fileUrl(fi.id, fi.name) + "?download=1"} className="inline-flex items-center gap-1.5 h-7 px-2 rounded-lg bg-bg-3 text-[12.5px] text-fg hover:text-fg-strong max-w-full"><Paperclip size={12} /><span className="truncate">{fi.name}</span><span className="text-fg-subtle">{fmtBytes(fi.size)}</span></a>)}</div>}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {s.result.contact_id && <Button kind="glass" size="sm" icon={<UserPlus size={13} />} onClick={() => goto("crm")}>{t("forms.kontakt_im_crm")}</Button>}
              {s.result.deal_id && <Button kind="glass" size="sm" icon={<Eye size={13} />} onClick={() => goto("crm")}>{t("forms.deal_im_crm")}</Button>}
              {s.result.task_id && <Button kind="glass" size="sm" icon={<ListChecks size={13} />} onClick={() => goto("tasks")}>{t("forms.aufgabe_oeffnen")}</Button>}
              {s.result.message_id && <Badge tone="info"><MessageSquare size={11} />{t("forms.im_chat_gepostet")}</Badge>}
              {s.result.error && <Badge tone="danger">{t("forms.aktion_fehlgeschlagen")}</Badge>}
            </div>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
