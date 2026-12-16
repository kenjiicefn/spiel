// Kundenportal verwalten: Zugänge je Kunde, Magic-Link erzeugen (einmalig, ablaufend), Dateien freigeben, Nachrichten, Belege.
import { t, fmtDateTime, fmtDate } from "../../i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { Building2, Copy, FileText, Folder, FolderOpen, KeyRound, Link2, MessageSquare, Paperclip, Plus, Search, Send, ShieldOff, Trash2, User, UserCheck, X, ChevronRight, ExternalLink } from "lucide-react";
import { api, fmtBytes } from "../../api";
import { useStore } from "../../store";
import { Badge, Button, confirmDialog, IconButton, Input, Modal, Segmented, Select, Sheet, Skeleton, Switch, toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { HubEmpty, rise } from "../tasks/hubkit";
import { useHubUpdates } from "../tasks/shared";
import { copyText, publicUrl, rel, type Customer } from "./shared";

const COLOR = "#ac8e68";
const money = (c: number) => new Intl.NumberFormat(undefined, { style: "currency", currency: "EUR" }).format((c ?? 0) / 100);

export default function PortalTab({ guild }: { guild: any }) {
  const gid = guild.id;
  const [rows, setRows] = useState<Customer[] | null>(null);
  const [err, setErr] = useState("");
  const [add, setAdd] = useState(false);
  const [link, setLink] = useState<Customer | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const load = useCallback(() => api<Customer[]>(`/guilds/${gid}/portal/customers`).then((r) => { setRows(r); setErr(""); }).catch((e) => setErr(e.message)), [gid]);
  useEffect(() => { setRows(null); load(); }, [load]);
  useHubUpdates(gid, ["forms"], load);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-[13px] text-fg-muted max-w-[560px]">{t("forms.portal_intro")}</p>
        <Button icon={<Plus size={15} />} onClick={() => setAdd(true)} data-testid="new-portal">{t("forms.zugang_anlegen")}</Button>
      </div>
      {err && !rows && <div className="text-danger text-[13px]" role="alert">{err}</div>}
      {!rows && !err && <div className="space-y-2.5" aria-busy="true" aria-label={t("app.laedt")}>{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[76px] !rounded-2xl" style={{ animationDelay: `${i * 80}ms` }} />)}</div>}
      {rows && rows.length === 0 && (
        <HubEmpty icon={<KeyRound size={30} />} color={COLOR} title={t("forms.noch_kein_portal")} text={t("forms.noch_kein_portal_text")}
          actions={<Button icon={<Plus size={15} />} onClick={() => setAdd(true)}>{t("forms.zugang_anlegen")}</Button>} />
      )}
      {rows && rows.length > 0 && (
        <ul className="space-y-2.5">
          {rows.map((c, i) => (
            <li key={c.id} {...rise(i)} data-customer={c.label} className={`surface p-4 min-w-0 ${rise(i).className}`}>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: `color-mix(in oklab, ${COLOR} 16%, transparent)`, color: COLOR }}>{c.scope === "company" ? <Building2 size={18} /> : <User size={18} />}</div>
                <button className="min-w-0 flex-1 text-left press min-h-11" onClick={() => setDetail(c.id)}>
                  <div className="flex items-center gap-2 flex-wrap"><span className="font-semibold text-fg-strong truncate">{c.label}</span>
                    {!c.enabled && <Badge tone="danger">{t("forms.gesperrt")}</Badge>}
                    {(c.unread ?? 0) > 0 && <Badge tone="brand"><MessageSquare size={11} />{t("forms.n_neue_nachrichten", { count: c.unread })}</Badge>}</div>
                  <div className="text-[12.5px] text-fg-muted mt-0.5 truncate">
                    {c.scope === "company" ? t("forms.alle_belege_der_firma") : c.contact_email || t("forms.nur_dieser_kontakt")}
                    {" · "}{c.last_seen_at ? t("forms.zuletzt_online", { when: rel(c.last_seen_at) }) : t("forms.noch_nie_geoeffnet")}
                    {c.link_expires_at ? ` · ${t("forms.link_gueltig_bis", { date: fmtDate(c.link_expires_at) })}` : ""}
                  </div>
                </button>
                <div className="flex items-center gap-2">
                  <Button kind="secondary" size="sm" icon={<Link2 size={14} />} disabled={!c.enabled} onClick={() => setLink(c)} data-testid="make-link">{t("forms.link_erzeugen")}</Button>
                  <IconButton label={t("forms.details")} size="sm" onClick={() => setDetail(c.id)}><ChevronRight size={16} /></IconButton>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {add && <AddAccess gid={gid} onClose={() => setAdd(false)} onDone={(c) => { setAdd(false); load(); setLink(c); }} />}
      {link && <LinkModal gid={gid} customer={link} onClose={() => { setLink(null); load(); }} />}
      {detail && <Detail gid={gid} id={detail} onClose={() => { setDetail(null); load(); }} onLink={(c) => setLink(c)} />}
    </div>
  );
}

// ------------------------------------------------------------------ Zugang anlegen
function AddAccess({ gid, onClose, onDone }: { gid: string; onClose: () => void; onDone: (c: Customer) => void }) {
  const [q, setQ] = useState("");
  const [contacts, setContacts] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const seq = useRef(0);
  useEffect(() => {
    const n = ++seq.current;
    const h = setTimeout(async () => {
      const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
      const [a, b] = await Promise.all([api<any[]>(`/guilds/${gid}/contacts${qs}`).catch(() => []), api<any[]>(`/guilds/${gid}/companies${qs}`).catch(() => [])]);
      if (n === seq.current) { setContacts(a.slice(0, 8)); setCompanies(b.slice(0, 6)); }
    }, 180);
    return () => clearTimeout(h);
  }, [q, gid]);
  const pick = async (body: Record<string, string>, key: string) => {
    setBusy(key); setErr("");
    try { onDone(await api<Customer>(`/guilds/${gid}/portal/customers`, { body })); } catch (e: any) { setErr(e.message); setBusy(""); }
  };
  const nm = (c: any) => [c.first_name, c.last_name].filter(Boolean).join(" ") || c.email;
  return (
    <Modal title={t("forms.zugang_anlegen")} subtitle={t("forms.kunde_waehlen")} icon={<KeyRound size={18} />} onClose={onClose}>
      <Input icon={<Search size={14} />} placeholder={t("forms.kunde_suchen")} value={q} onChange={(e) => setQ(e.target.value)} autoFocus aria-label={t("forms.kunde_suchen")} />
      {err && <div role="alert" className="text-[12.5px] text-danger mb-2">{err}</div>}
      <div className="max-h-[52vh] overflow-y-auto space-y-3 -mx-1 px-1">
        {companies.length > 0 && <div><div className="section-label mb-1">{t("forms.firmen")}</div>
          {companies.map((c) => <button key={c.id} disabled={!!busy} onClick={() => pick({ company_id: c.id, scope: "company" }, c.id)} className="w-full flex items-center gap-3 px-2.5 min-h-11 rounded-xl hover:bg-bg-hover text-left press" data-pick-company><Building2 size={16} className="text-fg-muted" /><span className="flex-1 min-w-0"><span className="block truncate text-fg-strong text-[14px]">{c.name}</span><span className="text-[12px] text-fg-subtle">{t("forms.alle_belege_der_firma")}</span></span></button>)}</div>}
        {contacts.length > 0 && <div><div className="section-label mb-1">{t("forms.kontakte")}</div>
          {contacts.map((c) => <button key={c.id} disabled={!!busy} onClick={() => pick({ contact_id: c.id, scope: "contact" }, c.id)} className="w-full flex items-center gap-3 px-2.5 min-h-11 rounded-xl hover:bg-bg-hover text-left press" data-pick-contact><User size={16} className="text-fg-muted" /><span className="flex-1 min-w-0"><span className="block truncate text-fg-strong text-[14px]">{nm(c)}</span><span className="text-[12px] text-fg-subtle truncate block">{c.email || c.company_name || ""}</span></span></button>)}</div>}
        {!companies.length && !contacts.length && <div className="text-center text-[13px] text-fg-muted py-8">{t("forms.keine_treffer")}</div>}
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ Link erzeugen
function LinkModal({ gid, customer, onClose }: { gid: string; customer: Customer; onClose: () => void }) {
  const [days, setDays] = useState("7");
  const [res, setRes] = useState<{ path: string; expires_at: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const make = async () => {
    setBusy(true); setErr("");
    try { const r = await api<{ path: string; expires_at: string }>(`/guilds/${gid}/portal/customers/${customer.id}/link`, { body: { days: Number(days) } }); setRes(r); playUi("success"); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const url = res ? publicUrl(res.path) : "";
  return (
    <Modal title={t("forms.portal_link_fuer", { name: customer.label })} icon={<Link2 size={18} />} onClose={onClose}
      footer={res ? <Button onClick={onClose}>{t("forms.fertig")}</Button> : <><Button kind="secondary" onClick={onClose}>{t("forms.abbrechen")}</Button><Button loading={busy} onClick={make} data-testid="create-link">{t("forms.link_erzeugen")}</Button></>}>
      {!res ? (
        <div>
          <p className="text-[13px] text-fg-muted mb-3">{t("forms.link_erklaerung")}</p>
          <Select label={t("forms.gueltig_fuer")} value={days} onChange={(e: any) => setDays(e.target.value)}>
            {[["1", t("forms.tag_1")], ["3", t("forms.tage_n", { count: 3 })], ["7", t("forms.tage_n", { count: 7 })], ["14", t("forms.tage_n", { count: 14 })], ["30", t("forms.tage_n", { count: 30 })]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
          {err && <div role="alert" className="text-[12.5px] text-danger">{err}</div>}
        </div>
      ) : (
        <div>
          <div className="flex items-center gap-2 rounded-xl bg-bg-3/60 border border-[var(--separator)] pl-3 pr-1 py-1.5 min-w-0">
            <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label={t("forms.portal_link")} className="flex-1 min-w-0 bg-transparent text-[12.5px] text-fg outline-none select-all" data-portal-link />
            <Button size="sm" icon={<Copy size={14} />} onClick={() => copyText(url, t("forms.link_kopiert"))} data-copy-portal>{t("forms.kopieren")}</Button>
          </div>
          <p className="text-[12.5px] text-warn mt-3">{t("forms.link_nur_jetzt")}</p>
          <p className="text-[12.5px] text-fg-muted mt-1">{t("forms.link_laeuft_ab", { date: fmtDateTime(res.expires_at) })}</p>
        </div>
      )}
    </Modal>
  );
}

// ------------------------------------------------------------------ Details
type DetailData = Customer & { files: { id: string; name: string; size: number; shared_at: string }[]; messages: { id: string; direction: "in" | "out"; body: string; created_at: string; author_name?: string }[]; links: any[]; documents: { id: string; kind: string; number: string; status: string; gross_cents: number; issue_date: string }[] };
const KIND: Record<string, () => string> = { quote: () => t("forms.beleg_quote"), order_confirmation: () => t("forms.beleg_order"), invoice: () => t("forms.beleg_invoice"), credit_note: () => t("forms.beleg_credit") };
const STATUS: Record<string, { l: () => string; tone: "neutral" | "ok" | "warn" | "danger" | "info" }> = {
  sent: { l: () => t("forms.st_sent"), tone: "info" }, accepted: { l: () => t("forms.st_accepted"), tone: "ok" }, declined: { l: () => t("forms.st_declined"), tone: "danger" },
  paid: { l: () => t("forms.st_paid"), tone: "ok" }, overdue: { l: () => t("forms.st_overdue"), tone: "danger" }, canceled: { l: () => t("forms.st_canceled"), tone: "neutral" },
};

function Detail({ gid, id, onClose, onLink }: { gid: string; id: string; onClose: () => void; onLink: (c: Customer) => void }) {
  const [d, setD] = useState<DetailData | null>(null);
  const [tab, setTab] = useState<"overview" | "files" | "messages" | "access">("overview");
  const [pick, setPick] = useState(false);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const select = useStore((s) => s.select);
  const load = useCallback(() => api<DetailData>(`/guilds/${gid}/portal/customers/${id}`).then(setD).catch((e) => toast(e.message, { kind: "error" })), [gid, id]);
  useEffect(() => { load(); }, [load]);
  useHubUpdates(gid, ["forms"], load);
  const act = async (fn: () => Promise<any>, ok?: string) => { try { await fn(); if (ok) toast(ok, { kind: "success" }); await load(); } catch (e: any) { toast(e.message, { kind: "error" }); } };
  const send = async () => { if (!reply.trim()) return; setBusy(true); await act(() => api(`/guilds/${gid}/portal/customers/${id}/messages`, { body: { body: reply } })); setReply(""); setBusy(false); playUi("send"); };
  const base = `/guilds/${gid}/portal/customers/${id}`;
  return (
    <Sheet width={600} onClose={onClose} title={d?.label ?? t("forms.kundenportal")}>
      {!d ? <Skeleton className="h-40 !rounded-2xl" /> : (
        <div className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <Segmented size="sm" value={tab} onChange={setTab} options={[{ value: "overview", label: t("forms.belege") }, { value: "files", label: `${t("forms.dateien")} ${d.files.length || ""}`.trim() }, { value: "messages", label: `${t("forms.nachrichten")} ${d.messages.length || ""}`.trim() }, { value: "access", label: t("forms.zugang") }]} />
            <div className="flex-1" />
            <Button size="sm" icon={<Link2 size={14} />} disabled={!d.enabled} onClick={() => onLink(d)}>{t("forms.link_erzeugen")}</Button>
          </div>

          {tab === "overview" && (d.documents.length === 0
            ? <HubEmpty compact icon={<FileText size={22} />} color={COLOR} title={t("forms.keine_belege")} text={t("forms.keine_belege_text")} actions={<Button size="sm" kind="secondary" onClick={() => { onClose(); select(gid, "hub:invoices"); }}>{t("forms.zu_angebote_rechnungen")}</Button>} />
            : <ul className="space-y-2">{d.documents.map((x) => <li key={x.id} className="surface p-3 flex items-center gap-3 min-w-0"><FileText size={16} className="text-fg-muted shrink-0" /><div className="min-w-0 flex-1"><div className="text-[14px] text-fg-strong truncate">{KIND[x.kind]?.() ?? x.kind} {x.number}</div><div className="text-[12px] text-fg-muted">{x.issue_date ? fmtDate(x.issue_date) : ""}</div></div><span className="tabular-nums text-[13px] text-fg-strong">{money(x.gross_cents)}</span><Badge tone={STATUS[x.status]?.tone ?? "neutral"}>{STATUS[x.status]?.l() ?? x.status}</Badge></li>)}</ul>)}

          {tab === "files" && <div>
            <div className="flex items-center justify-between mb-2"><p className="text-[12.5px] text-fg-muted">{t("forms.dateien_text")}</p><Button size="sm" icon={<Plus size={14} />} onClick={() => setPick(true)} data-testid="share-file">{t("forms.datei_freigeben")}</Button></div>
            {d.files.length === 0 ? <HubEmpty compact icon={<Paperclip size={22} />} color={COLOR} title={t("forms.keine_dateien")} text={t("forms.keine_dateien_text")} /> :
              <ul className="space-y-2">{d.files.map((f) => <li key={f.id} className="surface p-3 flex items-center gap-3 min-w-0"><Paperclip size={15} className="text-fg-muted shrink-0" /><div className="min-w-0 flex-1"><div className="text-[14px] text-fg-strong truncate">{f.name}</div><div className="text-[12px] text-fg-muted">{fmtBytes(f.size)} · {rel(f.shared_at)}</div></div>
                <IconButton label={t("forms.freigabe_beenden")} tone="danger" size="sm" onClick={() => act(() => api(`${base}/files/${f.id}`, { method: "DELETE" }))}><X size={14} /></IconButton></li>)}</ul>}
          </div>}

          {tab === "messages" && <div>
            {d.messages.length === 0 ? <HubEmpty compact icon={<MessageSquare size={22} />} color={COLOR} title={t("forms.keine_nachrichten")} text={t("forms.keine_nachrichten_text")} /> :
              <div className="space-y-2 mb-3 max-h-[48vh] overflow-y-auto" aria-live="polite">{d.messages.map((m) => (
                <div key={m.id} className={`flex ${m.direction === "out" ? "justify-end" : ""}`}><div className={`max-w-[84%] rounded-2xl px-3.5 py-2 text-[13.5px] whitespace-pre-wrap break-words ${m.direction === "out" ? "bg-brand text-white" : "bg-bg-3 text-fg"}`}>{m.body}<div className="text-[11px] opacity-70 mt-1">{m.direction === "out" ? (m.author_name ?? t("forms.team")) : d.label} · {fmtDateTime(m.created_at)}</div></div></div>))}</div>}
            <div className="flex gap-2 items-end"><textarea className="field flex-1 min-h-[44px] resize-y" rows={2} value={reply} onChange={(e) => setReply(e.target.value)} placeholder={t("forms.antwort_schreiben")} aria-label={t("forms.antwort_schreiben")} maxLength={4000} onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") send(); }} /><Button icon={<Send size={14} />} loading={busy} onClick={send} disabled={!reply.trim()}>{t("forms.senden")}</Button></div>
          </div>}

          {tab === "access" && <div className="space-y-4">
            <div className="surface p-3.5 flex items-center gap-3"><div className="flex-1 min-w-0"><div className="text-[14px] text-fg-strong font-medium">{t("forms.zugang_aktiv")}</div><div className="text-[12.5px] text-fg-muted">{t("forms.zugang_aktiv_text")}</div></div><Switch checked={d.enabled} onChange={(v) => act(() => api(base, { method: "PATCH", body: { enabled: v } }))} label={t("forms.zugang_aktiv")} /></div>
            <div className="surface p-3.5"><div className="text-[14px] text-fg-strong font-medium mb-1">{t("forms.links_und_sitzungen")}</div>
              <ul className="text-[12.5px] text-fg-muted space-y-1 mb-3">{d.links.length === 0 && <li>{t("forms.noch_kein_link")}</li>}{d.links.map((l) => <li key={l.id} className="flex items-center gap-2"><KeyRound size={12} />{fmtDateTime(l.created_at)} · {l.revoked_at ? <Badge tone="neutral">{t("forms.widerrufen")}</Badge> : l.used_at ? <Badge tone="ok"><UserCheck size={11} />{t("forms.eingeloest")}</Badge> : new Date(l.expires_at) < new Date() ? <Badge tone="warn">{t("forms.abgelaufen")}</Badge> : <Badge tone="info">{t("forms.offen_bis", { date: fmtDate(l.expires_at) })}</Badge>}</li>)}</ul>
              <Button kind="secondary" size="sm" icon={<ShieldOff size={14} />} onClick={async () => { if (await confirmDialog({ title: t("forms.alle_widerrufen"), text: t("forms.alle_widerrufen_text"), confirm: t("forms.widerrufen_btn"), danger: true })) act(() => api(`${base}/revoke`, { body: {} }), t("forms.widerrufen_ok")); }}>{t("forms.alle_widerrufen")}</Button></div>
            <Button kind="danger" size="sm" icon={<Trash2 size={14} />} onClick={async () => { if (await confirmDialog({ title: t("forms.zugang_loeschen"), text: t("forms.zugang_loeschen_text"), confirm: t("forms.loeschen"), danger: true })) { try { await api(base, { method: "DELETE" }); onClose(); } catch (e: any) { toast(e.message, { kind: "error" }); } } }}>{t("forms.zugang_loeschen")}</Button>
          </div>}
        </div>
      )}
      {pick && <FilePicker gid={gid} onClose={() => setPick(false)} onPick={(ids) => { setPick(false); act(() => api(`${base}/files`, { body: { file_ids: ids } }), t("forms.freigegeben")); }} />}
    </Sheet>
  );
}

// ------------------------------------------------------------------ Datei-Auswahl (Laufwerk)
function FilePicker({ gid, onClose, onPick }: { gid: string; onClose: () => void; onPick: (ids: string[]) => void }) {
  const [folder, setFolder] = useState("/");
  const [q, setQ] = useState("");
  const [data, setData] = useState<{ folders: string[]; files: any[] } | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  useEffect(() => {
    const h = setTimeout(() => api<any>(`/guilds/${gid}/files?folder=${encodeURIComponent(folder)}${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ""}`).then(setData).catch(() => setData({ folders: [], files: [] })), q ? 200 : 0);
    return () => clearTimeout(h);
  }, [gid, folder, q]);
  const toggleSel = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const up = folder === "/" ? null : folder.replace(/\/[^/]+$/, "") || "/";
  return (
    <Modal title={t("forms.datei_freigeben")} subtitle={t("forms.aus_laufwerk")} icon={<FolderOpen size={18} />} onClose={onClose} footer={<><Button kind="secondary" onClick={onClose}>{t("forms.abbrechen")}</Button><Button disabled={!sel.size} onClick={() => onPick([...sel])} data-testid="share-confirm">{t("forms.n_freigeben", { count: sel.size })}</Button></>}>
      <Input icon={<Search size={14} />} placeholder={t("forms.datei_suchen")} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("forms.datei_suchen")} />
      <div className="text-[12px] text-fg-subtle mb-1.5 flex items-center gap-1.5 min-h-6">{!q && up && <button className="text-brand hover:underline" onClick={() => setFolder(up)}>← {t("forms.zurueck")}</button>}<span className="truncate">{q ? t("forms.suchergebnisse") : folder}</span></div>
      <div className="max-h-[46vh] overflow-y-auto space-y-0.5 -mx-1 px-1">
        {!data && <Skeleton className="h-24 !rounded-xl" />}
        {data && !q && data.folders.map((f) => <button key={f} onClick={() => setFolder(folder === "/" ? `/${f}` : `${folder}/${f}`)} className="w-full flex items-center gap-3 px-2.5 min-h-11 rounded-xl hover:bg-bg-hover text-left press"><Folder size={16} className="text-fg-muted" /><span className="truncate text-[14px] text-fg-strong">{f}</span></button>)}
        {data && data.files.map((f) => <label key={f.id} className="flex items-center gap-3 px-2.5 min-h-11 rounded-xl hover:bg-bg-hover cursor-pointer"><input type="checkbox" className="w-4 h-4 accent-[var(--brand)]" checked={sel.has(f.id)} onChange={() => toggleSel(f.id)} /><Paperclip size={15} className="text-fg-muted shrink-0" /><span className="flex-1 min-w-0"><span className="block truncate text-[14px] text-fg-strong">{f.name}</span>{q && <span className="block truncate text-[11.5px] text-fg-subtle">{f.folder}</span>}</span><span className="text-[12px] text-fg-subtle">{fmtBytes(Number(f.size))}</span></label>)}
        {data && !data.files.length && (q || !data.folders.length) && <div className="text-center text-[13px] text-fg-muted py-8">{t("forms.keine_dateien_gefunden")}</div>}
      </div>
    </Modal>
  );
}
void ExternalLink;
