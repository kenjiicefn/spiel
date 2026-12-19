// Detail-Schublade für Kontakt, Firma oder Deal – mit Timeline und Schnellaktionen.
import { t as tr } from "../../i18n";
import { useEffect, useState, type ReactNode } from "react";
import { Building2, CalendarClock, CheckSquare, FileText, Globe, Mail, MapPin, MessageSquare, Pencil, Phone, Plus, StickyNote, Trash2, Users, Video, Cake, Tag, Sparkles, Receipt } from "lucide-react";
import { api } from "../../api";
import { Badge, Button, IconButton, Segmented, Sheet, Spinner, confirmDialog, toast } from "../../components/ui";
import { motion, AnimatePresence, springSnappy } from "../../design/motion";
import { playUi } from "../../design/sounds";
import { ContactModal, CompanyModal, DealModal } from "./Forms";
import { InitialsAvatar, OwnerAvatar, TagChips, contactName, eur, fmtDate, openInvoicesWith, relTime, useHubData, useMembers, usePipelines } from "./shared";
import { SendTemplateModal } from "./Templates";
import { AssistMenu } from "../assist/AssistMenu";

export type RecordRef = { kind: "contact" | "company" | "deal"; id: string };

const ACT = {
  note: { label: tr("crmDetail.notiz"), icon: StickyNote, color: "#ffd60a" },
  call: { label: tr("crmDetail.anruf"), icon: Phone, color: "#30d158" },
  email: { label: tr("crmDetail.e_mail"), icon: Mail, color: "#0a84ff" },
  meeting: { label: "Meeting", icon: Video, color: "#bf5af2" },
  task: { label: tr("calendarEventDialog.aufgabe"), icon: CheckSquare, color: "#ff9f0a" },
  system: { label: "System", icon: Sparkles, color: "#8e8e93" },
} as const;
const DOC_STATUS: Record<string, [string, any]> = {
  draft: ["Entwurf", "neutral"], sent: ["Offen", "info"], paid: ["Bezahlt", "ok"], overdue: ["Überfällig", "danger"], canceled: ["Storniert", "neutral"], accepted: ["Angenommen", "ok"], declined: ["Abgelehnt", "danger"],
};

export function RecordSheet({ guildId, record, onClose, onOpen }: { guildId: string; record: RecordRef; onClose: () => void; onOpen: (r: RecordRef) => void }) {
  const path = `/guilds/${guildId}/${record.kind === "contact" ? "contacts" : record.kind === "company" ? "companies" : "deals"}/${record.id}`;
  const { data, loading, reload } = useHubData<any>(guildId, ["crm", "invoices"], path, null);
  const acts = useHubData<any[]>(guildId, ["crm"], `/guilds/${guildId}/activities?${record.kind}_id=${record.id}`, []);
  const [edit, setEdit] = useState(false);
  const [newDeal, setNewDeal] = useState(false);
  const [newContact, setNewContact] = useState(false);
  const { byId } = useMembers(guildId);
  const pl = usePipelines(guildId);
  const stageOf = (key: string, pid?: string | null) => pl.info(pid ?? data?.pipeline_id, key);
  const [filter, setFilter] = useState<"all" | "note" | "call" | "email" | "task">("all");
  const [mailing, setMailing] = useState(false);

  const del = async () => {
    const what = record.kind === "contact" ? tr("calendarEventDialog.kontakt") : record.kind === "company" ? tr("crmDetail.firma") : "Deal";
    if (!(await confirmDialog({ title: tr("crmDetail.what_loeschen", { what }), text: tr("crmDetail.aktivitaeten_werden_mitgeloescht_das_laesst"), confirm: tr("chatChatPanel.loeschen"), danger: true }))) return;
    try { await api(path, { method: "DELETE" }); toast(tr("crmDetail.what_geloescht", { what }), { kind: "success" }); onClose(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };

  const title = !data ? "" : record.kind === "contact" ? contactName(data) : record.kind === "company" ? data.name : data.title;
  const quote = () => openInvoicesWith(guildId, {
    kind: "quote", company_id: record.kind === "company" ? data.id : data.company_id, contact_id: record.kind === "contact" ? data.id : data.contact_id ?? null,
    deal_id: record.kind === "deal" ? data.id : null, subject: record.kind === "deal" ? `Angebot ${data.title}` : undefined,
  });

  return (
    <Sheet title={record.kind === "contact" ? tr("calendarEventDialog.kontakt") : record.kind === "company" ? tr("crmDetail.firma") : "Deal"} width={580} onClose={onClose}>
      {loading && !data ? <div className="flex justify-center py-20"><Spinner size={22} /></div> : !data ? <div className="text-fg-muted">{tr("crmDetail.nicht_gefunden")}</div> : (
        <div className="-mt-1">
          {/* Kopf */}
          <div className="flex items-start gap-4">
            {record.kind === "deal"
              ? <div className="w-16 h-16 rounded-[30%] flex items-center justify-center text-white shrink-0" style={{ background: `linear-gradient(135deg, color-mix(in oklab, ${stageOf(data.stage).color} 75%, white), ${stageOf(data.stage).color})` }}><Receipt size={26} /></div>
              : <InitialsAvatar name={title} size={64} square={record.kind === "company"} />}
            <div className="min-w-0 flex-1 pt-0.5">
              <h2 className="text-[22px] font-semibold text-fg-strong tracking-tight leading-tight" style={{ fontFamily: "var(--font-display)" }}>{title}</h2>
              <div className="text-[13.5px] text-fg-muted mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                {record.kind === "contact" && <>{data.position && <span>{data.position}</span>}{data.company_name && <button className="text-brand hover:underline" onClick={() => onOpen({ kind: "company", id: data.company_id })}>{data.company_name}</button>}</>}
                {record.kind === "company" && <>{data.industry && <span>{data.industry}</span>}{data.city && <span>· {data.city}</span>}{data.customer_no && <span>{tr("crmDetail.kd_nr_customer_no", { customer_no: data.customer_no })}</span>}</>}
                {record.kind === "deal" && <><Badge tone="neutral"><span className="w-1.5 h-1.5 rounded-full" style={{ background: stageOf(data.stage).color }} />{stageOf(data.stage).label}</Badge><span className="tabular-nums font-semibold text-fg-strong">{eur(data.value_cents)}</span><span>· {data.probability} %</span></>}
              </div>
              {data.tags?.length > 0 && <div className="mt-2"><TagChips tags={data.tags} max={8} /></div>}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mt-4">
            <Button size="sm" icon={<FileText size={14} />} onClick={quote}>{tr("crmDetail.angebot_erstellen")}</Button>
            <Button size="sm" kind="secondary" icon={<Mail size={14} />} onClick={() => setMailing(true)}>{tr("crmDetail.mit_vorlage_mailen")}</Button>
            <AssistMenu guildId={guildId} testId="assist-crm" items={[{ action: "crm.summary", ref: { [`${record.kind}_id`]: record.id } }, { action: "crm.invoice_draft", ref: { [`${record.kind}_id`]: record.id } }]} />
            {record.kind !== "deal" && <Button size="sm" kind="secondary" icon={<Plus size={14} />} onClick={() => setNewDeal(true)}>Deal</Button>}
            {record.kind === "company" && <Button size="sm" kind="secondary" icon={<Users size={14} />} onClick={() => setNewContact(true)}>{tr("calendarEventDialog.kontakt")}</Button>}
            <div className="flex-1" />
            <IconButton label={tr("chatMessageItem.bearbeiten")} size="sm" onClick={() => setEdit(true)}><Pencil size={15} /></IconButton>
            <IconButton label={tr("chatChatPanel.loeschen")} size="sm" tone="danger" onClick={del}><Trash2 size={15} /></IconButton>
          </div>

          {/* Daten */}
          <div className="surface mt-4 p-1.5">
            {record.kind !== "deal" && <>
              {data.email && <InfoRow icon={<Mail size={15} />} label={tr("crmDetail.e_mail")}><a className="text-brand hover:underline" href={`mailto:${data.email}`}>{data.email}</a></InfoRow>}
              {data.phone && <InfoRow icon={<Phone size={15} />} label={tr("crmDetail.telefon")}><a className="text-brand hover:underline" href={`tel:${data.phone.replace(/[^\d+]/g, "")}`}>{data.phone}</a></InfoRow>}
              {data.website && <InfoRow icon={<Globe size={15} />} label="Website"><a className="text-brand hover:underline" target="_blank" rel="noreferrer" href={/^https?:/.test(data.website) ? data.website : `https://${data.website}`}>{data.website}</a></InfoRow>}
              {(data.street || data.city) && <InfoRow icon={<MapPin size={15} />} label={tr("crmDetail.adresse")}>{[data.street, [data.zip, data.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</InfoRow>}
              {data.vat_id && <InfoRow icon={<FileText size={15} />} label={tr("crmDetail.ust_idnr")}>{data.vat_id}</InfoRow>}
              {data.birthday && <InfoRow icon={<Cake size={15} />} label={tr("crmDetail.geburtstag")}>{fmtDate(data.birthday, { day: "numeric", month: "long" })}</InfoRow>}
              {data.source && <InfoRow icon={<Tag size={15} />} label={tr("crmDetail.quelle")}>{data.source}</InfoRow>}
            </>}
            {record.kind === "deal" && <>
              {data.company_name && <InfoRow icon={<Building2 size={15} />} label={tr("crmDetail.firma")}><button className="text-brand hover:underline" onClick={() => onOpen({ kind: "company", id: data.company_id })}>{data.company_name}</button></InfoRow>}
              {data.contact_name && <InfoRow icon={<Users size={15} />} label={tr("calendarEventDialog.kontakt")}><button className="text-brand hover:underline" onClick={() => onOpen({ kind: "contact", id: data.contact_id })}>{data.contact_name}</button>
                {data.contact_email && <a className="ml-2 text-fg-muted hover:text-brand" href={`mailto:${data.contact_email}`} title={tr("crmDetail.e_mail_schreiben")}><Mail size={13} className="inline" /></a>}
                {data.contact_phone && <a className="ml-1.5 text-fg-muted hover:text-brand" href={`tel:${data.contact_phone.replace(/[^\d+]/g, "")}`} title={tr("crmDetail.anrufen")}><Phone size={13} className="inline" /></a>}</InfoRow>}
              {data.expected_close && <InfoRow icon={<CalendarClock size={15} />} label={tr("crmDetail.abschluss")}>{fmtDate(data.expected_close)}</InfoRow>}
              {data.lost_reason && <InfoRow icon={<MessageSquare size={15} />} label={tr("crmDetail.verlustgrund")}>{data.lost_reason}</InfoRow>}
            </>}
            <InfoRow icon={<span className="w-[15px] flex justify-center"><OwnerAvatar guildId={guildId} userId={data.owner_id} size={16} /></span>} label={tr("crmDetail.verantwortlich")}>{byId(data.owner_id)?.display_name ?? "–"}</InfoRow>
            {data.notes && <div className="px-3 py-2.5 text-[13.5px] text-fg whitespace-pre-wrap border-t border-[var(--separator)] mt-1">{data.notes}</div>}
          </div>

          {/* Verknüpfungen */}
          {record.kind === "company" && data.contacts?.length > 0 && (
            <Section title={`Kontakte · ${data.contacts.length}`}>
              {data.contacts.map((c: any) => (
                <LinkRow key={c.id} onClick={() => onOpen({ kind: "contact", id: c.id })} left={<InitialsAvatar name={contactName(c)} size={28} />} title={contactName(c)} sub={c.position || c.email} />
              ))}
            </Section>
          )}
          {record.kind !== "deal" && data.deals?.length > 0 && (
            <Section title={`Deals · ${data.deals.length}`}>
              {data.deals.map((d: any) => (
                <LinkRow key={d.id} onClick={() => onOpen({ kind: "deal", id: d.id })} left={<span className="w-2.5 h-2.5 rounded-full mx-[9px]" style={{ background: stageOf(d.stage, d.pipeline_id).color }} />}
                  title={d.title} sub={stageOf(d.stage, d.pipeline_id).label} right={<span className="tabular-nums font-medium text-fg-strong">{eur(d.value_cents)}</span>} />
              ))}
            </Section>
          )}
          {data.documents?.length > 0 && (
            <Section title={tr("crmDetail.angebote_rechnungen")}>
              {data.documents.map((d: any) => (
                <LinkRow key={d.id} onClick={() => { sessionStorage.setItem("nexus.invoices.open", d.id); openInvoicesWith(guildId, { kind: d.kind }); sessionStorage.removeItem("nexus.invoices.prefill"); }}
                  left={<FileText size={16} className="text-fg-muted mx-1.5" />} title={d.number ?? (d.kind === "quote" ? tr("crmDetail.angebot_entwurf") : tr("crmDetail.rechnung_entwurf"))} sub={fmtDate(d.issue_date)}
                  right={<span className="flex items-center gap-2"><Badge tone={DOC_STATUS[d.status]?.[1]}>{DOC_STATUS[d.status]?.[0]}</Badge><span className="tabular-nums">{eur(d.gross_cents)}</span></span>} />
              ))}
            </Section>
          )}

          {/* Timeline */}
          <div className="mt-6">
            <div className="section-label mb-2">{tr("crmDetail.aktivitaeten")}</div>
            <Composer guildId={guildId} record={record} onAdded={() => acts.reload()} />
            <div className="mt-3 overflow-x-auto [scrollbar-width:none]"><Segmented size="sm" value={filter} onChange={setFilter} options={[{ value: "all", label: `Alle · ${acts.data.length}` }, { value: "note", label: tr("crmDetail.notizen") }, { value: "call", label: tr("designMobileNav.anrufe") }, { value: "email", label: tr("crmDetail.e_mails") }, { value: "task", label: tr("crmDetail.aufgaben") }]} /></div>
            <Timeline items={filter === "all" ? acts.data : acts.data.filter((a) => a.type === filter || (filter === "note" && a.type === "meeting"))} loading={acts.loading} guildId={guildId} record={record} onChange={acts.reload} />
          </div>
        </div>
      )}
      {edit && data && record.kind === "contact" && <ContactModal guildId={guildId} initial={data} onClose={() => setEdit(false)} onSaved={reload} />}
      {edit && data && record.kind === "company" && <CompanyModal guildId={guildId} initial={data} onClose={() => setEdit(false)} onSaved={reload} />}
      {edit && data && record.kind === "deal" && <DealModal guildId={guildId} initial={data} onClose={() => setEdit(false)} onSaved={reload} />}
      {mailing && data && <SendTemplateModal guildId={guildId} ctx={{ contact_id: record.kind === "contact" ? data.id : data.contact_id ?? null, company_id: record.kind === "company" ? data.id : data.company_id ?? null, deal_id: record.kind === "deal" ? data.id : null }}
        onClose={() => setMailing(false)} onSent={(m) => { api(`/guilds/${guildId}/activities`, { body: { type: "email", body: `${m.subject}\n\n${m.body}`.slice(0, 1500), [`${record.kind}_id`]: record.id } }).then(() => acts.reload()).catch(() => {}); }} />}
      {newDeal && data && <DealModal guildId={guildId} presetCompanyId={record.kind === "company" ? data.id : data.company_id ?? undefined} presetContactId={record.kind === "contact" ? data.id : undefined} onClose={() => setNewDeal(false)} onSaved={reload} />}
      {newContact && data && <ContactModal guildId={guildId} presetCompanyId={data.id} onClose={() => setNewContact(false)} onSaved={reload} />}
    </Sheet>
  );
}

function InfoRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-3 py-2 text-[13.5px] rounded-[10px]">
      <span className="text-fg-muted shrink-0">{icon}</span>
      <span className="w-[100px] shrink-0 text-fg-muted">{label}</span>
      <span className="min-w-0 truncate text-fg-strong">{children}</span>
    </div>
  );
}
function Section({ title, children }: { title: string; children: ReactNode }) {
  return <div className="mt-5"><div className="section-label mb-2">{title}</div><div className="surface p-1">{children}</div></div>;
}
function LinkRow({ left, title, sub, right, onClick }: { left: ReactNode; title: string; sub?: string; right?: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-left hover:bg-bg-hover transition-colors">
      {left}
      <span className="min-w-0 flex-1"><span className="block text-[13.5px] text-fg-strong truncate">{title}</span>{sub && <span className="block text-[12px] text-fg-muted truncate">{sub}</span>}</span>
      {right && <span className="text-[13px] shrink-0">{right}</span>}
    </button>
  );
}

function Composer({ guildId, record, onAdded }: { guildId: string; record: RecordRef; onAdded: () => void }) {
  const [type, setType] = useState<"note" | "call" | "email" | "meeting" | "task">("note");
  const [text, setText] = useState("");
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);
  const add = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      await api(`/guilds/${guildId}/activities`, { body: { type, body: text.trim(), [`${record.kind}_id`]: record.id, ...(type === "task" && due ? { due_at: `${due}T09:00:00+01:00` } : {}) } });
      setText(""); setDue(""); playUi("success"); onAdded();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <div className="surface p-3">
      <Segmented size="sm" value={type} onChange={setType} options={(["note", "call", "email", "meeting", "task"] as const).map((k) => ({ value: k, label: ACT[k].label }))} />
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={type === "call" ? "Worüber habt ihr gesprochen?" : type === "task" ? "Was ist zu tun?" : tr("crmDetail.notiz_schreiben")} rows={2}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) add(); }}
        className="w-full mt-2 bg-transparent outline-none resize-none text-[13.5px] text-fg-strong placeholder:text-fg-subtle" />
      <div className="flex items-center justify-end gap-2">
        {type === "task" && <label className="flex items-center gap-1.5 text-[12px] text-fg-muted">{tr("crmDetail.faellig")}<input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="field h-7 w-[132px] text-[12.5px]" aria-label={tr("crmDetail.faellig_am")} /></label>}
        <span className="text-[11.5px] text-fg-muted mr-auto max-md:hidden">{tr("crmDetail.strg_enter")}</span>
        <Button size="sm" loading={busy} disabled={!text.trim()} onClick={add}>{type === "task" ? tr("crmDetail.aufgabe_hinzufuegen") : tr("crmDetail.notiz_hinzufuegen")}</Button>
      </div>
    </div>
  );
}

function Timeline({ items, loading, guildId, record, onChange }: { items: any[]; loading: boolean; guildId: string; record: RecordRef; onChange: () => void }) {
  if (loading && !items.length) return <div className="py-6 flex justify-center"><Spinner /></div>;
  if (!items.length) return <div className="text-[13px] text-fg-muted text-center py-6">{tr("crmDetail.noch_keine_aktivitaeten_halte_gespraeche")}</div>;
  const toggle = async (a: any) => { await api(`/guilds/${guildId}/activities/${a.id}`, { method: "PATCH", body: { done: !a.done } }); if (!a.done) playUi("complete"); onChange(); };
  const remove = async (a: any) => { await api(`/guilds/${guildId}/activities/${a.id}`, { method: "DELETE" }); onChange(); };
  return (
    <div className="relative mt-4 pl-1">
      <div className="absolute left-[17px] top-2 bottom-2 w-px bg-[var(--separator)]" />
      <AnimatePresence initial={false}>
        {items.map((a) => {
          const t = ACT[a.type as keyof typeof ACT] ?? ACT.note;
          const Icon = t.icon;
          const ctx = record.kind !== "deal" && a.deal_title ? a.deal_title : record.kind === "company" && a.contact_name ? a.contact_name : null;
          return (
            <motion.div key={a.id} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={springSnappy} className="relative flex gap-3 pb-4 group">
              <span className="relative z-10 w-[34px] h-[34px] rounded-full flex items-center justify-center shrink-0" style={{ background: `color-mix(in oklab, ${t.color} 18%, var(--bg-1))`, color: t.color, boxShadow: "0 0 0 3px var(--bg-1)" }}><Icon size={15} /></span>
              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex items-center gap-1.5 text-[12px] text-fg-muted">
                  <span className="font-medium text-fg">{a.type === "system" ? tr("chatCodePanel.aenderung") : t.label}</span>
                  {ctx && <span className="truncate">· {ctx}</span>}
                  <span>· {a.author_name ?? tr("callcalls.unbekannt")} · {relTime(a.at)}</span>
                  {a.type !== "system" && <button onClick={() => remove(a)} className="ml-auto opacity-0 group-hover:opacity-100 text-fg-subtle hover:text-danger transition-opacity" aria-label={tr("crmDetail.aktivitaet_loeschen")}><Trash2 size={13} /></button>}
                </div>
                <div className={`text-[13.5px] mt-0.5 whitespace-pre-wrap ${a.type === "system" ? "text-fg-muted" : "text-fg-strong"} ${a.done ? "line-through opacity-60" : ""}`}>
                  {a.type === "task" && <input type="checkbox" checked={a.done} onChange={() => toggle(a)} className="mr-2 align-middle accent-[var(--brand)]" aria-label={tr("insights.erledigt")} />}
                  {a.body}
                  {a.type === "task" && a.due_at && !a.done && <span className={`ml-2 inline-flex items-center gap-1 text-[12px] align-middle ${new Date(a.due_at).getTime() < Date.now() ? "text-danger font-medium" : "text-fg-muted"}`}><CalendarClock size={12} />fällig {fmtDate(a.due_at)}</span>}
                </div>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
