// Seitenpanel des Chats: Suche (mit Filtern), Angepinnt, Gespeichert, Geplant & Erinnerungen.
import { useEffect, useMemo, useRef, useState } from "react";
import { Pin, Search, X, Bookmark, CalendarClock, Hash, Paperclip, Link2, ImageIcon, BarChart3, Mic, User, Calendar, Trash2, Send, Bell, PinOff, Loader2 } from "lucide-react";
import { useStore, can, P } from "../store";
import { api, fmtTime } from "../api";
import { renderMarkdown } from "../markdown";
import { Avatar, IconButton, Skeleton, toast, EmptyState, confirmDialog } from "../components/ui";
import { Floating } from "./Floating";
import { useChat, loadScheduled, toggleBookmark } from "./chatState";
import { fullDate } from "./util";

export type PanelKind = "search" | "pins" | "saved" | "scheduled";
const TABS: { kind: PanelKind; label: string; icon: React.ReactNode }[] = [
  { kind: "search", label: "Suche", icon: <Search size={14} /> }, { kind: "pins", label: "Angepinnt", icon: <Pin size={14} /> },
  { kind: "saved", label: "Gespeichert", icon: <Bookmark size={14} /> }, { kind: "scheduled", label: "Geplant", icon: <CalendarClock size={14} /> },
];

const HAS: { v: string; label: string; icon: React.ReactNode }[] = [
  { v: "datei", label: "Datei", icon: <Paperclip size={13} /> }, { v: "bild", label: "Bild", icon: <ImageIcon size={13} /> }, { v: "link", label: "Link", icon: <Link2 size={13} /> },
  { v: "umfrage", label: "Umfrage", icon: <BarChart3 size={13} /> }, { v: "sprachnachricht", label: "Sprache", icon: <Mic size={13} /> }, { v: "pin", label: "Angepinnt", icon: <Pin size={13} /> },
];
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Setzt/entfernt einen Operator (z. B. hat:link) im Suchtext. */
export function toggleToken(q: string, key: string, value: string, exclusive = false): string {
  const tok = /\s/.test(value) ? `${key}:"${value}"` : `${key}:${value}`;
  const re = new RegExp(`(?:^|\\s)${key}:(?:"[^"]*"|\\S+)`, "gi");
  const parts = q.match(re)?.map((x) => x.trim()) ?? [];
  if (parts.includes(tok)) return q.replace(re, (m) => (m.trim() === tok ? "" : m)).replace(/\s+/g, " ").trim();
  const base = exclusive ? q.replace(re, "") : q;
  return `${base.trim()} ${tok}`.trim();
}

export function removeToken(q: string, key: string): string {
  return q.replace(new RegExp(`(?:^|\\s)${key}:(?:"[^"]*"|\\S+)`, "gi"), "").replace(/\s+/g, " ").trim();
}

export function ChatPanel({ kind, setKind, query, setQuery, nonce, channel, guild, isDm, onJump, onClose, userNames, channelNames, roles, emojis, listPinned }: {
  kind: PanelKind; setKind: (k: PanelKind) => void; query: string; setQuery: (q: string) => void; nonce: number; channel: any; guild: any; isDm: boolean;
  onJump: (m: any) => void; onClose: () => void; userNames: Record<string, string>; channelNames: Record<string, string>; roles: any; emojis: any[]; listPinned: any[];
}) {
  const perms = channel.permissions ?? 0xffffffff;
  const guildId = channel.guild_id ?? guild?.id;
  const [results, setResults] = useState<any[] | null>(null);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [pins, setPins] = useState<any[] | null>(null);
  const [saved, setSaved] = useState<any[] | null>(null);
  const [reminders, setReminders] = useState<any[] | null>(null);
  const scheduled = useChat((s) => s.scheduled);
  const bookmarks = useChat((s) => s.bookmarks);
  const members = useStore((s) => s.members[guildId ?? ""]);
  const input = useRef<HTMLInputElement>(null);
  const [pop, setPop] = useState<null | { kind: "from" | "has" | "date"; el: HTMLElement }>(null);
  const [lastQ, setLastQ] = useState("");
  const render = (c: string) => renderMarkdown(c || "", { emojis, users: userNames, channels: channelNames, roles });
  const scope = isDm ? `channelId=${channel.id}` : `guildId=${guildId}`;

  const run = async (q: string) => {
    const t = q.trim(); setLastQ(t);
    if (!t) { setResults(null); return; }
    setResults(null); setMore(false);
    try { const r = await api<any[]>(`/search?q=${encodeURIComponent(t)}&${scope}`); setResults(r); setMore(r.length >= 50); }
    catch (e: any) { toast(e.message, { kind: "error" }); setResults([]); }
  };
  const loadMore = async () => {
    if (!results?.length) return; setLoadingMore(true);
    try { const r = await api<any[]>(`/search?q=${encodeURIComponent(lastQ)}&${scope}&before=${results[results.length - 1].id}`); setResults([...results, ...r]); setMore(r.length >= 50); } finally { setLoadingMore(false); }
  };
  // Suche von außen angestoßen (Enter im Kopf-Suchfeld)
  useEffect(() => { if (kind === "search") run(query); }, [kind, nonce]);
  useEffect(() => { if (kind === "pins") setPins(listPinned.length ? listPinned : null); api(`/channels/${channel.id}/messages?pinned=1`).then((r) => setPins([...r].reverse())).catch(() => setPins([])); }, [kind, channel.id, listPinned.length]);
  useEffect(() => { if (kind === "saved") api("/bookmarks").then(setSaved).catch(() => setSaved([])); }, [kind, bookmarks.size]);
  useEffect(() => { if (kind === "scheduled") { loadScheduled(); api("/reminders").then(setReminders).catch(() => setReminders([])); } }, [kind]);
  useEffect(() => { if (kind === "search") input.current?.focus(); }, [kind]);

  const submit = (q = query) => { setQuery(q); run(q); };
  const apply = (fn: (q: string) => string) => { const q = fn(query); setQuery(q); run(q); };

  const title = kind === "search" ? (results ? `${results.length}${more ? "+" : ""} ${results.length === 1 ? "Ergebnis" : "Ergebnisse"}` : lastQ ? "Suche …" : "Suchen")
    : kind === "pins" ? "Angepinnt" : kind === "saved" ? "Gespeichert" : "Geplant";

  const item = (m: any, i: number, extra?: React.ReactNode) => (
    <div key={m.id} style={{ ["--i" as any]: Math.min(i, 12) }} className="relative group/it animate-slide-up">
      <button type="button" onClick={() => onJump(m)} className="w-full text-left surface !rounded-[14px] p-3 hover:bg-bg-hover transition-colors">
        <div className="flex gap-2 items-center text-[13px]">
          <Avatar user={m.author} size={20} /><b className="text-fg-strong font-semibold truncate">{m.author?.display_name}</b>
          <span className="text-fg-subtle text-[11.5px] ml-auto shrink-0" title={fullDate(m.createdAt)}>{fmtTime(m.createdAt)}</span>
        </div>
        {m.channelId !== channel.id && <div className="text-[11.5px] text-fg-subtle mt-0.5 flex items-center gap-1"><Hash size={11} />{channelNames[m.channelId] ?? "anderer Kanal"}</div>}
        <div className="md text-[13.5px] mt-1.5 line-clamp-4 text-fg" dangerouslySetInnerHTML={{ __html: render(m.content || (m.poll ? `📊 ${m.poll.question}` : m.data?.voice ? "🎤 Sprachnachricht" : m.attachments?.length ? `📎 ${m.attachments[0].name}` : "")) }} />
      </button>
      {extra && <div className="absolute top-1.5 right-1.5 opacity-0 group-hover/it:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100 transition-opacity">{extra}</div>}
    </div>
  );

  return (
    <div className="flex flex-col min-h-0 flex-1">
      <div className="h-12 px-3 flex items-center gap-1.5 border-b border-[var(--separator)] shrink-0">
        <div className="font-semibold text-fg-strong text-[14px] truncate flex-1 pl-1" aria-live="polite">{title}</div>
        <IconButton label="Ausblenden" size="sm" onClick={onClose}><X size={16} /></IconButton>
      </div>
      <div className="px-2 pt-2 flex gap-1" role="tablist">
        {TABS.map((t) => (
          <button key={t.kind} type="button" role="tab" aria-selected={kind === t.kind} onClick={() => setKind(t.kind)}
            className={`press flex-1 h-8 rounded-[9px] flex items-center justify-center gap-1.5 text-[12px] font-medium transition-colors min-w-0 ${kind === t.kind ? "bg-bg-active text-fg-strong" : "text-fg-muted hover:bg-bg-hover hover:text-fg"}`}>
            {t.icon}<span className="truncate max-[400px]:hidden">{t.label}</span>
          </button>
        ))}
      </div>

      {kind === "search" && (
        <div className="px-3 pt-2.5 pb-1 space-y-2">
          <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
            <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Text, von:, in:, hat:, vor:, nach: …" aria-label="Suchbegriff mit Filtern"
              className="field !h-9 !pl-8 !pr-8 !text-[13px] !rounded-[10px] w-full" />
            {query && <button type="button" aria-label="Suche leeren" onClick={() => { setQuery(""); setResults(null); setLastQ(""); input.current?.focus(); }} className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-fg-subtle hover:text-fg"><X size={13} /></button>}
          </form>
          <div className="flex flex-wrap gap-1.5">
            {([["from", "Von", <User size={13} />], ["has", "Enthält", <Paperclip size={13} />], ["date", "Datum", <Calendar size={13} />]] as const).map(([k, l, ic]) => (
              <button key={k} type="button" onClick={(e) => setPop(pop?.kind === k ? null : { kind: k, el: e.currentTarget })} aria-expanded={pop?.kind === k}
                className={`press h-7 px-2.5 rounded-full text-[12px] border flex items-center gap-1.5 transition-colors ${pop?.kind === k ? "bg-brand/18 border-brand/60 text-fg-strong" : "bg-bg-2 border-[var(--separator)] text-fg-muted hover:text-fg"}`}>{ic}{l}</button>
            ))}
          </div>
          {pop && (
            <Floating anchor={pop.el} onClose={() => setPop(null)} placement="bottom-start" offset={6}>
              <div className="glass-strong rounded-2xl p-1.5 w-60 max-h-72 overflow-y-auto text-[13px]" role="menu">
                {pop.kind === "has" && HAS.map((h) => (
                  <button key={h.v} type="button" role="menuitem" onClick={() => { apply((q) => toggleToken(q, "hat", h.v)); setPop(null); }} className="w-full h-9 px-2.5 rounded-xl flex items-center gap-2.5 hover:bg-bg-active text-fg"><span className="text-fg-muted">{h.icon}</span>{h.label}</button>
                ))}
                {pop.kind === "date" && ([["Heute", () => isoDay(new Date()), "am"], ["Letzte 7 Tage", () => isoDay(new Date(Date.now() - 7 * 86_400_000)), "nach"], ["Letzte 30 Tage", () => isoDay(new Date(Date.now() - 30 * 86_400_000)), "nach"], ["Dieses Jahr", () => `${new Date().getFullYear()}-01-01`, "nach"]] as const).map(([l, v, k]) => (
                  <button key={l} type="button" role="menuitem" onClick={() => { apply((q) => toggleToken(removeToken(removeToken(q, "am"), "nach"), k, v(), true)); setPop(null); }} className="w-full h-9 px-2.5 rounded-xl flex items-center gap-2.5 hover:bg-bg-active text-fg"><Calendar size={14} className="text-fg-muted" />{l}</button>
                ))}
                {pop.kind === "from" && (isDm ? (useStore.getState().dms.find((d) => d.id === channel.id)?.recipients ?? []) : (members ?? [])).slice(0, 60).map((m: any) => (
                  <button key={m.id} type="button" role="menuitem" onClick={() => { apply((q) => toggleToken(q, "von", m.username ?? m.display_name, true)); setPop(null); }} className="w-full h-9 px-2.5 rounded-xl flex items-center gap-2.5 hover:bg-bg-active text-fg"><Avatar user={m} size={22} /><span className="truncate">{m.nick ?? m.display_name}</span></button>
                ))}
              </div>
            </Floating>
          )}
        </div>
      )}

      <div className="overflow-y-auto flex-1 p-3 space-y-2" data-panel-body>
        {kind === "search" && (results === null && lastQ ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-20 !rounded-[14px]" />)
          : results === null ? <EmptyState icon={<Search size={22} />} title="Alles durchsuchen" text={<>Tippe einen Begriff oder nutze Filter wie <code className="font-mono text-[12px]">von:anna</code>, <code className="font-mono text-[12px]">hat:datei</code>, <code className="font-mono text-[12px]">nach:2026-01-01</code>.</>} />
          : !results.length ? <EmptyState icon={<Search size={22} />} title="Keine Treffer" text="Versuch es mit einem anderen Suchbegriff oder weniger Filtern." />
          : <>{results.map((m, i) => item(m, i))}
            {more && <button type="button" onClick={loadMore} disabled={loadingMore} className="press w-full h-9 rounded-xl text-[13px] text-link hover:bg-bg-hover flex items-center justify-center gap-2">{loadingMore && <Loader2 size={14} className="animate-spin" />}Weitere Treffer laden</button>}</>)}

        {kind === "pins" && (pins === null ? [0, 1].map((i) => <Skeleton key={i} className="h-20 !rounded-[14px]" />)
          : !pins.length ? <EmptyState icon={<Pin size={22} />} title="Noch nichts angepinnt" text="Wichtige Nachrichten kannst du über „Mehr“ an einer Nachricht anpinnen." />
          : pins.map((m, i) => item(m, i, can(perms, P.MANAGE_MESSAGES) ? (
            <IconButton label="Lösen" size="sm" onClick={async () => { await api(`/messages/${m.id}`, { method: "PATCH", body: { pinned: false } }).catch((e) => toast(e.message)); setPins((l) => l?.filter((x) => x.id !== m.id) ?? null); }}><PinOff size={14} /></IconButton>) : undefined)))}

        {kind === "saved" && (saved === null ? [0, 1].map((i) => <Skeleton key={i} className="h-20 !rounded-[14px]" />)
          : !saved.length ? <EmptyState icon={<Bookmark size={22} />} title="Noch nichts gespeichert" text="Speichere Nachrichten über „Mehr“ → „Speichern“. Nur du siehst deine gespeicherten Nachrichten." />
          : saved.map((m, i) => item(m, i, <IconButton label="Aus Gespeichert entfernen" size="sm" onClick={async () => { await toggleBookmark(m.id).catch((e) => toast(e.message)); setSaved((l) => l?.filter((x) => x.id !== m.id) ?? null); }}><X size={14} /></IconButton>)))}

        {kind === "scheduled" && (
          <>
            <div className="section-label px-1">Geplante Nachrichten</div>
            {!scheduled.length ? <div className="text-[13px] text-fg-muted px-1 pb-2">Keine geplanten Nachrichten. Klicke im Eingabefeld auf die Uhr, um eine Nachricht später zu senden.</div>
              : scheduled.map((s: any) => (
                <div key={s.id} className="surface !rounded-[14px] p-3 animate-slide-up">
                  <div className="flex items-center gap-1.5 text-[12px] text-fg-muted"><CalendarClock size={13} className="text-brand" /><span className="font-semibold text-fg-strong tabular-nums">{fmtTime(s.sendAt)}</span>
                    <span className="truncate">· {s.channelType === "dm" || s.channelType === "group_dm" ? "Direktnachricht" : `#${s.channelName}`}</span></div>
                  {s.error && <div className="text-[12px] text-danger mt-1">Fehlgeschlagen: {s.error}</div>}
                  <div className="md text-[13.5px] mt-1.5 line-clamp-3 text-fg" dangerouslySetInnerHTML={{ __html: render(s.content || (s.attachments?.length ? `📎 ${s.attachments[0].name}` : "")) }} />
                  <div className="flex gap-1.5 mt-2">
                    <button type="button" className="press h-7 px-2.5 rounded-full text-[12px] bg-bg-3 hover:bg-bg-active text-fg flex items-center gap-1.5" onClick={() => api(`/scheduled/${s.id}/send`, { body: {} }).then(() => loadScheduled()).catch((e) => toast(e.message))}><Send size={12} />Jetzt senden</button>
                    <button type="button" className="press h-7 px-2.5 rounded-full text-[12px] text-danger hover:bg-danger/12 flex items-center gap-1.5" onClick={async () => { if (await confirmDialog({ title: "Geplante Nachricht löschen?", confirm: "Löschen", danger: true })) api(`/scheduled/${s.id}`, { method: "DELETE" }).then(() => loadScheduled()).catch((e) => toast(e.message)); }}><Trash2 size={12} />Löschen</button>
                  </div>
                </div>
              ))}
            <div className="section-label px-1 pt-2">Erinnerungen</div>
            {reminders === null ? <Skeleton className="h-12 !rounded-[14px]" />
              : !reminders.length ? <div className="text-[13px] text-fg-muted px-1">Keine Erinnerungen. Tippe <code className="font-mono text-[12px]">/remind 30m Anruf</code>.</div>
              : reminders.map((r) => (
                <div key={r.id} className="surface !rounded-[14px] p-3 flex items-center gap-2.5 animate-slide-up">
                  <Bell size={15} className="text-warn shrink-0" />
                  <div className="min-w-0 flex-1"><div className="text-[13.5px] text-fg-strong truncate">{r.text}</div><div className="text-[12px] text-fg-muted tabular-nums">{fmtTime(r.sendAt)}</div></div>
                  <IconButton label="Erinnerung löschen" size="sm" onClick={() => api(`/reminders/${r.id}`, { method: "DELETE" }).then(() => setReminders((l) => l?.filter((x) => x.id !== r.id) ?? null))}><Trash2 size={14} /></IconButton>
                </div>
              ))}
          </>
        )}
      </div>
    </div>
  );
}
