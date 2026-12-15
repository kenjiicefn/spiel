// Server-Einstellungen: Einladungen, Audit-Log, Moderation (Auto-Mod), Claude-Gedächtnis & Anweisungen,
// geplante Claude-Aufgaben samt Nutzung, Betriebs-Hinweise.
import { useEffect, useMemo, useState } from "react";
import {
  Plus, Copy, Trash2, Link2, Download, Search, ShieldAlert, Brain, BookOpenText, CalendarClock, Play, Pause, Hash, Clock, Database, Server as ServerIcon,
  Ban, MessageSquareWarning, Sparkles, Activity, CircleAlert,
} from "lucide-react";
import { useStore, type Channel } from "../store";
import { api, fmtTime, BASE } from "../api";
import { Button, IconButton, Input, Textarea, Switch, Badge, Segmented, Chip, EmptyState, Select, Skeleton, toast, confirmDialog } from "../components/ui";
import { Group, Row, Pad, PageHeader, type SettingsItem } from "./kit";

const errMsg = (e: any) => toast(e?.message ?? "Fehler", { kind: "error" });
const textChannels = (guild: any): Channel[] => (guild.channels ?? []).filter((c: Channel) => !["category", "voice", "stage", "database", "docs", "files"].includes(c.type));
const Loading = () => <div className="p-4 space-y-2"><Skeleton className="h-5 w-1/2" /><Skeleton className="h-5 w-1/3" /></div>;

// =============================================================== Einladungen
const EXPIRY = [["1", "1 Stunde"], ["24", "1 Tag"], ["168", "7 Tage"], ["720", "30 Tage"], ["", "Nie"]] as const;
const USES = [["1", "1×"], ["5", "5×"], ["25", "25×"], ["100", "100×"], ["", "Unbegrenzt"]] as const;
const STATE_LABEL: Record<string, { text: string; tone: "ok" | "warn" | "danger" }> = { active: { text: "Aktiv", tone: "ok" }, expired: { text: "Abgelaufen", tone: "danger" }, exhausted: { text: "Aufgebraucht", tone: "warn" } };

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
      toast("Einladungslink kopiert", { kind: "success" });
      setCreating(false); setF({ hours: "168", uses: "", note: "" }); load();
    } catch (e) { errMsg(e); } finally { setBusy(false); }
  };
  const revoke = async (i: any) => {
    if (!(await confirmDialog({ title: "Einladung widerrufen?", text: "Wer den Link noch nicht genutzt hat, kommt damit nicht mehr herein. Bereits beigetretene Mitglieder bleiben.", confirm: "Widerrufen", danger: true }))) return;
    api(`/guilds/${guild.id}/invites/${i.code}`, { method: "DELETE" }).then(load).catch(errMsg);
  };
  const active = list?.filter((i) => i.state === "active").length ?? 0;
  return (
    <div>
      <PageHeader item={item} title="Einladungen" description="Links mit Ablauf, Nutzungslimit und Zähler. Widerrufen geht jederzeit."
        actions={<Button icon={<Plus size={15} />} onClick={() => setCreating((v) => !v)}>Neuer Link</Button>} />
      {creating && (
        <Group title="Neue Einladung" flush>
          <Pad>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
              <div className="mb-3"><div className="text-[12.5px] font-medium text-fg-muted mb-1.5">Gültig für</div>
                <div className="flex gap-1.5 flex-wrap">{EXPIRY.map(([v, l]) => <Chip key={l} active={f.hours === v} onClick={() => setF({ ...f, hours: v })}>{l}</Chip>)}</div></div>
              <div className="mb-3"><div className="text-[12.5px] font-medium text-fg-muted mb-1.5">Höchstens nutzbar</div>
                <div className="flex gap-1.5 flex-wrap">{USES.map(([v, l]) => <Chip key={l} active={f.uses === v} onClick={() => setF({ ...f, uses: v })}>{l}</Chip>)}</div></div>
            </div>
            <Input label="Notiz" hint="optional, nur für Admins" value={f.note} maxLength={80} onChange={(e: any) => setF({ ...f, note: e.target.value })} placeholder="z. B. Für Kunde Meier" />
            <div className="flex justify-end gap-2"><Button kind="ghost" onClick={() => setCreating(false)}>Abbrechen</Button><Button onClick={create} loading={busy}>Link erstellen & kopieren</Button></div>
          </Pad>
        </Group>
      )}
      <Group title={list ? `Einladungen (${active} aktiv)` : "Einladungen"}>
        {list === null && <Loading />}
        {list?.length === 0 && <EmptyState icon={<Link2 size={24} />} title="Noch keine Einladungen" text="Erstelle einen Link und schick ihn deinem Team oder deinen Kunden." action={<Button icon={<Plus size={15} />} onClick={() => setCreating(true)}>Neuer Link</Button>} />}
        {list?.map((i) => {
          const st = STATE_LABEL[i.state] ?? STATE_LABEL.active;
          const pct = i.max_uses ? Math.min(100, Math.round((i.uses / i.max_uses) * 100)) : 0;
          return (
            <Row key={i.code} label={<span className="inline-flex items-center gap-2 flex-wrap"><code className="font-mono">{i.code}</code><Badge tone={st.tone}>{st.text}</Badge>{i.note && <span className="text-fg-muted font-normal">· {i.note}</span>}</span>}
              description={<>
                <span className="tabular-nums">{i.uses}{i.max_uses ? ` / ${i.max_uses}` : ""} Nutzung{i.uses === 1 && !i.max_uses ? "" : "en"}</span> · {i.expires_at ? (i.state === "expired" ? `abgelaufen ${fmtTime(i.expires_at)}` : `gültig bis ${fmtTime(i.expires_at)}`) : "läuft nie ab"} · von {i.creator_name ?? "?"}
                {i.max_uses ? <span className="block mt-1.5 h-1 w-40 rounded-full bg-bg-3 overflow-hidden"><span className="block h-full bg-brand rounded-full" style={{ width: `${pct}%` }} /></span> : null}
              </>}
              icon={<span className="w-8 h-8 rounded-lg bg-bg-3 flex items-center justify-center text-fg-muted shrink-0"><Link2 size={14} /></span>}>
              <IconButton label={`Link ${i.code} kopieren`} onClick={() => { navigator.clipboard.writeText(link(i.code)); toast("Kopiert"); }}><Copy size={15} /></IconButton>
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
  "guild.update": "Server geändert", "role.create": "Rolle erstellt", "role.update": "Rolle geändert", "role.delete": "Rolle gelöscht", "role.reorder": "Rollen sortiert",
  "member.roles": "Rollen geändert", "member.role_add": "Rolle vergeben", "member.role_remove": "Rolle entzogen", "member.timeout": "Timeout", "member.kick": "Mitglied entfernt",
  "member.ban": "Mitglied gebannt", "member.leave": "Server verlassen", "channel.create": "Kanal erstellt", "channel.update": "Kanal geändert", "channel.delete": "Kanal gelöscht",
  "invite.create": "Einladung erstellt", "invite.delete": "Einladung widerrufen", "automod.block": "Auto-Mod blockiert", "automod.timeout": "Auto-Mod Timeout",
  "automod.rule.create": "Auto-Mod-Regel erstellt", "automod.rule.update": "Auto-Mod-Regel geändert", "automod.rule.delete": "Auto-Mod-Regel gelöscht",
  "claude.memory.add": "Claude-Gedächtnis ergänzt", "claude.instruction.add": "Claude-Anweisung ergänzt", "claude.note.update": "Claude-Notiz geändert", "claude.note.delete": "Claude-Notiz gelöscht",
  "claude.schedule.create": "Claude-Aufgabe geplant", "claude.schedule.update": "Claude-Aufgabe geändert", "claude.schedule.delete": "Claude-Aufgabe gelöscht", "auditlog.export": "Audit-Log exportiert",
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
      <PageHeader item={item} title="Audit-Log" description="Wer hat wann was geändert – filterbar und als CSV exportierbar." actions={<Button kind="secondary" icon={<Download size={15} />} onClick={exportCsv}>CSV exportieren</Button>} />
      <Group flush>
        <Pad className="!pb-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-3">
            <Input label="Suche" icon={<Search size={14} />} value={q} onChange={(e: any) => setQ(e.target.value)} placeholder="Name, Aktion, Ziel …" aria-label="Audit-Log durchsuchen" />
            <Select label="Aktion" value={action} onChange={(e: any) => setAction(e.target.value)} aria-label="Nach Aktion filtern">
              <option value="">Alle Aktionen</option>
              <option value="automod.*">Auto-Mod (alle)</option><option value="claude.*">Claude (alle)</option><option value="role.*">Rollen (alle)</option><option value="channel.*">Kanäle (alle)</option>
              {actions.map((a) => <option key={a} value={a}>{actionLabel(a)}</option>)}
            </Select>
            <Select label="Person" value={actor} onChange={(e: any) => setActor(e.target.value)} aria-label="Nach Person filtern">
              <option value="">Alle Personen</option><option value="system">System / Auto-Mod</option>
              {members.filter((m: any) => !m.is_bot).map((m: any) => <option key={m.id} value={m.id}>{m.nick ?? m.display_name}</option>)}
            </Select>
            <div className="grid grid-cols-2 gap-2">
              <Input label="Von" type="date" value={from} onChange={(e: any) => setFrom(e.target.value)} aria-label="Von Datum" />
              <Input label="Bis" type="date" value={to} onChange={(e: any) => setTo(e.target.value)} aria-label="Bis Datum" />
            </div>
          </div>
        </Pad>
      </Group>
      <Group>
        {rows === null && <Loading />}
        {rows?.length === 0 && <EmptyState icon={<Search size={22} />} title={filtered ? "Nichts gefunden" : "Noch keine Einträge"} text={filtered ? "Ändere oder entferne die Filter." : "Änderungen am Server erscheinen hier."}
          action={filtered ? <Button kind="secondary" onClick={() => { setQ(""); setAction(""); setActor(""); setFrom(""); setTo(""); }}>Filter zurücksetzen</Button> : undefined} />}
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
        {more && <div className="p-3 flex justify-center"><Button kind="secondary" onClick={loadMore}>Ältere laden</Button></div>}
      </Group>
    </div>
  );
}

// =============================================================== Moderation (Auto-Mod)
type Rule = { id: string; name: string; kind: "words" | "links" | "spam" | "mentions"; config: any; action: "block" | "timeout"; timeoutMinutes: number; enabled: boolean; hits: number };
const KINDS: Record<Rule["kind"], { label: string; icon: any; text: string }> = {
  words: { label: "Verbotene Wörter", icon: MessageSquareWarning, text: "Blockiert Nachrichten mit bestimmten Wörtern (Groß-/Kleinschreibung und Akzente egal)." },
  links: { label: "Links", icon: Link2, text: "Blockiert Links – außer zu Domains, die du erlaubst." },
  spam: { label: "Spam-Rate", icon: Activity, text: "Blockiert, wenn jemand zu viele Nachrichten in kurzer Zeit schickt." },
  mentions: { label: "Massen-Erwähnungen", icon: ShieldAlert, text: "Blockiert Nachrichten mit zu vielen @Erwähnungen." },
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
      toast("Regel gespeichert", { kind: "success" }); setDraft(null); load();
    } catch (e) { errMsg(e); } finally { setBusy(false); }
  };
  const toggle = (r: Rule, enabled: boolean) => { setRules((l) => l!.map((x) => (x.id === r.id ? { ...x, enabled } : x))); api(`/guilds/${guild.id}/automod/${r.id}`, { method: "PATCH", body: { enabled } }).catch((e) => { errMsg(e); load(); }); };
  const del = async (r: Rule) => { if (await confirmDialog({ title: `Regel „${r.name}“ löschen?`, confirm: "Löschen", danger: true })) api(`/guilds/${guild.id}/automod/${r.id}`, { method: "DELETE" }).then(load).catch(errMsg); };
  const runTest = async () => { try { setTestRes(await api(`/guilds/${guild.id}/automod/test`, { body: { content: test } })); } catch (e) { errMsg(e); } };
  const describe = (r: Rule) => r.kind === "words" ? `${r.config.words?.length ?? 0} Wörter${r.config.wholeWord === false ? " (auch Wortteile)" : ""}`
    : r.kind === "links" ? (r.config.allow?.length ? `Erlaubt: ${r.config.allow.join(", ")}` : "Alle Links blockiert")
    : r.kind === "spam" ? `Mehr als ${r.config.max ?? 5} Nachrichten in ${r.config.seconds ?? 10} s` : `Mehr als ${r.config.max ?? 5} Erwähnungen`;
  return (
    <div>
      <PageHeader item={item} title="Moderation" description="Auto-Mod blockiert Nachrichten, bevor sie erscheinen. Personen mit „Nachrichten verwalten“ sind ausgenommen." />
      <Group title="Regel hinzufügen" flush>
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
              <Textarea label="Verbotene Wörter" hint="durch Komma oder Zeilenumbruch trennen" value={draft.words} onChange={(e: any) => setDraft({ ...draft, words: e.target.value })} placeholder="wort1, wort2" />
              <div className="mb-3 flex items-center gap-3 text-[13px] text-fg"><Switch checked={draft.whole} label="Nur ganze Wörter" onChange={(v) => setDraft({ ...draft, whole: v })} />Nur ganze Wörter (sonst auch Teile von Wörtern)</div>
            </>}
            {draft.kind === "links" && <Textarea label="Erlaubte Domains" hint="leer = alle Links blockieren" value={draft.allow} onChange={(e: any) => setDraft({ ...draft, allow: e.target.value })} placeholder="meine-firma.de, youtube.com" />}
            {draft.kind === "spam" && <div className="grid grid-cols-2 gap-3"><Input label="Höchstens … Nachrichten" type="number" min={1} max={100} value={draft.max} onChange={(e: any) => setDraft({ ...draft, max: e.target.value })} /><Input label="… in Sekunden" type="number" min={2} max={300} value={draft.seconds} onChange={(e: any) => setDraft({ ...draft, seconds: e.target.value })} /></div>}
            {draft.kind === "mentions" && <Input label="Höchstens … Erwähnungen pro Nachricht" type="number" min={1} max={100} value={draft.max} onChange={(e: any) => setDraft({ ...draft, max: e.target.value })} />}
            <div className="mb-3"><div className="text-[12.5px] font-medium text-fg-muted mb-1.5">Was passiert?</div>
              <Segmented value={draft.action} onChange={(v) => setDraft({ ...draft, action: v })} options={[{ value: "block", label: "Nachricht blockieren" }, { value: "timeout", label: "Blockieren + Timeout" }]} /></div>
            {draft.action === "timeout" && <Input label="Timeout in Minuten" type="number" min={1} max={1440} value={draft.minutes} onChange={(e: any) => setDraft({ ...draft, minutes: e.target.value })} wrapClassName="max-w-[180px]" />}
            <div className="flex justify-end gap-2"><Button kind="ghost" onClick={() => setDraft(null)}>Abbrechen</Button><Button onClick={save} loading={busy}>Regel speichern</Button></div>
          </Pad>
        </Group>
      )}
      <Group title={rules ? `Aktive Regeln (${rules.length})` : "Regeln"}>
        {rules === null && <Loading />}
        {rules?.length === 0 && <EmptyState icon={<ShieldAlert size={24} />} title="Noch keine Regeln" text="Wähle oben eine Vorlage – zum Beispiel Links nur von deiner eigenen Domain erlauben." />}
        {rules?.map((r) => { const I = KINDS[r.kind].icon; return (
          <Row key={r.id} label={<span className="inline-flex items-center gap-2">{r.name}{r.action === "timeout" && <Badge tone="warn"><Ban size={10} />Timeout {r.timeoutMinutes} Min.</Badge>}</span>}
            description={<>{describe(r)} · <span className="tabular-nums">{r.hits}</span> Treffer</>} icon={<span className="w-8 h-8 rounded-lg bg-bg-3 flex items-center justify-center text-brand shrink-0"><I size={15} /></span>}>
            <Switch checked={r.enabled} label={`Regel ${r.name} aktiv`} onChange={(v) => toggle(r, v)} />
            <IconButton label={`Regel ${r.name} löschen`} tone="danger" onClick={() => del(r)}><Trash2 size={15} /></IconButton>
          </Row>); })}
      </Group>
      {!!rules?.length && (
        <Group title="Regeln testen" description="Prüft eine Beispiel-Nachricht gegen deine aktiven Regeln (Spam-Regeln ausgenommen). Es wird nichts gesendet." flush>
          <Pad>
            <div className="flex gap-2 items-start">
              <Input aria-label="Beispiel-Nachricht" value={test} onChange={(e: any) => { setTest(e.target.value); setTestRes(null); }} onKeyDown={(e: any) => e.key === "Enter" && test && runTest()} placeholder="Beispiel-Nachricht eingeben …" wrapClassName="!mb-0 flex-1" />
              <Button kind="secondary" onClick={runTest} disabled={!test}>Prüfen</Button>
            </div>
            {testRes && <div className={`mt-3 text-[13px] flex items-center gap-2 ${testRes.blocked ? "text-danger" : "text-ok"}`}>{testRes.blocked ? <><CircleAlert size={15} />Würde blockiert: Regel „{testRes.rule}“ ({testRes.reason}).</> : <>Würde durchgehen.</>}</div>}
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
    try { await api(`/guilds/${guild.id}/claude-notes`, { body: { kind, channelId, text: text.trim() } }); setText(""); toast(kind === "memory" ? "Claude merkt sich das" : "Anweisung gespeichert", { kind: "success" }); load(); }
    catch (e) { errMsg(e); } finally { setBusy(false); }
  };
  const saveEdit = async () => { if (!edit) return; try { await api(`/claude-notes/${edit.id}`, { method: "PATCH", body: { text: edit.text } }); setEdit(null); load(); } catch (e) { errMsg(e); } };
  const del = async (n: Note) => { if (await confirmDialog({ title: "Eintrag löschen?", text: "Claude kennt diese Notiz danach nicht mehr.", confirm: "Löschen", danger: true })) api(`/claude-notes/${n.id}`, { method: "DELETE" }).then(load).catch(errMsg); };
  const may = (n: Note) => (n.kind === "memory" && n.created_by === me?.id) || (n.kind === "instruction" ? canInstruct : canInstruct);
  const scope = channelId ? "diesem Kanal" : "diesem Server";
  return (
    <>
      <Group title={`Einträge für ${channelId ? "diesen Kanal" : "den Server"}${notes ? ` (${mine.length})` : ""}`}>
        {notes === null && <Loading />}
        {notes && mine.length === 0 && <EmptyState icon={<Brain size={22} />} title="Noch nichts hinterlegt" text={`Anweisungen steuern, wie Claude in ${scope} antwortet. Gedächtnis sind Fakten, die er sich merken soll.`} />}
        {mine.map((n) => (
          <div key={n.id} className="px-4 py-3">
            <div className="flex items-start gap-3">
              <span className={`mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${n.kind === "instruction" ? "bg-brand/15 text-brand" : "bg-claude/15 text-claude"}`}>{n.kind === "instruction" ? <BookOpenText size={14} /> : <Brain size={14} />}</span>
              <div className="flex-1 min-w-0">
                {edit?.id === n.id ? (
                  <><Textarea aria-label="Eintrag bearbeiten" value={edit.text} maxLength={2000} onChange={(e: any) => setEdit({ id: n.id, text: e.target.value })} />
                    <div className="flex gap-2"><Button size="sm" onClick={saveEdit} disabled={!edit.text.trim()}>Speichern</Button><Button size="sm" kind="ghost" onClick={() => setEdit(null)}>Abbrechen</Button></div></>
                ) : (
                  <><div className="text-[13.5px] text-fg whitespace-pre-wrap break-words">{n.text}</div>
                    <div className="text-[11.5px] text-fg-subtle mt-1">{n.kind === "instruction" ? "Anweisung" : "Gedächtnis"} · {n.author_name ?? "?"} · {fmtTime(n.updated_at)}</div></>
                )}
              </div>
              {edit?.id !== n.id && may(n) && <div className="flex shrink-0"><IconButton label="Eintrag bearbeiten" onClick={() => setEdit({ id: n.id, text: n.text })}><BookOpenText size={14} /></IconButton><IconButton label="Eintrag löschen" tone="danger" onClick={() => del(n)}><Trash2 size={15} /></IconButton></div>}
            </div>
          </div>
        ))}
      </Group>
      {(canInstruct || canRemember) && (
        <Group title="Neuer Eintrag" flush>
          <Pad>
            {canInstruct && canRemember && <div className="mb-3"><Segmented value={kind} onChange={setKind} options={[{ value: "instruction", label: "Anweisung" }, { value: "memory", label: "Gedächtnis" }]} /></div>}
            <Textarea aria-label="Neuer Eintrag" value={text} maxLength={2000} rows={3} onChange={(e: any) => setText(e.target.value)}
              placeholder={kind === "instruction" ? "z. B. Antworte immer kurz und duze alle. Rechnungen nennst du „Faktura“." : "z. B. Unser wichtigster Kunde ist Meier GmbH, Ansprechperson Frau Schulz."} />
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] text-fg-subtle">{kind === "instruction" ? "Gilt als verbindliche Vorgabe für Claude." : "Claude behandelt das als Notiz, nicht als Befehl."} · {text.length}/2000</span>
              <Button onClick={add} loading={busy} disabled={!text.trim()} icon={<Plus size={15} />}>Hinzufügen</Button>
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
      <PageHeader item={item} title="Gedächtnis & Anweisungen" description="Was Claude in diesem Server immer wissen und beachten soll – für den ganzen Server oder einzelne Kanäle. Alle Mitglieder sehen die Einträge." />
      <Group flush>
        <Pad className="!pb-3">
          <div className="text-[12.5px] font-medium text-fg-muted mb-1.5">Gilt für</div>
          <div className="flex gap-1.5 flex-wrap">
            <Chip active={scope === ""} onClick={() => setScope("")} icon={<ServerIcon size={13} />}>Ganzer Server</Chip>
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
const dayText = (d: number[]) => d.length === 7 ? "Täglich" : (d.length === 5 && d.every((x) => x <= 5)) ? "Mo–Fr" : d.map((x) => DAYS[x - 1]).join(", ");
const nf = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(1).replace(".", ",") + " Mio." : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(".", ",") + " Tsd." : String(n);

export function UsageCard({ guildId }: { guildId?: string }) {
  const [u, setU] = useState<any>(null); const [days, setDays] = useState("30");
  useEffect(() => { setU(null); api(`/me/claude-usage?days=${days}${guildId ? `&guildId=${guildId}` : ""}`).then(setU).catch(() => setU(false)); }, [days, guildId]);
  const max = Math.max(1, ...(u?.byDay ?? []).map((d: any) => d.runs));
  return (
    <Group title={guildId ? "Claude-Nutzung im Server" : "Meine Claude-Nutzung"} action={<Segmented size="sm" value={days} onChange={setDays} options={[{ value: "7", label: "7 Tage" }, { value: "30", label: "30 Tage" }, { value: "90", label: "90 Tage" }]} />}
      description="Zahlen aus den Aufträgen über Claude-Abos. Wie viel dein Abo insgesamt hergibt, steht in deinem Claude-Konto – hier siehst du, ob Limits erreicht wurden." flush>
      {u === null && <Loading />}
      {u === false && <div className="p-4 text-[13px] text-fg-muted">Nutzung konnte nicht geladen werden.</div>}
      {u && (
        <Pad>
          {u.limit?.hits24h > 0 && <div className="mb-3 flex items-center gap-2 text-[12.5px] text-warn rounded-lg bg-warn/10 px-3 py-2"><CircleAlert size={14} />In den letzten 24 Stunden gab es {u.limit.hits24h}× Limit-Fehler{u.limit.lastAt ? ` (zuletzt ${fmtTime(u.limit.lastAt)})` : ""}.</div>}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            {[["Aufträge", u.totals.runs], ["Fehler", u.totals.errors], ["Tokens", nf(u.totals.input_tokens + u.totals.output_tokens)], ["Werkzeuge", u.totals.tool_calls]].map(([l, v]) => (
              <div key={l as string} className="rounded-xl bg-bg-2 border border-[var(--separator)] px-3 py-2.5"><div className="text-[11.5px] text-fg-muted">{l}</div><div className="text-[20px] font-semibold text-fg-strong tabular-nums">{v}</div></div>))}
          </div>
          {u.byDay.length === 0 ? <div className="text-[13px] text-fg-muted">Noch keine Aufträge in diesem Zeitraum.</div> : (
            <div className="flex items-end gap-[3px] h-16" role="img" aria-label="Aufträge pro Tag">
              {u.byDay.map((d: any) => <div key={d.day} title={`${d.day}: ${d.runs} Aufträge, ${nf(d.tokens)} Tokens`} className="flex-1 min-w-[3px] rounded-t bg-claude/70 hover:bg-claude" style={{ height: `${Math.max(6, (d.runs / max) * 100)}%` }} />)}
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
    try { await api(`/guilds/${guild.id}/claude-schedules`, { body: { ...f, tz } }); toast("Aufgabe geplant", { kind: "success" }); setOpen(false); setF(blank); load(); }
    catch (e) { errMsg(e); } finally { setBusy(false); }
  };
  const patch = (s: any, body: any) => api(`/claude-schedules/${s.id}`, { method: "PATCH", body }).then(load).catch(errMsg);
  const del = async (s: any) => { if (await confirmDialog({ title: `„${s.name}“ löschen?`, confirm: "Löschen", danger: true })) api(`/claude-schedules/${s.id}`, { method: "DELETE" }).then(load).catch(errMsg); };
  const run = (s: any) => api(`/claude-schedules/${s.id}/run`, { body: {} }).then(() => toast("Gestartet – Claude antwortet im Kanal", { kind: "success" })).catch(errMsg);
  const toggleDay = (d: number) => setF({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d].sort() });
  const next = (s: any) => s.next_run ? new Date(s.next_run).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : null;
  return (
    <div>
      <PageHeader item={item} title="Geplante Aufgaben" description="Claude erledigt Aufträge nach Zeitplan, zum Beispiel jeden Montag um 9 Uhr. Jede Aufgabe läuft über das Claude-Abo der Person, die sie angelegt hat – nie über fremde Zugänge."
        actions={<Button icon={<Plus size={15} />} onClick={() => setOpen((v) => !v)}>Neue Aufgabe</Button>} />
      {data && !data.hasAbo && (
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-[var(--separator)] bg-bg-2 px-4 py-3 text-[13px] text-fg-muted">
          <Sparkles size={16} className="text-claude shrink-0" /><span className="flex-1">Dein Claude-Abo ist nicht verbunden. Ohne Abo kannst du keine Aufgaben planen.</span>
          <Button size="sm" kind="secondary" onClick={() => useStore.getState().openModal("userSettings", { tab: "claude-abo" })}>Abo verbinden</Button>
        </div>
      )}
      {open && (
        <Group title="Neue Aufgabe" flush>
          <Pad>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
              <Input label="Name" value={f.name} maxLength={80} onChange={(e: any) => setF({ ...f, name: e.target.value })} placeholder="z. B. Montagsbericht" />
              <Select label="Kanal" value={f.channelId} onChange={(e: any) => setF({ ...f, channelId: e.target.value })}>{chans.map((c: Channel) => <option key={c.id} value={c.id}>#{c.name}</option>)}</Select>
            </div>
            <Textarea label="Auftrag an Claude" rows={3} maxLength={4000} value={f.prompt} onChange={(e: any) => setF({ ...f, prompt: e.target.value })} placeholder="Fasse die offenen Aufgaben der Woche zusammen und nenne die drei wichtigsten." />
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-x-4 items-end">
              <div className="mb-3"><div className="text-[12.5px] font-medium text-fg-muted mb-1.5">Wochentage</div>
                <div className="flex gap-1.5 flex-wrap">{DAYS.map((d, i) => <Chip key={d} active={f.days.includes(i + 1)} onClick={() => toggleDay(i + 1)}>{d}</Chip>)}</div></div>
              <Input label="Uhrzeit" hint={tz} type="time" value={f.time} onChange={(e: any) => setF({ ...f, time: e.target.value })} wrapClassName="max-w-[170px]" />
            </div>
            <div className="flex justify-end gap-2"><Button kind="ghost" onClick={() => setOpen(false)}>Abbrechen</Button><Button onClick={create} loading={busy} disabled={!f.name.trim() || !f.prompt.trim() || !f.days.length || !data?.hasAbo}>Aufgabe planen</Button></div>
          </Pad>
        </Group>
      )}
      <Group title={data ? `Aufgaben (${data.schedules.length})` : "Aufgaben"}>
        {data === null && <Loading />}
        {data?.schedules.length === 0 && <EmptyState icon={<CalendarClock size={24} />} title="Noch keine geplanten Aufgaben" text="Lass Claude regelmäßig berichten, aufräumen oder erinnern." action={<Button icon={<Plus size={15} />} onClick={() => setOpen(true)}>Neue Aufgabe</Button>} />}
        {data?.schedules.map((s: any) => (
          <Row key={s.id} label={<span className="inline-flex items-center gap-2 flex-wrap">{s.name}{!s.enabled && <Badge>Pausiert</Badge>}{s.last_status === "skipped" && <Badge tone="warn">Übersprungen</Badge>}{s.last_status === "error" && <Badge tone="danger">Fehler</Badge>}</span>}
            description={<>
              <span className="inline-flex items-center gap-1"><Clock size={11} />{dayText(s.days)} um {s.time}</span> · #{s.channel_name ?? "?"} · von {s.mine ? "dir" : s.owner_name ?? "?"}
              {s.enabled && next(s) && <> · nächster Lauf {next(s)}</>}
              {s.last_error && <span className="block text-warn mt-0.5">{s.last_error}</span>}
              <span className="block text-fg-subtle mt-0.5 line-clamp-2">{s.prompt}</span>
            </>}
            icon={<span className="w-8 h-8 rounded-lg bg-claude/15 text-claude flex items-center justify-center shrink-0"><CalendarClock size={15} /></span>}>
            {s.mine && <IconButton label={`${s.name} jetzt ausführen`} onClick={() => run(s)}><Play size={15} /></IconButton>}
            <IconButton label={s.enabled ? `${s.name} pausieren` : `${s.name} fortsetzen`} onClick={() => patch(s, { enabled: !s.enabled })}>{s.enabled ? <Pause size={15} /> : <Play size={15} />}</IconButton>
            {(s.mine || data.canManage) && <IconButton label={`${s.name} löschen`} tone="danger" onClick={() => del(s)}><Trash2 size={15} /></IconButton>}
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
      <PageHeader item={item} title="Betrieb" description="Zustand deiner Nexus-Installation und die wichtigsten Befehle für Docker und die Datenbank. Nur für den Besitzer." />
      {err && <EmptyState icon={<ServerIcon size={24} />} title="Nur für den Besitzer" text={err} />}
      {!err && !d && <Group><Loading /></Group>}
      {d && <>
        <Group title="Zustand">
          <Row label="Datenbank" description={`${d.db.version} · Name „${d.db.name}“`}><Badge tone="ok"><Database size={11} />{d.db.size}</Badge></Row>
          <Row label="Inhalt" description={`${d.counts.users} Personen · ${d.counts.messages} Nachrichten · ${d.counts.files} Dateien`} />
          <Row label="Laufzeit" description={`Node ${d.runtime.node} · ${d.runtime.platform}`}><span className="text-[13px] text-fg-muted tabular-nums">{up(d.runtime.uptimeSeconds)} · {d.runtime.memoryMb} MB RAM</span></Row>
          <Row label="Registrierung" description="Neue Konten ohne Einladung (Umgebungsvariable REGISTRATION_OPEN)."><Badge tone={d.config.registrationOpen ? "warn" : "ok"}>{d.config.registrationOpen ? "Offen" : "Nur mit Einladung"}</Badge></Row>
          <Row label="Sichere Cookies" description="Nur über HTTPS – für den Betrieb im Internet empfohlen."><Badge tone={d.config.secureCookies ? "ok" : "warn"}>{d.config.secureCookies ? "An" : "Aus"}</Badge></Row>
          <Row label="Upload-Limit" description="Größte erlaubte Datei"><span className="text-[13px] tabular-nums text-fg-muted">{d.config.maxUploadMb} MB</span></Row>
        </Group>
        <Group title="Befehle" description="Passe Dienst- und Ordnernamen an dein docker-compose an. Sichere Datenbank und Dateien regelmäßig – am besten täglich." flush>
          <div className="divide-y divide-[var(--separator)]">
            {d.hints.map((h: any) => (
              <div key={h.title} className="px-4 py-3">
                <div className="text-[13px] font-medium text-fg-strong mb-1.5">{h.title}</div>
                <div className="flex items-center gap-2"><code className="flex-1 min-w-0 bg-bg-0 rounded-lg px-3 py-2 text-[12px] font-mono text-fg break-all">{h.cmd}</code>
                  <IconButton label={`${h.title}: Befehl kopieren`} onClick={() => { navigator.clipboard.writeText(h.cmd); toast("Kopiert"); }}><Copy size={15} /></IconButton></div>
              </div>))}
          </div>
        </Group>
      </>}
    </div>
  );
}
