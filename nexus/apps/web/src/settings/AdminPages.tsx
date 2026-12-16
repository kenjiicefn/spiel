// Server-Einstellungen: Einladungen, Audit-Log, Moderation (Auto-Mod), Claude-Gedächtnis & Anweisungen,
// geplante Claude-Aufgaben samt Nutzung, Betriebs-Hinweise.
import { t as tr, getLocale } from "../i18n";
import { useEffect, useMemo, useState } from "react";
import {
  Plus, Copy, Trash2, Link2, Download, Search, ShieldAlert, Brain, BookOpenText, CalendarClock, Play, Pause, Hash, Clock, Database, Server as ServerIcon,
  Ban, MessageSquareWarning, Sparkles, Activity, CircleAlert,
} from "lucide-react";
import { useStore, type Channel } from "../store";
import { api, fmtTime, BASE } from "../api";
import { Button, IconButton, Input, Textarea, Switch, Badge, Segmented, Chip, EmptyState, Select, Skeleton, toast, confirmDialog } from "../components/ui";
import { Group, Row, Pad, PageHeader, type SettingsItem } from "./kit";

const errMsg = (e: any) => toast(e?.message ?? tr("designsounds.fehler"), { kind: "error" });
const textChannels = (guild: any): Channel[] => (guild.channels ?? []).filter((c: Channel) => !["category", "voice", "stage", "database", "docs", "files"].includes(c.type));
const Loading = () => <div className="p-4 space-y-2"><Skeleton className="h-5 w-1/2" /><Skeleton className="h-5 w-1/3" /></div>;

// =============================================================== Einladungen
const EXPIRY = [["1", "1 Stunde"], ["24", "1 Tag"], ["168", tr("charts.7_tage")], ["720", tr("charts.30_tage")], ["", "Nie"]] as const;
const USES = [["1", "1×"], ["5", "5×"], ["25", "25×"], ["100", "100×"], ["", "Unbegrenzt"]] as const;
const STATE_LABEL: Record<string, { text: string; tone: "ok" | "warn" | "danger" }> = { active: { text: tr("userSettings.aktiv"), tone: "ok" }, expired: { text: tr("settingsAdminPages.abgelaufen"), tone: "danger" }, exhausted: { text: tr("settingsAdminPages.aufgebraucht"), tone: "warn" } };

export function InvitesPage({ guild, item }: { guild: any; item: SettingsItem }) {
  const [list, setList] = useState<any[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [f, setF] = useState({ hours: "168", uses: "", note: "" });
  const [busy, setBusy] = useState(false);
  const load = () => api(`/guilds/${guild.id}/invites`).then(setList).catch(errMsg);
  useEffect(() => { load(); }, [guild.id]);
  const link = (code: string) => `${location.origin}/invite/${code}`;
  const create = async () => {
    setBusy(true);
    try {
      const r = await api(`/guilds/${guild.id}/invites`, { body: { expiresHours: f.hours ? Number(f.hours) : null, maxUses: f.uses ? Number(f.uses) : null, note: f.note.trim() || undefined } });
      navigator.clipboard?.writeText(link(r.code)).catch(() => {});
      toast(tr("settingsAdminPages.einladungslink_kopiert"), { kind: "success" });
      setCreating(false); setF({ hours: "168", uses: "", note: "" }); load();
    } catch (e) { errMsg(e); } finally { setBusy(false); }
  };
  const revoke = async (i: any) => {
    if (!(await confirmDialog({ title: "Einladung widerrufen?", text: tr("settingsAdminPages.wer_den_link_noch_nicht"), confirm: tr("userSettings.widerrufen"), danger: true }))) return;
    api(`/guilds/${guild.id}/invites/${i.code}`, { method: "DELETE" }).then(load).catch(errMsg);
  };
  const active = list?.filter((i) => i.state === "active").length ?? 0;
  return (
    <div>
      <PageHeader item={item} title={tr("guildSettings.einladungen")} description={tr("settingsAdminPages.links_mit_ablauf_nutzungslimit_und")}
        actions={<Button icon={<Plus size={15} />} onClick={() => setCreating((v) => !v)}>{tr("settingsAdminPages.neuer_link")}</Button>} />
      {creating && (
        <Group title={tr("settingsAdminPages.neue_einladung")} flush>
          <Pad>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
              <div className="mb-3"><div className="text-[12.5px] font-medium text-fg-muted mb-1.5">{tr("settingsAdminPages.gueltig_fuer")}</div>
                <div className="flex gap-1.5 flex-wrap">{EXPIRY.map(([v, l]) => <Chip key={l} active={f.hours === v} onClick={() => setF({ ...f, hours: v })}>{l}</Chip>)}</div></div>
              <div className="mb-3"><div className="text-[12.5px] font-medium text-fg-muted mb-1.5">{tr("settingsAdminPages.hoechstens_nutzbar")}</div>
                <div className="flex gap-1.5 flex-wrap">{USES.map(([v, l]) => <Chip key={l} active={f.uses === v} onClick={() => setF({ ...f, uses: v })}>{l}</Chip>)}</div></div>
            </div>
            <Input label={tr("crmDetail.notiz")} hint={tr("settingsAdminPages.optional_nur_fuer_admins")} value={f.note} maxLength={80} onChange={(e: any) => setF({ ...f, note: e.target.value })} placeholder={tr("settingsAdminPages.z_b_fuer_kunde_meier")} />
            <div className="flex justify-end gap-2"><Button kind="ghost" onClick={() => setCreating(false)}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={create} loading={busy}>{tr("settingsAdminPages.link_erstellen_kopieren")}</Button></div>
          </Pad>
        </Group>
      )}
      <Group title={list ? `Einladungen (${active} aktiv)` : tr("guildSettings.einladungen")}>
        {list === null && <Loading />}
        {list?.length === 0 && <EmptyState icon={<Link2 size={24} />} title={tr("settingsAdminPages.noch_keine_einladungen")} text={tr("settingsAdminPages.erstelle_einen_link_und_schick")} action={<Button icon={<Plus size={15} />} onClick={() => setCreating(true)}>{tr("settingsAdminPages.neuer_link")}</Button>} />}
        {list?.map((i) => {
          const st = STATE_LABEL[i.state] ?? STATE_LABEL.active;
          const pct = i.max_uses ? Math.min(100, Math.round((i.uses / i.max_uses) * 100)) : 0;
          return (
            <Row key={i.code} label={<span className="inline-flex items-center gap-2 flex-wrap"><code className="font-mono">{i.code}</code><Badge tone={st.tone}>{st.text}</Badge>{i.note && <span className="text-fg-muted font-normal">· {i.note}</span>}</span>}
              description={<>
                <span className="tabular-nums">{i.uses}{i.max_uses ? ` / ${i.max_uses}` : ""} Nutzung{i.uses === 1 && !i.max_uses ? "" : "en"}</span> · {i.expires_at ? (i.state === "expired" ? `abgelaufen ${fmtTime(i.expires_at)}` : tr("userSettings.gueltig_bis_v", { v: fmtTime(i.expires_at) })) : "läuft nie ab"} · von {i.creator_name ?? "?"}
                {i.max_uses ? <span className="block mt-1.5 h-1 w-40 rounded-full bg-bg-3 overflow-hidden"><span className="block h-full bg-brand rounded-full" style={{ width: `${pct}%` }} /></span> : null}
              </>}
              icon={<span className="w-8 h-8 rounded-lg bg-bg-3 flex items-center justify-center text-fg-muted shrink-0"><Link2 size={14} /></span>}>
              <IconButton label={`Link ${i.code} kopieren`} onClick={() => { navigator.clipboard.writeText(link(i.code)); toast(tr("channelSettings.kopiert")); }}><Copy size={15} /></IconButton>
              <IconButton label={`Einladung ${i.code} widerrufen`} tone="danger" onClick={() => revoke(i)}><Trash2 size={15} /></IconButton>
            </Row>
          );
        })}
      </Group>
    </div>
  );
}

// =============================================================== Audit-Log
const ACTION_LABEL: Record<string, string> = {
  "guild.update": tr("settingsAdminPages.server_geaendert"), "role.create": tr("settingsAdminPages.rolle_erstellt"), "role.update": tr("settingsAdminPages.rolle_geaendert"), "role.delete": tr("settingsAdminPages.rolle_geloescht"), "role.reorder": tr("settingsAdminPages.rollen_sortiert"),
  "member.roles": tr("settingsAdminPages.rollen_geaendert"), "member.role_add": tr("settingsAdminPages.rolle_vergeben"), "member.role_remove": tr("settingsAdminPages.rolle_entzogen"), "member.timeout": "Timeout", "member.kick": tr("settingsAdminPages.mitglied_entfernt"),
  "member.ban": tr("settingsAdminPages.mitglied_gebannt"), "member.leave": tr("sidebar.server_verlassen"), "channel.create": tr("settingsAdminPages.kanal_erstellt"), "channel.update": tr("settingsAdminPages.kanal_geaendert"), "channel.delete": tr("settingsAdminPages.kanal_geloescht"),
  "invite.create": tr("settingsAdminPages.einladung_erstellt"), "invite.delete": tr("settingsAdminPages.einladung_widerrufen"), "automod.block": tr("settingsAdminPages.auto_mod_blockiert"), "automod.timeout": tr("settingsAdminPages.auto_mod_timeout"),
  "automod.rule.create": tr("settingsAdminPages.auto_mod_regel_erstellt"), "automod.rule.update": tr("settingsAdminPages.auto_mod_regel_geaendert"), "automod.rule.delete": tr("settingsAdminPages.auto_mod_regel_geloescht"),
  "claude.memory.add": tr("settingsAdminPages.claude_gedaechtnis_ergaenzt"), "claude.instruction.add": tr("settingsAdminPages.claude_anweisung_ergaenzt"), "claude.note.update": tr("settingsAdminPages.claude_notiz_geaendert"), "claude.note.delete": tr("settingsAdminPages.claude_notiz_geloescht"),
  "claude.schedule.create": tr("settingsAdminPages.claude_aufgabe_geplant"), "claude.schedule.update": tr("settingsAdminPages.claude_aufgabe_geaendert"), "claude.schedule.delete": tr("settingsAdminPages.claude_aufgabe_geloescht"), "auditlog.export": tr("settingsAdminPages.audit_log_exportiert"),
};
const actionLabel = (a: string) => ACTION_LABEL[a] ?? a;
const PAGE = 50;

export function AuditPage({ guild, item }: { guild: any; item: SettingsItem }) {
  const members = useStore((s) => s.members[guild.id]) ?? [];
  const [rows, setRows] = useState<any[] | null>(null);
  const [actions, setActions] = useState<string[]>([]);
  const [more, setMore] = useState(false);
  const [q, setQ] = useState(""); const [action, setAction] = useState(""); const [actor, setActor] = useState(""); const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const qs = (extra: Record<string, string | number> = {}) => {
    const p = new URLSearchParams();
    if (q.trim()) p.set("q", q.trim()); if (action) p.set("action", action); if (actor) p.set("actor", actor);
    if (from) p.set("from", new Date(from + "T00:00:00").toISOString()); if (to) p.set("to", new Date(new Date(to + "T00:00:00").getTime() + 86400000).toISOString());
    for (const [k, v] of Object.entries(extra)) p.set(k, String(v));
    return p.toString();
  };
  const load = async () => {
    setRows(null);
    try { const r = await api<any[]>(`/guilds/${guild.id}/audit-log?${qs({ limit: PAGE })}`); setRows(r); setMore(r.length === PAGE); } catch (e) { errMsg(e); setRows([]); }
  };
  useEffect(() => { api(`/guilds/${guild.id}/audit-log/actions`).then(setActions).catch(() => {}); }, [guild.id]);
  useEffect(() => { const t = setTimeout(load, q ? 300 : 0); return () => clearTimeout(t); }, [q, action, actor, from, to, guild.id]);
  const loadMore = async () => {
    if (!rows?.length) return;
    try { const r = await api<any[]>(`/guilds/${guild.id}/audit-log?${qs({ limit: PAGE, before: rows[rows.length - 1].id })}`); setRows([...rows, ...r]); setMore(r.length === PAGE); } catch (e) { errMsg(e); }
  };
  const exportCsv = () => { window.open(`${BASE}/api/guilds/${guild.id}/audit-log/export?${qs()}`, "_blank"); };
  const filtered = !!(q || action || actor || from || to);
  return (
    <div>
      <PageHeader item={item} title={tr("guildSettings.audit_log")} description={tr("settingsAdminPages.wer_hat_wann_was_geaendert")} actions={<Button kind="secondary" icon={<Download size={15} />} onClick={exportCsv}>{tr("settingsAdminPages.csv_exportieren")}</Button>} />
      <Group flush>
        <Pad className="!pb-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-3">
            <Input label={tr("chatChatPanel.suche_2")} icon={<Search size={14} />} value={q} onChange={(e: any) => setQ(e.target.value)} placeholder={tr("settingsAdminPages.name_aktion_ziel")} aria-label={tr("settingsAdminPages.audit_log_durchsuchen")} />
            <Select label={tr("settingsAdminPages.aktion")} value={action} onChange={(e: any) => setAction(e.target.value)} aria-label={tr("settingsAdminPages.nach_aktion_filtern")}>
              <option value="">{tr("settingsAdminPages.alle_aktionen")}</option>
              <option value="automod.*">{tr("settingsAdminPages.auto_mod_alle")}</option><option value="claude.*">{tr("settingsAdminPages.claude_alle")}</option><option value="role.*">{tr("settingsAdminPages.rollen_alle")}</option><option value="channel.*">{tr("settingsAdminPages.kanaele_alle")}</option>
              {actions.map((a) => <option key={a} value={a}>{actionLabel(a)}</option>)}
            </Select>
            <Select label="Person" value={actor} onChange={(e: any) => setActor(e.target.value)} aria-label={tr("settingsAdminPages.nach_person_filtern")}>
              <option value="">{tr("calendarTimeView.alle_personen")}</option><option value="system">{tr("settingsAdminPages.system_auto_mod")}</option>
              {members.filter((m: any) => !m.is_bot).map((m: any) => <option key={m.id} value={m.id}>{m.nick ?? m.display_name}</option>)}
            </Select>
            <div className="grid grid-cols-2 gap-2">
              <Input label={tr("calendarTimeExtras.von")} type="date" value={from} onChange={(e: any) => setFrom(e.target.value)} aria-label={tr("settingsAdminPages.von_datum")} />
              <Input label={tr("calendarTimeExtras.bis")} type="date" value={to} onChange={(e: any) => setTo(e.target.value)} aria-label={tr("settingsAdminPages.bis_datum")} />
            </div>
          </div>
        </Pad>
      </Group>
      <Group>
        {rows === null && <Loading />}
        {rows?.length === 0 && <EmptyState icon={<Search size={22} />} title={filtered ? tr("chatChatDialogs.nichts_gefunden") : tr("settingsAdminPages.noch_keine_eintraege")} text={filtered ? tr("settingsAdminPages.aendere_oder_entferne_die_filter") : tr("settingsAdminPages.aenderungen_am_server_erscheinen_hier")}
          action={filtered ? <Button kind="secondary" onClick={() => { setQ(""); setAction(""); setActor(""); setFrom(""); setTo(""); }}>{tr("settingsAdminPages.filter_zuruecksetzen")}</Button> : undefined} />}
        {rows?.map((a) => (
          <div key={a.id}>
            <button type="button" onClick={() => setOpen(open === a.id ? null : a.id)} className="w-full flex items-center gap-3 px-4 py-2.5 text-[13px] text-left hover:bg-bg-hover transition-colors" aria-expanded={open === a.id}>
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${a.action.startsWith("automod") ? "bg-warn" : a.action.endsWith("delete") ? "bg-danger" : "bg-brand"}`} />
              <span className="flex-1 min-w-0 truncate"><b className="text-fg-strong font-medium">{a.actor_name ?? "System"}</b> <span className="text-fg">{actionLabel(a.action)}</span> {a.target && <span className="text-fg-muted font-mono text-[12px]">{a.target.length > 22 ? a.target.slice(0, 22) + "…" : a.target}</span>}</span>
              <span className="text-[12px] text-fg-subtle tabular-nums shrink-0">{fmtTime(a.at)}</span>
            </button>
            {open === a.id && <pre className="mx-4 mb-3 p-3 rounded-lg bg-bg-0 text-[11.5px] text-fg-muted overflow-auto max-h-48 whitespace-pre-wrap break-all">{JSON.stringify({ aktion: a.action, person: a.actor_name ?? "System", ziel: a.target, details: a.data }, null, 2)}</pre>}
          </div>
        ))}
        {more && <div className="p-3 flex justify-center"><Button kind="secondary" onClick={loadMore}>{tr("notificationsNotificationPanel.aeltere_laden")}</Button></div>}
      </Group>
    </div>
  );
}

// =============================================================== Moderation (Auto-Mod)
type Rule = { id: string; name: string; kind: "words" | "links" | "spam" | "mentions"; config: any; action: "block" | "timeout"; timeoutMinutes: number; enabled: boolean; hits: number };
const KINDS: Record<Rule["kind"], { label: string; icon: any; text: string }> = {
  words: { label: tr("settingsAdminPages.verbotene_woerter"), icon: MessageSquareWarning, text: tr("settingsAdminPages.blockiert_nachrichten_mit_bestimmten_woertern") },
  links: { label: tr("invoicesSettings.links"), icon: Link2, text: tr("settingsAdminPages.blockiert_links_ausser_zu_domains") },
  spam: { label: tr("settingsAdminPages.spam_rate"), icon: Activity, text: tr("settingsAdminPages.blockiert_wenn_jemand_zu_viele") },
  mentions: { label: tr("settingsAdminPages.massen_erwaehnungen"), icon: ShieldAlert, text: tr("settingsAdminPages.blockiert_nachrichten_mit_zu_vielen") },
};

export function ModerationPage({ guild, item }: { guild: any; item: SettingsItem }) {
  const [rules, setRules] = useState<Rule[] | null>(null);
  const [draft, setDraft] = useState<{ kind: Rule["kind"]; name: string; words: string; whole: boolean; allow: string; max: string; seconds: string; action: "block" | "timeout"; minutes: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState(""); const [testRes, setTestRes] = useState<any>(null);
  const load = () => api(`/guilds/${guild.id}/automod`).then(setRules).catch((e) => { errMsg(e); setRules([]); });
  useEffect(() => { load(); }, [guild.id]);
  const start = (kind: Rule["kind"]) => setDraft({ kind, name: KINDS[kind].label, words: "", whole: true, allow: "", max: kind === "spam" ? "5" : "5", seconds: "10", action: "block", minutes: "10" });
  const save = async () => {
    if (!draft) return; setBusy(true);
    const list = (s: string) => s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
    const config = draft.kind === "words" ? { words: list(draft.words), wholeWord: draft.whole } : draft.kind === "links" ? { allow: list(draft.allow).map((d) => d.replace(/^https?:\/\//, "").replace(/\/.*$/, "")) }
      : draft.kind === "spam" ? { max: Number(draft.max), seconds: Number(draft.seconds) } : { max: Number(draft.max) };
    try {
      await api(`/guilds/${guild.id}/automod`, { body: { name: draft.name.trim() || KINDS[draft.kind].label, kind: draft.kind, config, action: draft.action, timeoutMinutes: Number(draft.minutes) || 10 } });
      toast(tr("tasksExtras.regel_gespeichert"), { kind: "success" }); setDraft(null); load();
    } catch (e) { errMsg(e); } finally { setBusy(false); }
  };
  const toggle = (r: Rule, enabled: boolean) => { setRules((l) => l!.map((x) => (x.id === r.id ? { ...x, enabled } : x))); api(`/guilds/${guild.id}/automod/${r.id}`, { method: "PATCH", body: { enabled } }).catch((e) => { errMsg(e); load(); }); };
  const del = async (r: Rule) => { if (await confirmDialog({ title: tr("settingsAdminPages.regel_name_loeschen_2", { name: r.name }), confirm: tr("chatChatPanel.loeschen"), danger: true })) api(`/guilds/${guild.id}/automod/${r.id}`, { method: "DELETE" }).then(load).catch(errMsg); };
  const runTest = async () => { try { setTestRes(await api(`/guilds/${guild.id}/automod/test`, { body: { content: test } })); } catch (e) { errMsg(e); } };
  const describe = (r: Rule) => r.kind === "words" ? tr("settingsAdminPages.v_woerter_v2", { v: r.config.words?.length ?? 0, v2: r.config.wholeWord === false ? " (auch Wortteile)" : "" })
    : r.kind === "links" ? (r.config.allow?.length ? `Erlaubt: ${r.config.allow.join(", ")}` : tr("settingsAdminPages.alle_links_blockiert"))
    : r.kind === "spam" ? tr("settingsAdminPages.mehr_als_v_nachrichten_in", { v: r.config.max ?? 5, v2: r.config.seconds ?? 10 }) : tr("settingsAdminPages.mehr_als_v_erwaehnungen", { v: r.config.max ?? 5 });
  return (
    <div>
      <PageHeader item={item} title="Moderation" description={tr("settingsAdminPages.auto_mod_blockiert_nachrichten_bevor")} />
      <Group title={tr("tasksExtras.regel_hinzufuegen")} flush>
        <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(Object.keys(KINDS) as Rule["kind"][]).map((k) => { const I = KINDS[k].icon; return (
            <button key={k} type="button" onClick={() => start(k)} className="press text-left flex items-start gap-3 p-3 rounded-xl border border-[var(--separator)] bg-bg-2 hover:bg-bg-3 transition-colors">
              <span className="w-8 h-8 rounded-lg bg-bg-3 flex items-center justify-center text-brand shrink-0"><I size={15} /></span>
              <span className="min-w-0"><span className="block text-[13.5px] font-medium text-fg-strong">{KINDS[k].label}</span><span className="block text-[12px] text-fg-muted leading-snug">{KINDS[k].text}</span></span>
            </button>); })}
        </div>
      </Group>
      {draft && (
        <Group title={`Neue Regel: ${KINDS[draft.kind].label}`} flush>
          <Pad>
            <Input label="Name" value={draft.name} maxLength={60} onChange={(e: any) => setDraft({ ...draft, name: e.target.value })} />
            {draft.kind === "words" && <>
              <Textarea label={tr("settingsAdminPages.verbotene_woerter")} hint={tr("settingsAdminPages.durch_komma_oder_zeilenumbruch_trennen")} value={draft.words} onChange={(e: any) => setDraft({ ...draft, words: e.target.value })} placeholder={tr("settingsAdminPages.wort1_wort2")} />
              <div className="mb-3 flex items-center gap-3 text-[13px] text-fg"><Switch checked={draft.whole} label={tr("settingsAdminPages.nur_ganze_woerter")} onChange={(v) => setDraft({ ...draft, whole: v })} />{tr("settingsAdminPages.nur_ganze_woerter_sonst_auch")}</div>
            </>}
            {draft.kind === "links" && <Textarea label={tr("settingsAdminPages.erlaubte_domains")} hint="leer = alle Links blockieren" value={draft.allow} onChange={(e: any) => setDraft({ ...draft, allow: e.target.value })} placeholder={tr("settingsAdminPages.meine_firma_de_youtube_com")} />}
            {draft.kind === "spam" && <div className="grid grid-cols-2 gap-3"><Input label={tr("settingsAdminPages.hoechstens_nachrichten")} type="number" min={1} max={100} value={draft.max} onChange={(e: any) => setDraft({ ...draft, max: e.target.value })} /><Input label={tr("settingsAdminPages.in_sekunden")} type="number" min={2} max={300} value={draft.seconds} onChange={(e: any) => setDraft({ ...draft, seconds: e.target.value })} /></div>}
            {draft.kind === "mentions" && <Input label={tr("settingsAdminPages.hoechstens_erwaehnungen_pro_nachricht")} type="number" min={1} max={100} value={draft.max} onChange={(e: any) => setDraft({ ...draft, max: e.target.value })} />}
            <div className="mb-3"><div className="text-[12.5px] font-medium text-fg-muted mb-1.5">Was passiert?</div>
              <Segmented value={draft.action} onChange={(v) => setDraft({ ...draft, action: v })} options={[{ value: "block", label: tr("settingsAdminPages.nachricht_blockieren") }, { value: "timeout", label: tr("settingsAdminPages.blockieren_timeout") }]} /></div>
            {draft.action === "timeout" && <Input label={tr("settingsAdminPages.timeout_in_minuten")} type="number" min={1} max={1440} value={draft.minutes} onChange={(e: any) => setDraft({ ...draft, minutes: e.target.value })} wrapClassName="max-w-[180px]" />}
            <div className="flex justify-end gap-2"><Button kind="ghost" onClick={() => setDraft(null)}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={save} loading={busy}>{tr("tasksExtras.regel_speichern")}</Button></div>
          </Pad>
        </Group>
      )}
      <Group title={rules ? `Aktive Regeln (${rules.length})` : tr("tasksExtras.regeln")}>
        {rules === null && <Loading />}
        {rules?.length === 0 && <EmptyState icon={<ShieldAlert size={24} />} title={tr("tasksExtras.noch_keine_regeln")} text={tr("settingsAdminPages.waehle_oben_eine_vorlage_zum")} />}
        {rules?.map((r) => { const I = KINDS[r.kind].icon; return (
          <Row key={r.id} label={<span className="inline-flex items-center gap-2">{r.name}{r.action === "timeout" && <Badge tone="warn"><Ban size={10} />{tr("settingsAdminPages.timeout_timeoutminutes_min", { timeoutMinutes: r.timeoutMinutes })}</Badge>}</span>}
            description={<>{describe(r)} · <span className="tabular-nums">{r.hits}</span> {tr("settingsAdminPages.treffer")}</>} icon={<span className="w-8 h-8 rounded-lg bg-bg-3 flex items-center justify-center text-brand shrink-0"><I size={15} /></span>}>
            <Switch checked={r.enabled} label={`Regel ${r.name} aktiv`} onChange={(v) => toggle(r, v)} />
            <IconButton label={tr("settingsAdminPages.regel_name_loeschen", { name: r.name })} tone="danger" onClick={() => del(r)}><Trash2 size={15} /></IconButton>
          </Row>); })}
      </Group>
      {!!rules?.length && (
        <Group title={tr("settingsAdminPages.regeln_testen")} description={tr("settingsAdminPages.prueft_eine_beispiel_nachricht_gegen")} flush>
          <Pad>
            <div className="flex gap-2 items-start">
              <Input aria-label={tr("settingsAdminPages.beispiel_nachricht")} value={test} onChange={(e: any) => { setTest(e.target.value); setTestRes(null); }} onKeyDown={(e: any) => e.key === "Enter" && test && runTest()} placeholder={tr("settingsAdminPages.beispiel_nachricht_eingeben")} wrapClassName="!mb-0 flex-1" />
              <Button kind="secondary" onClick={runTest} disabled={!test}>{tr("tasksExtras.pruefen")}</Button>
            </div>
            {testRes && <div className={`mt-3 text-[13px] flex items-center gap-2 ${testRes.blocked ? "text-danger" : "text-ok"}`}>{testRes.blocked ? <><CircleAlert size={15} />{tr("settingsAdminPages.wuerde_blockiert_regel_rule_reason", { rule: testRes.rule, reason: testRes.reason })}</> : <>Würde durchgehen.</>}</div>}
          </Pad>
        </Group>
      )}
    </div>
  );
}

// =============================================================== Claude: Gedächtnis & Anweisungen
export type Note = { id: string; channel_id: string | null; kind: "memory" | "instruction"; text: string; created_by: string | null; author_name?: string; updated_at: string };

/** Liste + Eingabe für Notizen eines Gültigkeitsbereichs (Server oder Kanal). */
export function NotesEditor({ guild, channelId, canInstruct, canRemember }: { guild: any; channelId: string | null; canInstruct: boolean; canRemember: boolean }) {
  const me = useStore((s) => s.me);
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [kind, setKind] = useState<"instruction" | "memory">(canInstruct ? "instruction" : "memory");
  const [text, setText] = useState(""); const [edit, setEdit] = useState<{ id: string; text: string } | null>(null); const [busy, setBusy] = useState(false);
  const load = () => api(`/guilds/${guild.id}/claude-notes`).then((r) => setNotes(r.notes)).catch((e) => { errMsg(e); setNotes([]); });
  useEffect(() => { load(); }, [guild.id]);
  const mine = useMemo(() => (notes ?? []).filter((n) => (n.channel_id ?? null) === channelId), [notes, channelId]);
  const add = async () => {
    if (!text.trim()) return; setBusy(true);
    try { await api(`/guilds/${guild.id}/claude-notes`, { body: { kind, channelId, text: text.trim() } }); setText(""); toast(kind === "memory" ? tr("settingsAdminPages.claude_merkt_sich_das") : tr("settingsAdminPages.anweisung_gespeichert"), { kind: "success" }); load(); }
    catch (e) { errMsg(e); } finally { setBusy(false); }
  };
  const saveEdit = async () => { if (!edit) return; try { await api(`/claude-notes/${edit.id}`, { method: "PATCH", body: { text: edit.text } }); setEdit(null); load(); } catch (e) { errMsg(e); } };
  const del = async (n: Note) => { if (await confirmDialog({ title: "Eintrag löschen?", text: tr("settingsAdminPages.claude_kennt_diese_notiz_danach"), confirm: tr("chatChatPanel.loeschen"), danger: true })) api(`/claude-notes/${n.id}`, { method: "DELETE" }).then(load).catch(errMsg); };
  const may = (n: Note) => (n.kind === "memory" && n.created_by === me?.id) || (n.kind === "instruction" ? canInstruct : canInstruct);
  const scope = channelId ? "diesem Kanal" : "diesem Server";
  return (
    <>
      <Group title={`Einträge für ${channelId ? "diesen Kanal" : "den Server"}${notes ? ` (${mine.length})` : ""}`}>
        {notes === null && <Loading />}
        {notes && mine.length === 0 && <EmptyState icon={<Brain size={22} />} title={tr("settingsAdminPages.noch_nichts_hinterlegt")} text={tr("settingsAdminPages.anweisungen_steuern_wie_claude_in", { scope })} />}
        {mine.map((n) => (
          <div key={n.id} className="px-4 py-3">
            <div className="flex items-start gap-3">
              <span className={`mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${n.kind === "instruction" ? "bg-brand/15 text-brand" : "bg-claude/15 text-claude"}`}>{n.kind === "instruction" ? <BookOpenText size={14} /> : <Brain size={14} />}</span>
              <div className="flex-1 min-w-0">
                {edit?.id === n.id ? (
                  <><Textarea aria-label={tr("settingsAdminPages.eintrag_bearbeiten")} value={edit.text} maxLength={2000} onChange={(e: any) => setEdit({ id: n.id, text: e.target.value })} />
                    <div className="flex gap-2"><Button size="sm" onClick={saveEdit} disabled={!edit.text.trim()}>{tr("chatMessageItem.speichern")}</Button><Button size="sm" kind="ghost" onClick={() => setEdit(null)}>{tr("chatChatDialogs.abbrechen")}</Button></div></>
                ) : (
                  <><div className="text-[13.5px] text-fg whitespace-pre-wrap break-words">{n.text}</div>
                    <div className="text-[11.5px] text-fg-subtle mt-1">{n.kind === "instruction" ? tr("settingsAdminPages.anweisung") : tr("settingsAdminPages.gedaechtnis")} · {n.author_name ?? "?"} · {fmtTime(n.updated_at)}</div></>
                )}
              </div>
              {edit?.id !== n.id && may(n) && <div className="flex shrink-0"><IconButton label={tr("settingsAdminPages.eintrag_bearbeiten")} onClick={() => setEdit({ id: n.id, text: n.text })}><BookOpenText size={14} /></IconButton><IconButton label={tr("settingsAdminPages.eintrag_loeschen")} tone="danger" onClick={() => del(n)}><Trash2 size={15} /></IconButton></div>}
            </div>
          </div>
        ))}
      </Group>
      {(canInstruct || canRemember) && (
        <Group title={tr("settingsAdminPages.neuer_eintrag")} flush>
          <Pad>
            {canInstruct && canRemember && <div className="mb-3"><Segmented value={kind} onChange={setKind} options={[{ value: "instruction", label: tr("settingsAdminPages.anweisung") }, { value: "memory", label: tr("settingsAdminPages.gedaechtnis") }]} /></div>}
            <Textarea aria-label={tr("settingsAdminPages.neuer_eintrag")} value={text} maxLength={2000} rows={3} onChange={(e: any) => setText(e.target.value)}
              placeholder={kind === "instruction" ? tr("settingsAdminPages.z_b_antworte_immer_kurz") : tr("settingsAdminPages.z_b_unser_wichtigster_kunde")} />
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] text-fg-subtle">{kind === "instruction" ? tr("settingsAdminPages.gilt_als_verbindliche_vorgabe_fuer") : tr("settingsAdminPages.claude_behandelt_das_als_notiz")} · {text.length}/2000</span>
              <Button onClick={add} loading={busy} disabled={!text.trim()} icon={<Plus size={15} />}>{tr("guildSettings.hinzufuegen")}</Button>
            </div>
          </Pad>
        </Group>
      )}
    </>
  );
}

export function ClaudeMemoryPage({ guild, item }: { guild: any; item: SettingsItem }) {
  const [scope, setScope] = useState<string>("");
  const chans = textChannels(guild);
  return (
    <div>
      <PageHeader item={item} title={tr("guildSettings.gedaechtnis_anweisungen")} description={tr("settingsAdminPages.was_claude_in_diesem_server")} />
      <Group flush>
        <Pad className="!pb-3">
          <div className="text-[12.5px] font-medium text-fg-muted mb-1.5">{tr("connectorsProviderSheet.gilt_fuer")}</div>
          <div className="flex gap-1.5 flex-wrap">
            <Chip active={scope === ""} onClick={() => setScope("")} icon={<ServerIcon size={13} />}>{tr("settingsAdminPages.ganzer_server")}</Chip>
            {chans.map((c) => <Chip key={c.id} active={scope === c.id} onClick={() => setScope(c.id)} icon={<Hash size={13} />}>{c.name}</Chip>)}
          </div>
        </Pad>
      </Group>
      <NotesEditor key={scope} guild={guild} channelId={scope || null} canInstruct canRemember />
    </div>
  );
}

// =============================================================== Claude: geplante Aufgaben + Nutzung
const DAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const dayText = (d: number[]) => d.length === 7 ? tr("calendarEventDialog.taeglich") : (d.length === 5 && d.every((x) => x <= 5)) ? tr("settingsAdminPages.mo_fr") : d.map((x) => DAYS[x - 1]).join(", ");
const nf = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(1).replace(".", ",") + " Mio." : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(".", ",") + " Tsd." : String(n);

export function UsageCard({ guildId }: { guildId?: string }) {
  const [u, setU] = useState<any>(null); const [days, setDays] = useState("30");
  useEffect(() => { setU(null); api(`/me/claude-usage?days=${days}${guildId ? `&guildId=${guildId}` : ""}`).then(setU).catch(() => setU(false)); }, [days, guildId]);
  const max = Math.max(1, ...(u?.byDay ?? []).map((d: any) => d.runs));
  return (
    <Group title={guildId ? tr("settingsAdminPages.claude_nutzung_im_server") : tr("settingsAdminPages.meine_claude_nutzung")} action={<Segmented size="sm" value={days} onChange={setDays} options={[{ value: "7", label: tr("charts.7_tage") }, { value: "30", label: tr("charts.30_tage") }, { value: "90", label: tr("charts.90_tage") }]} />}
      description={tr("settingsAdminPages.zahlen_aus_den_auftraegen_ueber")} flush>
      {u === null && <Loading />}
      {u === false && <div className="p-4 text-[13px] text-fg-muted">{tr("settingsAdminPages.nutzung_konnte_nicht_geladen_werden")}</div>}
      {u && (
        <Pad>
          {u.limit?.hits24h > 0 && <div className="mb-3 flex items-center gap-2 text-[12.5px] text-warn rounded-lg bg-warn/10 px-3 py-2"><CircleAlert size={14} />In den letzten 24 Stunden gab es {u.limit.hits24h}× Limit-Fehler{u.limit.lastAt ? ` (zuletzt ${fmtTime(u.limit.lastAt)})` : ""}.</div>}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            {[[tr("insights.auftraege"), u.totals.runs], ["Fehler", u.totals.errors], ["Tokens", nf(u.totals.input_tokens + u.totals.output_tokens)], ["Werkzeuge", u.totals.tool_calls]].map(([l, v]) => (
              <div key={l as string} className="rounded-xl bg-bg-2 border border-[var(--separator)] px-3 py-2.5"><div className="text-[11.5px] text-fg-muted">{l}</div><div className="text-[20px] font-semibold text-fg-strong tabular-nums">{v}</div></div>))}
          </div>
          {u.byDay.length === 0 ? <div className="text-[13px] text-fg-muted">{tr("settingsAdminPages.noch_keine_auftraege_in_diesem")}</div> : (
            <div className="flex items-end gap-[3px] h-16" role="img" aria-label={tr("settingsAdminPages.auftraege_pro_tag")}>
              {u.byDay.map((d: any) => <div key={d.day} title={tr("settingsAdminPages.day_runs_auftraege_v_tokens", { day: d.day, runs: d.runs, v: nf(d.tokens) })} className="flex-1 min-w-[3px] rounded-t bg-claude/70 hover:bg-claude" style={{ height: `${Math.max(6, (d.runs / max) * 100)}%` }} />)}
            </div>
          )}
          {u.byChannel?.length > 0 && <div className="mt-3 text-[12px] text-fg-muted">Meist genutzt: {u.byChannel.map((c: any) => `#${c.name ?? "?"} (${c.runs})`).join(" · ")}</div>}
        </Pad>
      )}
    </Group>
  );
}

export function ClaudeSchedulesPage({ guild, item }: { guild: any; item: SettingsItem }) {
  const me = useStore((s) => s.me);
  const [data, setData] = useState<any>(null);
  const tz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin", []);
  const chans = (guild.channels ?? []).filter((c: Channel) => ["text", "claude", "announcement"].includes(c.type));
  const blank = { name: "", channelId: chans.find((c: Channel) => c.type === "claude")?.id ?? chans[0]?.id ?? "", prompt: "", days: [1], time: "09:00" };
  const [f, setF] = useState(blank); const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  const load = () => api(`/guilds/${guild.id}/claude-schedules`).then(setData).catch((e) => { errMsg(e); setData({ schedules: [], hasAbo: false }); });
  useEffect(() => { load(); }, [guild.id]);
  const create = async () => {
    setBusy(true);
    try { await api(`/guilds/${guild.id}/claude-schedules`, { body: { ...f, tz } }); toast(tr("settingsAdminPages.aufgabe_geplant"), { kind: "success" }); setOpen(false); setF(blank); load(); }
    catch (e) { errMsg(e); } finally { setBusy(false); }
  };
  const patch = (s: any, body: any) => api(`/claude-schedules/${s.id}`, { method: "PATCH", body }).then(load).catch(errMsg);
  const del = async (s: any) => { if (await confirmDialog({ title: tr("guildSettings.name_loeschen", { name: s.name }), confirm: tr("chatChatPanel.loeschen"), danger: true })) api(`/claude-schedules/${s.id}`, { method: "DELETE" }).then(load).catch(errMsg); };
  const run = (s: any) => api(`/claude-schedules/${s.id}/run`, { body: {} }).then(() => toast(tr("settingsAdminPages.gestartet_claude_antwortet_im_kanal"), { kind: "success" })).catch(errMsg);
  const toggleDay = (d: number) => setF({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d].sort() });
  const next = (s: any) => s.next_run ? new Date(s.next_run).toLocaleString(getLocale(), { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : null;
  return (
    <div>
      <PageHeader item={item} title={tr("guildSettings.geplante_aufgaben")} description={tr("settingsAdminPages.claude_erledigt_auftraege_nach_zeitplan")}
        actions={<Button icon={<Plus size={15} />} onClick={() => setOpen((v) => !v)}>{tr("tasksView.neue_aufgabe")}</Button>} />
      {data && !data.hasAbo && (
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-[var(--separator)] bg-bg-2 px-4 py-3 text-[13px] text-fg-muted">
          <Sparkles size={16} className="text-claude shrink-0" /><span className="flex-1">{tr("settingsAdminPages.dein_claude_abo_ist_nicht")}</span>
          <Button size="sm" kind="secondary" onClick={() => useStore.getState().openModal("userSettings", { tab: "claude-abo" })}>{tr("settingsAdminPages.abo_verbinden")}</Button>
        </div>
      )}
      {open && (
        <Group title={tr("tasksView.neue_aufgabe")} flush>
          <Pad>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
              <Input label="Name" value={f.name} maxLength={80} onChange={(e: any) => setF({ ...f, name: e.target.value })} placeholder={tr("settingsAdminPages.z_b_montagsbericht")} />
              <Select label={tr("connectorsProviderSheet.kanal")} value={f.channelId} onChange={(e: any) => setF({ ...f, channelId: e.target.value })}>{chans.map((c: Channel) => <option key={c.id} value={c.id}>#{c.name}</option>)}</Select>
            </div>
            <Textarea label={tr("guildSettings.auftrag_an_claude")} rows={3} maxLength={4000} value={f.prompt} onChange={(e: any) => setF({ ...f, prompt: e.target.value })} placeholder={tr("settingsAdminPages.fasse_die_offenen_aufgaben_der")} />
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-x-4 items-end">
              <div className="mb-3"><div className="text-[12.5px] font-medium text-fg-muted mb-1.5">{tr("calendarEventDialog.wochentage")}</div>
                <div className="flex gap-1.5 flex-wrap">{DAYS.map((d, i) => <Chip key={d} active={f.days.includes(i + 1)} onClick={() => toggleDay(i + 1)}>{d}</Chip>)}</div></div>
              <Input label={tr("settingsAdminPages.uhrzeit")} hint={tz} type="time" value={f.time} onChange={(e: any) => setF({ ...f, time: e.target.value })} wrapClassName="max-w-[170px]" />
            </div>
            <div className="flex justify-end gap-2"><Button kind="ghost" onClick={() => setOpen(false)}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={create} loading={busy} disabled={!f.name.trim() || !f.prompt.trim() || !f.days.length || !data?.hasAbo}>{tr("settingsAdminPages.aufgabe_planen")}</Button></div>
          </Pad>
        </Group>
      )}
      <Group title={data ? `Aufgaben (${data.schedules.length})` : tr("crmDetail.aufgaben")}>
        {data === null && <Loading />}
        {data?.schedules.length === 0 && <EmptyState icon={<CalendarClock size={24} />} title={tr("settingsAdminPages.noch_keine_geplanten_aufgaben")} text={tr("settingsAdminPages.lass_claude_regelmaessig_berichten_aufraeumen")} action={<Button icon={<Plus size={15} />} onClick={() => setOpen(true)}>{tr("tasksView.neue_aufgabe")}</Button>} />}
        {data?.schedules.map((s: any) => (
          <Row key={s.id} label={<span className="inline-flex items-center gap-2 flex-wrap">{s.name}{!s.enabled && <Badge>{tr("connectorsProviderSheet.pausiert")}</Badge>}{s.last_status === "skipped" && <Badge tone="warn">{tr("settingsAdminPages.uebersprungen")}</Badge>}{s.last_status === "error" && <Badge tone="danger">{tr("designsounds.fehler")}</Badge>}</span>}
            description={<>
              <span className="inline-flex items-center gap-1"><Clock size={11} />{dayText(s.days)} um {s.time}</span> · #{s.channel_name ?? "?"} · von {s.mine ? "dir" : s.owner_name ?? "?"}
              {s.enabled && next(s) && <> · nächster Lauf {next(s)}</>}
              {s.last_error && <span className="block text-warn mt-0.5">{s.last_error}</span>}
              <span className="block text-fg-subtle mt-0.5 line-clamp-2">{s.prompt}</span>
            </>}
            icon={<span className="w-8 h-8 rounded-lg bg-claude/15 text-claude flex items-center justify-center shrink-0"><CalendarClock size={15} /></span>}>
            {s.mine && <IconButton label={tr("settingsAdminPages.name_jetzt_ausfuehren", { name: s.name })} onClick={() => run(s)}><Play size={15} /></IconButton>}
            <IconButton label={s.enabled ? `${s.name} pausieren` : `${s.name} fortsetzen`} onClick={() => patch(s, { enabled: !s.enabled })}>{s.enabled ? <Pause size={15} /> : <Play size={15} />}</IconButton>
            {(s.mine || data.canManage) && <IconButton label={tr("calendarPlusDialogs.name_loeschen", { name: s.name })} tone="danger" onClick={() => del(s)}><Trash2 size={15} /></IconButton>}
          </Row>
        ))}
      </Group>
      <UsageCard />
      {data?.canManage && <UsageCard guildId={guild.id} />}
    </div>
  );
}

// =============================================================== Betrieb (Docker / Datenbank)
export function OpsPage({ guild, item }: { guild: any; item: SettingsItem }) {
  const [d, setD] = useState<any>(null); const [err, setErr] = useState("");
  useEffect(() => { api(`/guilds/${guild.id}/ops`).then(setD).catch((e) => setErr(e.message)); }, [guild.id]);
  const up = (s: number) => s >= 86400 ? `${Math.floor(s / 86400)} Tg. ${Math.floor((s % 86400) / 3600)} Std.` : s >= 3600 ? `${Math.floor(s / 3600)} Std. ${Math.floor((s % 3600) / 60)} Min.` : `${Math.floor(s / 60)} Min.`;
  return (
    <div>
      <PageHeader item={item} title={tr("guildSettings.betrieb")} description={tr("settingsAdminPages.zustand_deiner_nexus_installation_und")} />
      {err && <EmptyState icon={<ServerIcon size={24} />} title={tr("settingsAdminPages.nur_fuer_den_besitzer")} text={err} />}
      {!err && !d && <Group><Loading /></Group>}
      {d && <>
        <Group title={tr("settingsAdminPages.zustand")}>
          <Row label={tr("settingsAdminPages.datenbank")} description={`${d.db.version} · Name „${d.db.name}“`}><Badge tone="ok"><Database size={11} />{d.db.size}</Badge></Row>
          <Row label={tr("settingsAdminPages.inhalt")} description={`${d.counts.users} Personen · ${d.counts.messages} Nachrichten · ${d.counts.files} Dateien`} />
          <Row label={tr("callQuality.laufzeit")} description={`Node ${d.runtime.node} · ${d.runtime.platform}`}><span className="text-[13px] text-fg-muted tabular-nums">{up(d.runtime.uptimeSeconds)} · {d.runtime.memoryMb} MB RAM</span></Row>
          <Row label={tr("settingsAdminPages.registrierung")} description={tr("settingsAdminPages.neue_konten_ohne_einladung_umgebungsvariable")}><Badge tone={d.config.registrationOpen ? "warn" : "ok"}>{d.config.registrationOpen ? tr("insights.offen") : tr("settingsAdminPages.nur_mit_einladung")}</Badge></Row>
          <Row label={tr("settingsAdminPages.sichere_cookies")} description={tr("settingsAdminPages.nur_ueber_https_fuer_den")}><Badge tone={d.config.secureCookies ? "ok" : "warn"}>{d.config.secureCookies ? tr("crmTemplates.an") : tr("settingsAdminPages.aus")}</Badge></Row>
          <Row label={tr("settingsAdminPages.upload_limit")} description={tr("settingsAdminPages.groesste_erlaubte_datei")}><span className="text-[13px] tabular-nums text-fg-muted">{d.config.maxUploadMb} MB</span></Row>
        </Group>
        <Group title={tr("chatComposer.befehle_2")} description={tr("settingsAdminPages.passe_dienst_und_ordnernamen_an")} flush>
          <div className="divide-y divide-[var(--separator)]">
            {d.hints.map((h: any) => (
              <div key={h.title} className="px-4 py-3">
                <div className="text-[13px] font-medium text-fg-strong mb-1.5">{h.title}</div>
                <div className="flex items-center gap-2"><code className="flex-1 min-w-0 bg-bg-0 rounded-lg px-3 py-2 text-[12px] font-mono text-fg break-all">{h.cmd}</code>
                  <IconButton label={`${h.title}: Befehl kopieren`} onClick={() => { navigator.clipboard.writeText(h.cmd); toast(tr("channelSettings.kopiert")); }}><Copy size={15} /></IconButton></div>
              </div>))}
          </div>
        </Group>
      </>}
    </div>
  );
}
