// Dialoge und Popover des Chats: Umfrage erstellen, Später senden, Weiterleiten, Bearbeitungsverlauf, Benachrichtigungen.
import { t as tr, getLocale } from "../i18n";
import { useEffect, useMemo, useState } from "react";
import { BarChart3, X, Forward, History, Hash, Bell, BellOff, AtSign, Clock, Check, CalendarClock } from "lucide-react";
import { useStore } from "../store";
import { api } from "../api";
import { Modal, Button, Input, Switch, IconButton, Avatar, toast, EmptyState, Skeleton } from "../components/ui";
import { renderMarkdown } from "../markdown";
import { fullDate } from "./util";
import { useChat, setNotify, describeUntil, levelFor, type NotifyLevel } from "./chatState";
import { playUi } from "../design/sounds";

const pad = (n: number) => String(n).padStart(2, "0");
/** Date → Wert für <input type="datetime-local"> (lokale Zeit) */
export const toLocalInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

// ---------------------------------------------------------------- Umfrage
const DURATIONS: { label: string; ms: number | null }[] = [
  { label: tr("chatChatDialogs.unbegrenzt"), ms: null }, { label: tr("chatChatDialogs.1_stunde"), ms: 3_600_000 }, { label: tr("chatChatDialogs.24_stunden"), ms: 86_400_000 }, { label: tr("chatChatDialogs.3_tage"), ms: 3 * 86_400_000 }, { label: tr("chatChatDialogs.1_woche"), ms: 7 * 86_400_000 },
];
export function PollDialog({ channel, onClose }: { channel: any; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [opts, setOpts] = useState(["", ""]);
  const [multi, setMulti] = useState(false);
  const [dur, setDur] = useState<number | null>(86_400_000);
  const [busy, setBusy] = useState(false);
  const setOpt = (i: number, v: string) => { const n = [...opts]; n[i] = v; if (i === opts.length - 1 && v && n.length < 10) n.push(""); setOpts(n); };
  const valid = q.trim() && opts.filter((o) => o.trim()).length >= 2;
  const go = async () => {
    if (!valid) return; setBusy(true);
    try {
      await api(`/channels/${channel.id}/messages`, { body: { content: "", poll: { question: q.trim(), options: opts.map((o) => o.trim()).filter(Boolean), multi, endsAt: dur ? new Date(Date.now() + dur).toISOString() : null } } });
      playUi("send"); onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); setBusy(false); }
  };
  return (
    <Modal title={tr("chatChatDialogs.umfrage_erstellen")} subtitle={`in #${channel.name}`} icon={<BarChart3 size={18} />} onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={go} loading={busy} disabled={!valid}>{tr("chatChatDialogs.posten")}</Button></>}>
      <Input label={tr("chatChatDialogs.frage")} value={q} maxLength={300} onChange={(e: any) => setQ(e.target.value)} placeholder="Wann treffen wir uns?" autoFocus />
      <div className="section-label mb-1.5">{tr("chatChatDialogs.antworten")}</div>
      {opts.map((o, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <span className="w-5 text-[12px] text-fg-subtle tabular-nums text-right mb-3">{i + 1}.</span>
          <Input value={o} maxLength={55} placeholder={`Antwort ${i + 1}`} aria-label={`Antwort ${i + 1}`} onChange={(e: any) => setOpt(i, e.target.value)} wrapClassName="flex-1" />
          {opts.length > 2 && o && <IconButton label={tr("chatChatDialogs.antwort_entfernen")} size="sm" className="mb-3 max-md:!w-11 max-md:!h-11" onClick={() => setOpts(opts.filter((_, j) => j !== i))}><X size={13} /></IconButton>}
        </div>
      ))}
      <div className="section-label mb-1.5 mt-1">{tr("chatChatDialogs.dauer")}</div>
      <div className="flex flex-wrap gap-1.5 mb-3">
        {DURATIONS.map((d) => (
          <button key={d.label} type="button" onClick={() => setDur(d.ms)} aria-pressed={dur === d.ms}
            className={`press h-8 px-3 rounded-full text-[13px] border transition-colors ${dur === d.ms ? "bg-brand/18 border-brand/60 text-fg-strong font-medium" : "bg-bg-2 border-[var(--separator)] text-fg-muted hover:text-fg"}`}>{d.label}</button>
        ))}
      </div>
      <div className="surface flex items-center justify-between px-4 py-2.5"><span className="text-[13.5px] text-fg-strong">{tr("chatChatDialogs.mehrere_antworten_erlauben")}</span><Switch checked={multi} onChange={setMulti} label={tr("chatChatDialogs.mehrere_antworten_erlauben")} /></div>
    </Modal>
  );
}

// ---------------------------------------------------------------- Später senden
export function nextMorning(base = new Date()) { const d = new Date(base); d.setDate(d.getDate() + (d.getHours() >= 9 ? 1 : 0)); d.setHours(9, 0, 0, 0); return d; }
export function ScheduleMenu({ onPick, onClose }: { onPick: (d: Date) => void; onClose: () => void }) {
  const now = new Date();
  const presets = useMemo(() => {
    const plus = (h: number) => new Date(Date.now() + h * 3_600_000);
    const tom = new Date(); tom.setDate(tom.getDate() + 1); tom.setHours(9, 0, 0, 0);
    const mon = new Date(); mon.setDate(mon.getDate() + ((8 - mon.getDay()) % 7 || 7)); mon.setHours(9, 0, 0, 0);
    return [{ label: tr("chatChatDialogs.in_1_stunde"), d: plus(1) }, { label: tr("chatChatDialogs.in_3_stunden"), d: plus(3) }, { label: tr("chatChatDialogs.morgen_frueh"), d: tom }, { label: tr("chatChatDialogs.montag_frueh"), d: mon }];
  }, []);
  const [custom, setCustom] = useState(toLocalInput(new Date(now.getTime() + 3_600_000)));
  const fmt = (d: Date) => d.toLocaleString(getLocale(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const ok = new Date(custom).getTime() > Date.now() + 20_000;
  return (
    <div className="glass-strong rounded-2xl p-2 w-[300px] text-[13.5px]" role="menu" aria-label={tr("chatChatDialogs.spaeter_senden")}>
      <div className="section-label px-2.5 pt-1 pb-1.5 flex items-center gap-1.5"><CalendarClock size={13} />{tr("chatChatDialogs.nachricht_planen")}</div>
      {presets.map((p) => (
        <button key={p.label} type="button" role="menuitem" onClick={() => { onPick(p.d); onClose(); }}
          className="w-full h-9 px-2.5 rounded-xl flex items-center justify-between hover:bg-bg-active text-fg hover:text-fg-strong transition-colors"><span>{p.label}</span><span className="text-[12px] text-fg-subtle">{fmt(p.d)}</span></button>
      ))}
      <div className="h-px bg-[var(--separator)] my-1.5 mx-2" />
      <div className="px-2 pb-1">
        <label className="text-[12px] text-fg-muted">{tr("chatChatDialogs.eigener_zeitpunkt")}</label>
        <div className="flex gap-2 mt-1">
          <input type="datetime-local" value={custom} min={toLocalInput(new Date())} onChange={(e) => setCustom(e.target.value)} aria-label={tr("chatChatDialogs.zeitpunkt")} className="field !h-9 !text-[13px] flex-1 min-w-0" />
          <Button size="sm" disabled={!ok} onClick={() => { onPick(new Date(custom)); onClose(); }}>{tr("chatChatDialogs.planen")}</Button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Weiterleiten
export function ForwardDialog({ m, onClose }: { m: any; onClose: () => void }) {
  const guilds = useStore((s) => s.guilds);
  const dms = useStore((s) => s.dms);
  const me = useStore((s) => s.me);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const targets = useMemo(() => {
    const t: { id: string; name: string; sub: string; dm?: any }[] = [];
    for (const g of guilds) for (const c of g.channels) if (["text", "announcement", "claude"].includes(c.type) && !c.data?.archived) t.push({ id: c.id, name: c.name, sub: g.name });
    for (const d of dms) t.push({ id: d.id, name: d.type === "group_dm" ? d.name || d.recipients?.map((r: any) => r.display_name).join(", ") || tr("chatChatDialogs.gruppe") : d.recipients?.[0]?.display_name ?? tr("chatChatDialogs.direktnachricht"), sub: tr("chatChatDialogs.direktnachricht"), dm: d.recipients?.[0] });
    const ql = q.trim().toLowerCase();
    return t.filter((x) => !ql || x.name.toLowerCase().includes(ql) || x.sub.toLowerCase().includes(ql)).slice(0, 40);
  }, [guilds, dms, q]);
  void me;
  const go = async () => {
    if (!sel) return; setBusy(true);
    try { await api(`/messages/${m.id}/forward`, { body: { channelId: sel, comment } }); playUi("send"); toast(tr("chatChatDialogs.nachricht_weitergeleitet"), { kind: "success" }); onClose(); }
    catch (e: any) { toast(e.message, { kind: "error" }); setBusy(false); }
  };
  return (
    <Modal title={tr("chatChatDialogs.nachricht_weiterleiten")} subtitle={tr("chatChatDialogs.waehle_einen_kanal_oder_eine")} icon={<Forward size={18} />} onClose={onClose} size="md"
      footer={<><Button kind="secondary" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={go} loading={busy} disabled={!sel}>{tr("chatChatDialogs.weiterleiten")}</Button></>}>
      <div className="surface !rounded-xl px-3 py-2 mb-3 text-[13px] max-h-24 overflow-hidden relative" style={{ boxShadow: "inset 3px 0 0 var(--brand)" }}>
        <div className="text-fg-muted text-[12px] mb-0.5">{m.author?.display_name}</div>
        <div className="md line-clamp-3" dangerouslySetInnerHTML={{ __html: renderMarkdown(m.content || (m.attachments?.length ? "📎 Anhang" : "")) }} />
      </div>
      <Input value={q} onChange={(e: any) => setQ(e.target.value)} placeholder={tr("chatChatDialogs.kanal_oder_person_suchen")} aria-label={tr("chatChatDialogs.ziel_suchen")} autoFocus />
      <div className="max-h-56 overflow-y-auto -mx-1 mb-3" role="listbox" aria-label={tr("chatChatDialogs.ziele")}>
        {targets.length === 0 && <div className="text-center text-fg-muted text-[13px] py-6">{tr("chatChatDialogs.nichts_gefunden")}</div>}
        {targets.map((t) => (
          <button key={t.id} type="button" role="option" aria-selected={sel === t.id} onClick={() => setSel(t.id)}
            className={`w-full flex items-center gap-2.5 px-2.5 h-10 rounded-xl text-left transition-colors ${sel === t.id ? "bg-brand/16 text-fg-strong" : "hover:bg-bg-hover text-fg"}`}>
            {t.dm ? <Avatar user={t.dm} size={24} /> : <Hash size={16} className="text-fg-muted shrink-0" />}
            <span className="font-medium truncate">{t.name}</span><span className="text-[12px] text-fg-subtle truncate ml-auto">{t.sub}</span>
            {sel === t.id && <Check size={15} className="text-brand shrink-0" />}
          </button>
        ))}
      </div>
      <Input value={comment} onChange={(e: any) => setComment(e.target.value)} placeholder={tr("chatChatDialogs.kommentar_hinzufuegen_optional")} aria-label={tr("chatChatDialogs.kommentar")} maxLength={2000} />
    </Modal>
  );
}

// ---------------------------------------------------------------- Bearbeitungsverlauf
export function HistoryDialog({ m, onClose }: { m: any; onClose: () => void }) {
  const [list, setList] = useState<{ content: string; at: string }[] | null>(null);
  useEffect(() => { api(`/messages/${m.id}/edits`).then(setList).catch((e) => { toast(e.message); onClose(); }); }, [m.id]);
  return (
    <Modal title={tr("chatChatDialogs.bearbeitungsverlauf")} subtitle={tr("chatChatDialogs.nachricht_von_display_name", { display_name: m.author?.display_name })} icon={<History size={18} />} onClose={onClose} size="md">
      {!list ? <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-16 !rounded-xl" />)}</div>
        : list.length <= 1 ? <EmptyState icon={<History size={22} />} title={tr("chatChatDialogs.keine_frueheren_versionen")} text={tr("chatChatDialogs.diese_nachricht_wurde_noch_nicht")} />
        : <ol className="space-y-2">
          {list.map((v, i) => (
            <li key={i} className="surface !rounded-xl px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-[12px] text-fg-muted mb-1">
                <span className={`font-semibold ${i === 0 ? "text-ok" : ""}`}>{i === 0 ? tr("chatChatDialogs.aktuell") : `Version ${list.length - i}`}</span><span className="tabular-nums">{fullDate(v.at)}</span>
              </div>
              <div className="md text-[14px] break-words" dangerouslySetInnerHTML={{ __html: renderMarkdown(v.content) }} />
            </li>
          ))}
        </ol>}
    </Modal>
  );
}

// ---------------------------------------------------------------- Benachrichtigungen pro Kanal/Server
const UNTIL: { label: string; ms: number | null }[] = [
  { label: tr("chatChatDialogs.15_minuten"), ms: 15 * 60_000 }, { label: tr("chatChatDialogs.1_stunde"), ms: 3_600_000 }, { label: tr("chatChatDialogs.8_stunden"), ms: 8 * 3_600_000 }, { label: tr("chatChatDialogs.24_stunden"), ms: 86_400_000 }, { label: tr("chatChatDialogs.bis_ich_es_aendere"), ms: null },
];
export function NotifyMenu({ channelId, guildId, guildName, channelName, onClose }: { channelId: string; guildId: string | null; guildName?: string; channelName: string; onClose: () => void }) {
  const prefs = useChat((s) => s.notify);
  const [scope, setScope] = useState<"channel" | "guild">("channel");
  const [pending, setPending] = useState<NotifyLevel | null>(null);
  const target = scope === "channel" ? channelId : guildId!;
  const cur = prefs[target];
  const active = cur && (!cur.until || new Date(cur.until).getTime() > Date.now()) ? cur : null;
  const level: NotifyLevel = active?.level ?? "all";
  const apply = async (l: NotifyLevel, ms: number | null = null) => {
    try { await setNotify(target, l, ms ? new Date(Date.now() + ms).toISOString() : null); setPending(null); if (l !== "all") playUi("mute"); else playUi("unmute"); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const choose = (l: NotifyLevel) => { if (l === "none" || l === "mentions") setPending(l); else apply("all"); };
  const eff = levelFor(channelId, guildId);
  const Row = ({ l, icon, title, desc }: { l: NotifyLevel; icon: React.ReactNode; title: string; desc: string }) => (
    <button type="button" role="menuitemradio" aria-checked={level === l} onClick={() => choose(l)}
      className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${level === l ? "bg-brand/14" : "hover:bg-bg-active"}`}>
      <span className="mt-0.5 text-fg-muted">{icon}</span>
      <span className="min-w-0 flex-1"><span className="block font-medium text-fg-strong">{title}</span><span className="block text-[12px] text-fg-muted">{desc}</span></span>
      {level === l && <Check size={15} className="text-brand mt-1 shrink-0" />}
    </button>
  );
  return (
    <div className="glass-strong rounded-2xl p-2 w-[320px] text-[13.5px]" role="menu" aria-label={tr("chatChatDialogs.benachrichtigungen")}>
      {guildId && (
        <div className="flex p-0.5 mb-1.5 rounded-[10px] bg-bg-3 border border-[var(--separator)]">
          {([["channel", `# ${channelName}`], ["guild", guildName ?? "Server"]] as const).map(([v, l]) => (
            <button key={v} type="button" onClick={() => { setScope(v); setPending(null); }} className={`flex-1 h-7 rounded-lg text-[12.5px] truncate px-2 transition-colors ${scope === v ? "bg-bg-active text-fg-strong font-semibold" : "text-fg-muted"}`}>{l}</button>
          ))}
        </div>
      )}
      {pending ? (
        <div>
          <div className="px-2.5 pt-1 pb-1.5 text-[12.5px] text-fg-muted">{pending === "none" ? tr("chatChatDialogs.stummschalten_fuer") : tr("chatChatDialogs.nur_erwaehnungen_fuer")}</div>
          {UNTIL.map((u) => <button key={u.label} type="button" role="menuitem" onClick={() => apply(pending, u.ms)} className="w-full h-9 px-2.5 rounded-xl text-left hover:bg-bg-active text-fg hover:text-fg-strong flex items-center gap-2"><Clock size={14} className="text-fg-muted" />{u.label}</button>)}
          <button type="button" className="w-full h-8 px-2.5 text-left text-[12.5px] text-link hover:underline" onClick={() => setPending(null)}>{tr("chatChatDialogs.zurueck")}</button>
        </div>
      ) : (
        <>
          <Row l="all" icon={<Bell size={16} />} title={tr("chatChatDialogs.alle_nachrichten")} desc={tr("chatChatDialogs.ton_und_hinweis_bei_jeder")} />
          <Row l="mentions" icon={<AtSign size={16} />} title={tr("chatChatDialogs.nur_erwaehnungen")} desc={tr("chatChatDialogs.du_rolle_und_everyone")} />
          <Row l="none" icon={<BellOff size={16} />} title={tr("chatChatDialogs.stumm")} desc={tr("chatChatDialogs.keine_toene_kein_hinweis_badge")} />
          {active && active.level !== "all" && <div className="px-2.5 pt-1.5 pb-1 text-[12px] text-fg-subtle">{active.level === "none" ? tr("chatChatDialogs.stumm") : tr("chatChatDialogs.nur_erwaehnungen")} {describeUntil(active.until)}</div>}
          {scope === "channel" && eff !== "all" && !active && <div className="px-2.5 pt-1.5 pb-1 text-[12px] text-fg-subtle">{tr("chatChatDialogs.gilt_durch_die_server_einstellung")}</div>}
        </>
      )}
    </div>
  );
}
