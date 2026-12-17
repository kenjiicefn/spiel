// Chat-Ansicht: Kopfzeile, Nachrichtenliste (Tages-Trenner, „Neu“-Trenner, Gruppierung), Composer, Suche & Pins.
import { t as tr } from "../i18n";
import { announce } from "../a11y/announce";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Hash, Pin, Users, Search, MessagesSquare, Sparkles, ArrowLeft, Phone, ArrowDown, UploadCloud, Lock, Archive, Bookmark, Bell, BellOff, AtSign, CheckCheck, ArrowUp } from "lucide-react";
import { useStore, can, P, type Channel } from "../store";
import { api } from "../api";
import { Avatar, IconButton, Kbd, Skeleton, toast, Spinner } from "../components/ui";
import { motion, AnimatePresence, spring, tween, DUR } from "../design/motion";
import { startDmCall } from "../call/calls";
import { CHANNEL_ICON } from "../components/Sidebar";
import { MessageItem } from "../chat/MessageItem";
import { Composer } from "../chat/Composer";
import { dayKey, dayLabel, shouldGroup } from "../chat/util";
import { NewChatButton, isClaudeChat } from "../chat/ClaudeAbo";
import { ChatPanel, type PanelKind } from "../chat/ChatPanel";
import { Floating } from "../chat/Floating";
import { NotifyMenu } from "../chat/ChatDialogs";
import { AssistMenu } from "../modules/assist/AssistMenu";
import { useChat, bindChatSocket, levelFor } from "../chat/chatState";

// Für Rückwärtskompatibilität (andere Ansichten importierten diese früher von hier)
export { EmojiPicker, EmojiGlyph } from "../chat/EmojiPicker";

// ---------------------------------------------------------------- Ungelesen-Schnappschuss
// select() löscht unread[cid] beim Öffnen; wir merken uns die Zahl davor für den „Neu“-Trenner.
const lastUnread: Record<string, number> = {};
let prevUnread = useStore.getState().unread;
useStore.subscribe((s) => {
  if (s.unread === prevUnread) return;
  for (const [cid, u] of Object.entries(prevUnread)) if (!s.unread[cid] && u.count > 0) lastUnread[cid] = u.count;
  prevUnread = s.unread;
});

export default function ChatView({ channel, parent, onBack, openThread, compact }: { channel: Channel; parent?: Channel; onBack?: () => void; openThread?: (c: any) => void; compact?: boolean }) {
  const list = useStore((s) => s.messages[channel.id]);
  const hasMore = useStore((s) => s.hasMore[channel.id]);
  const me = useStore((s) => s.me);
  const guilds = useStore((s) => s.guilds);
  const guildId = useStore((s) => s.guildId);
  const typing = useStore((s) => s.typing[channel.id]);
  const members = useStore((s) => s.members[guildId ?? ""]);
  const memberListOpen = useStore((s) => s.memberListOpen);
  const superBurst = useStore((s) => s.superBurst);
  const allEmojis = useStore((s) => s.allEmojis);
  const dms = useStore((s) => s.dms);
  const { loadMessages, setState, openModal } = useStore.getState();

  const guild = guilds.find((g) => g.id === (channel.guild_id ?? guildId));
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const atBottom = useRef(true);
  const stickUntil = useRef(0); // nach eigenem Senden/Kanalwechsel kurz am Ende „kleben“ (Bilder laden nach)
  const [showJump, setShowJump] = useState(false);
  const [newCount, setNewCount] = useState(0);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [search, setSearch] = useState("");
  const [panel, setPanel] = useState<null | { kind: PanelKind }>(null);
  const [searchNonce, setSearchNonce] = useState(0);
  const [notifyAnchor, setNotifyAnchor] = useState<HTMLElement | null>(null);
  const [markerAbove, setMarkerAbove] = useState(false);
  // Bildschirmleser: neue Nachrichten anderer in der offenen Unterhaltung vorlesen (aria-live polite)
  const lastAnnounced = useRef<string | null | undefined>(undefined);
  useEffect(() => { lastAnnounced.current = undefined; }, [channel.id]);
  useEffect(() => {
    if (!list) return;
    const m = list[list.length - 1];
    if (lastAnnounced.current === undefined) { lastAnnounced.current = m?.id ?? null; return; } // erster Ladevorgang: nichts vorlesen
    if (!m || lastAnnounced.current === m.id) return;
    lastAnnounced.current = m.id;
    if (m.author?.id === me.id) return;
    announce(tr("a11y.newMessageFrom", { name: m.author?.display_name ?? m.author?.name ?? "?" }));
  }, [list, me.id]);
  const notifyPrefs = useChat((s) => s.notify);
  const panelRequest = useChat((s) => s.panelRequest);
  const pendingJump = useChat((s) => s.pendingJump);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [drag, setDrag] = useState(0);
  const [newMarker, setNewMarker] = useState<string | null>(null);

  const perms = channel.permissions ?? parent?.permissions ?? 0xffffffff;
  const isDm = !channel.guild_id;
  const dm = dms.find((d) => d.id === channel.id);
  const userNames = useMemo(() => Object.fromEntries((members ?? []).map((m: any) => [m.id, m.nick ?? m.display_name])), [members]);
  const channelNames = useMemo(() => Object.fromEntries((guild?.channels ?? []).map((c) => [c.id, c.name])), [guild]);
  const title = isDm ? (dm?.type === "group_dm" ? dm.name || dm.recipients?.map((r: any) => r.display_name).join(", ") : dm?.recipients?.[0]?.display_name) : channel.name;
  const Icon = CHANNEL_ICON[channel.type] ?? Hash;
  const canWrite = !(channel.type === "announcement" && !can(perms, P.MANAGE_MESSAGES)) && !channel.data?.archived;
  const canDrop = canWrite && can(perms, P.ATTACH_FILES);
  const lvl = (void notifyPrefs, levelFor(channel.id, channel.guild_id));
  const roleMap = useMemo(() => Object.fromEntries((guild?.roles ?? []).filter((r: any) => !r.is_everyone).map((r: any) => [r.id, { name: r.name, color: r.color }])), [guild?.roles]);

  // ---------------------------------------------------------------- Laden & Kanalwechsel
  const seen = useRef(new Set<string>());
  const firstId = useRef<string | null>(null);
  const prevHeight = useRef(0);
  const initialDone = useRef(false);
  const pendingUnread = useRef(0);
  const counted = useRef(new Set<string>());
  useLayoutEffect(() => {
    if (!list) loadMessages(channel.id);
    setPanel(null); setEditingId(null); setFiles([]); setNewCount(0); setShowJump(false);
    initialDone.current = false; seen.current = new Set(); atBottom.current = true;
    pendingUnread.current = lastUnread[channel.id] ?? 0; delete lastUnread[channel.id];
    setNewMarker(null); setMarkerAbove(false);
  }, [channel.id]);
  useEffect(() => { bindChatSocket(); }, []);

  // Erste Darstellung: „Neu“-Trenner bestimmen, dann zum Trenner bzw. ans Ende springen
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!list || !el || initialDone.current) return;
    initialDone.current = true;
    for (const m of list) seen.current.add(m.id);
    firstId.current = list[0]?.id ?? null;
    let marker: string | null = null;
    let n = pendingUnread.current; pendingUnread.current = 0;
    for (let i = list.length - 1; i >= 0 && n > 0; i--) if (list[i].author?.id !== me.id) { n--; if (n === 0) marker = list[i].id; }
    if (marker) setNewMarker(marker);
    requestAnimationFrame(() => {
      const target = marker ? el.querySelector<HTMLElement>(`[data-new-divider]`) : null;
      if (target && target.offsetTop > el.clientHeight * 0.4) el.scrollTop = target.offsetTop - el.clientHeight * 0.3;
      else { el.scrollTop = el.scrollHeight; stickUntil.current = Date.now() + 1200; }
      onScroll();
    });
  }, [list, channel.id]);

  // Neue Nachrichten / ältere geladen
  const lastId = list?.[list.length - 1]?.id;
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!list || !el || !initialDone.current) return;
    if (list[0]?.id !== firstId.current && prevHeight.current) {
      // Historie oben angefügt → Position halten
      el.scrollTop += el.scrollHeight - prevHeight.current;
      prevHeight.current = 0;
    }
    firstId.current = list[0]?.id ?? null;
    const last = list[list.length - 1];
    if (last && !seen.current.has(last.id)) {
      const mine = last.author?.id === me.id;
      if (atBottom.current || mine) { stickUntil.current = Date.now() + 1500; atBottom.current = true; requestAnimationFrame(() => el.scrollTo({ top: el.scrollHeight, behavior: "smooth" })); }
      else {
        const add = list.filter((m) => !seen.current.has(m.id) && !counted.current.has(m.id) && m.author?.id !== me.id);
        add.forEach((m) => counted.current.add(m.id));
        setNewCount((c) => c + add.length);
      }
      if (!mine && document.hidden && !newMarker) setNewMarker(last.id);
    }
    const t = setTimeout(() => { for (const m of list) seen.current.add(m.id); }, 600);
    return () => clearTimeout(t);
  }, [lastId, list?.[0]?.id]);

  // Bilder laden nach → unten bleiben
  useEffect(() => {
    const el = scroller.current, c = content.current;
    if (!el || !c) return;
    const ro = new ResizeObserver(() => { if (atBottom.current || Date.now() < stickUntil.current) el.scrollTop = el.scrollHeight; });
    ro.observe(c); ro.observe(el);
    return () => ro.disconnect();
  }, [channel.id]);

  const onScroll = () => {
    const el = scroller.current; if (!el) return;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    atBottom.current = dist < 80 || Date.now() < stickUntil.current;
    setShowJump(dist > 400);
    const div = el.querySelector<HTMLElement>("[data-new-divider]");
    setMarkerAbove(!!div && div.offsetTop + div.offsetHeight < el.scrollTop + 8);
    if (atBottom.current) setNewCount(0);
    if (el.scrollTop < 200 && hasMore && list?.length && !loadingOlder) {
      setLoadingOlder(true);
      prevHeight.current = el.scrollHeight;
      loadMessages(channel.id, list[0].id).finally(() => setLoadingOlder(false));
    }
  };
  const toBottom = () => { const el = scroller.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }); setNewCount(0); };

  // ---------------------------------------------------------------- Springen zu einer Nachricht
  const jumpTo = useCallback(async (id: string) => {
    const find = () => scroller.current?.querySelector<HTMLElement>(`[data-mid="${id}"]`);
    let el = find();
    for (let i = 0; !el && i < 6 && useStore.getState().hasMore[channel.id]; i++) {
      const l = useStore.getState().messages[channel.id];
      if (!l?.length) break;
      prevHeight.current = scroller.current?.scrollHeight ?? 0;
      await loadMessages(channel.id, l[0].id);
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      el = find();
    }
    if (!el) { toast(tr("chatView.diese_nachricht_wurde_nicht_gefunden")); return; }
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlight(id);
    setTimeout(() => setHighlight((h) => (h === id ? null : h)), 1800);
  }, [channel.id]);

  // ---------------------------------------------------------------- Suche, Pins, Gespeichert, Geplant
  const doSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!search.trim()) return setPanel(null);
    setPanel({ kind: "search" }); setSearchNonce((n) => n + 1);
  };
  const togglePanel = (kind: PanelKind) => setPanel((p) => (p?.kind === kind ? null : { kind }));
  const openResult = (m: any) => {
    if (m.channelId === channel.id) return jumpTo(m.id);
    const g = guilds.find((x) => x.channels.some((c) => c.id === m.channelId));
    useChat.setState({ pendingJump: { channelId: m.channelId, messageId: m.id } });
    useStore.getState().select(g?.id ?? null, m.channelId);
  };
  // Solange das Seitenpanel offen ist, wird die Mitgliederliste eingeklappt (mehr Platz für Nachrichten)
  const memberWas = useRef<boolean | null>(null);
  useEffect(() => {
    if (compact) return;
    if (panel && memberWas.current === null) { memberWas.current = useStore.getState().memberListOpen; if (memberWas.current) setState({ memberListOpen: false }); }
    if (!panel && memberWas.current !== null) { if (memberWas.current) setState({ memberListOpen: true }); memberWas.current = null; }
  }, [!!panel]);
  useEffect(() => () => { if (memberWas.current) useStore.getState().setState({ memberListOpen: true }); }, []);
  // Panel von außen (Slash-Befehle) öffnen
  useEffect(() => {
    if (!panelRequest || compact) return;
    useChat.setState({ panelRequest: null });
    if (panelRequest.q !== undefined) setSearch(panelRequest.q);
    setPanel({ kind: panelRequest.kind });
    if (panelRequest.kind === "search" && panelRequest.q) setSearchNonce((n) => n + 1);
  }, [panelRequest]);
  // Sprung zu einer Nachricht in einem anderen Kanal (aus Suche/Gespeichert/Erinnerung)
  useEffect(() => {
    if (!pendingJump || pendingJump.channelId !== channel.id || !list || !initialDone.current) return;
    useChat.setState({ pendingJump: null });
    setTimeout(() => jumpTo(pendingJump.messageId), 150);
  }, [pendingJump, channel.id, !!list]);
  useEffect(() => {
    if (compact) return;
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "f") { e.preventDefault(); searchRef.current?.focus(); searchRef.current?.select(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [compact]);
  // ---------------------------------------------------------------- Tippen
  const [, force] = useState(0);
  useEffect(() => { const t = setInterval(() => force((x) => x + 1), 2000); return () => clearInterval(t); }, []);
  const typers = Object.entries(typing ?? {}).filter(([, t]) => Date.now() - t < 6000)
    .map(([u]) => (u === "claude" ? "Claude" : userNames[u] ?? dm?.recipients?.find((r: any) => r.id === u)?.display_name ?? tr("callLobby.jemand")));

  const editLast = () => {
    const mine = [...(list ?? [])].reverse().find((x) => x.author?.id === me.id && !x.poll && x.kind === "default");
    if (mine) { setEditingId(mine.id); requestAnimationFrame(() => scroller.current?.querySelector(`[data-mid="${mine.id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" })); }
  };

  // ---------------------------------------------------------------- Gruppieren nach Tagen
  const firstSeenIdx = list ? list.findIndex((m) => seen.current.has(m.id)) : -1;
  const sections = useMemo(() => {
    const out: { key: string; label: string; items: { m: any; grouped: boolean; isNew: boolean; fresh: boolean }[] }[] = [];
    (list ?? []).forEach((m, i) => {
      const k = dayKey(m.createdAt);
      let sec = out[out.length - 1];
      if (!sec || sec.key !== k) { sec = { key: k, label: dayLabel(m.createdAt), items: [] }; out.push(sec); }
      const isNew = m.id === newMarker;
      const fresh = initialDone.current && !seen.current.has(m.id) && i > firstSeenIdx && firstSeenIdx >= 0;
      sec.items.push({ m, grouped: !isNew && shouldGroup(list![i - 1], m), isNew, fresh });
    });
    return out;
  }, [list, newMarker]);

  // ---------------------------------------------------------------- Drag & Drop
  const onDragEnter = (e: React.DragEvent) => { if (!canDrop || !e.dataTransfer.types.includes("Files")) return; e.preventDefault(); setDrag((d) => d + 1); };
  const onDragLeave = (e: React.DragEvent) => { if (!canDrop) return; e.preventDefault(); setDrag((d) => Math.max(0, d - 1)); };
  const onDrop = (e: React.DragEvent) => { if (!canDrop) return; e.preventDefault(); setDrag(0); const fs = [...e.dataTransfer.files]; if (fs.length) setFiles([...files, ...fs]); };

  const onContentClick = (e: React.MouseEvent) => {
    const ref = (e.target as HTMLElement).closest?.(".channel-ref") as HTMLElement | null;
    if (ref?.dataset.channel) { const g = guilds.find((x) => x.channels.some((c) => c.id === ref.dataset.channel)); if (g) useStore.getState().select(g.id, ref.dataset.channel); }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 chat-bg relative" onDragEnter={onDragEnter} onDragOver={(e) => canDrop && e.preventDefault()} onDragLeave={onDragLeave} onDrop={onDrop}>
      {!compact && (
        <header className="h-14 px-4 flex items-center gap-2.5 shrink-0 border-b border-[var(--separator)]">
          {onBack && <IconButton label={tr("chatView.zurueck_zum_kanal")} onClick={onBack}><ArrowLeft size={18} /></IconButton>}
          {isDm ? <Avatar user={dm?.recipients?.[0]} size={30} status={useStore.getState().presence[dm?.recipients?.[0]?.id]} />
            : <span className={`w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 ${channel.type === "claude" ? "text-claude bg-claude/15" : "text-fg-muted bg-bg-3"}`}><Icon size={17} /></span>}
          <div className="min-w-0 flex-1 flex flex-col justify-center">
            <div className="flex items-center gap-1.5 min-w-0 leading-tight">
              {parent && <><button className="text-fg-muted hover:text-fg truncate text-[14px]" onClick={onBack}>{parent.name}</button><span className="text-fg-subtle">›</span></>}
              <span className="font-semibold text-fg-strong truncate text-[15px] tracking-tight" style={{ fontFamily: "var(--font-display)" }}>{title}</span>
              {channel.data?.archived && <Archive size={13} className="text-fg-subtle shrink-0" aria-label={tr("channelSettings.archiviert")} />}
            </div>
            {channel.topic && <div className="text-[12px] text-fg-muted truncate leading-tight mt-0.5" title={channel.topic}>{channel.topic}</div>}
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            {isClaudeChat(channel, parent, dm) && <NewChatButton channelId={channel.id} />}
            {isDm && <IconButton label={tr("chatView.anruf_starten")} onClick={() => startDmCall(channel.id)}><Phone size={18} /></IconButton>}
            {!isDm && channel.guild_id && channel.type !== "voice" && <AssistMenu guildId={channel.guild_id} compact kind="ghost" size="md" testId="assist-chat" items={[{ action: "chat.thread_summary", ref: { channel_id: channel.id } }]} />}
            {!isDm && channel.type !== "thread" && <IconButton label="Threads" onClick={() => openModal("threads", { channel, openThread })}><MessagesSquare size={18} /></IconButton>}
            <IconButton label={tr("chatChatDialogs.benachrichtigungen")} active={!!notifyAnchor || lvl !== "all"} onClick={(e) => setNotifyAnchor(notifyAnchor ? null : (e.currentTarget as HTMLElement))}>
              {lvl === "none" ? <BellOff size={18} /> : lvl === "mentions" ? <AtSign size={18} /> : <Bell size={18} />}
            </IconButton>
            <IconButton label={tr("chatView.angepinnte_nachrichten")} active={panel?.kind === "pins"} onClick={() => togglePanel("pins")}><Pin size={18} /></IconButton>
            <IconButton label={tr("chatView.gespeicherte_nachrichten")} active={panel?.kind === "saved" || panel?.kind === "scheduled"} onClick={() => togglePanel("saved")}><Bookmark size={18} /></IconButton>
            {!isDm && <IconButton label={tr("chatView.mitgliederliste")} active={memberListOpen} onClick={() => setState({ memberListOpen: !memberListOpen })}><Users size={18} /></IconButton>}
          </div>
          <form onSubmit={doSearch} className="relative shrink-0 hidden min-[560px]:block group/search">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
            <input ref={searchRef} value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tr("chatChatPanel.suchen")}
              onKeyDown={(e) => { if (e.key === "Escape") { setSearch(""); setPanel((p) => (p?.kind === "search" ? null : p)); (e.target as HTMLInputElement).blur(); } }}
              className="field !h-8 !py-1 !pl-8 !pr-10 !text-[13px] !rounded-[10px] w-44 focus:w-64 transition-[width,border-color,box-shadow] duration-300" />
            <span className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none group-focus-within/search:opacity-0 transition-opacity"><Kbd>⌘F</Kbd></span>
          </form>
        </header>
      )}

      {notifyAnchor && (
        <Floating anchor={notifyAnchor} onClose={() => setNotifyAnchor(null)} placement="bottom-end" offset={8}>
          <NotifyMenu channelId={channel.id} guildId={channel.guild_id} guildName={guild?.name} channelName={title ?? ""} onClose={() => setNotifyAnchor(null)} />
        </Floating>
      )}
      <div className="flex-1 flex min-h-0 relative">
        <div className="flex-1 flex flex-col min-w-0 relative">
          <AnimatePresence>
            {newMarker && markerAbove && (
              <motion.div key="unread-banner" className="absolute top-2 left-1/2 z-20 glass-strong rounded-full h-9 pl-3.5 pr-1.5 flex items-center gap-1 text-[13px] text-fg-strong shadow-2" style={{ x: "-50%" }}
                initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8, transition: tween(DUR.fast) }} transition={spring} role="status">
                <button type="button" className="press flex items-center gap-1.5 font-medium" onClick={() => { const el = scroller.current; const d = el?.querySelector<HTMLElement>("[data-new-divider]"); if (el && d) el.scrollTo({ top: d.offsetTop - 60, behavior: "smooth" }); }}>
                  <ArrowUp size={14} />{tr("chatView.zu_den_ungelesenen_nachrichten")}
                </button>
                <button type="button" aria-label={tr("notificationsNotificationPanel.als_gelesen_markieren")} title={tr("notificationsNotificationPanel.als_gelesen_markieren")} className="press w-7 h-7 rounded-full flex items-center justify-center text-fg-muted hover:text-fg-strong hover:bg-bg-hover" onClick={() => { setNewMarker(null); setMarkerAbove(false); }}><CheckCheck size={15} /></button>
              </motion.div>
            )}
          </AnimatePresence>
          <div ref={scroller} onScroll={onScroll} className="flex-1 overflow-y-auto overflow-x-hidden [overflow-anchor:none]" onClick={onContentClick}>
            <div ref={content} className="pb-3 min-h-full flex flex-col justify-end">
              {!list ? <MessageSkeleton /> : <>
                {!hasMore && <Welcome channel={channel} title={title} isDm={isDm} recipient={dm?.recipients?.[0]} />}
                {hasMore && <div className="h-10 flex items-center justify-center">{loadingOlder && <Spinner />}</div>}
                {sections.map((sec) => (
                  <section key={sec.key} className="relative">
                    <div className="sticky top-2 z-[6] flex justify-center pointer-events-none py-2">
                      <span className="glass-strong shadow-1 rounded-full px-3 h-[22px] flex items-center text-[11.5px] font-semibold text-fg-muted">{sec.label}</span>
                    </div>
                    {sec.items.map(({ m, grouped, isNew, fresh }) => (
                      <div key={m.id}>
                        {isNew && (
                          <div data-new-divider className="flex items-center gap-2 px-5 my-2" role="separator" aria-label={tr("chatView.neue_nachrichten")}>
                            <div className="flex-1 h-px bg-danger/50" />
                            <span className="text-[11px] font-bold text-white bg-danger rounded-full px-2 h-[18px] flex items-center animate-pop">{tr("calendarView.neu")}</span>
                          </div>
                        )}
                        <MessageItem m={m} grouped={grouped} fresh={fresh} perms={perms} me={me} channel={channel} guild={guild} userNames={userNames} emojis={allEmojis}
                          openThread={openThread} editing={editingId === m.id} setEditing={setEditingId} highlight={highlight === m.id} onJump={jumpTo} channelNames={channelNames} />
                      </div>
                    ))}
                  </section>
                ))}
              </>}
            </div>
          </div>

          <AnimatePresence>
            {(showJump || newCount > 0) && (
              <motion.button key="jump" type="button" onClick={toBottom}
                className="absolute left-1/2 bottom-[92px] z-20 glass-strong rounded-full h-9 pl-3 pr-3.5 flex items-center gap-2 text-[13px] font-medium text-fg-strong press"
                style={{ x: "-50%", boxShadow: "inset 0 1px 0 0 var(--glass-highlight), var(--shadow-2)" }}
                initial={{ opacity: 0, y: 12, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.95, transition: tween(DUR.fast) }} transition={spring}>
                {newCount > 0 && <span key={newCount} className="min-w-5 h-5 px-1.5 rounded-full bg-brand text-brand-fg text-[11px] font-bold flex items-center justify-center animate-pop tabular-nums">{newCount > 99 ? "99+" : newCount}</span>}
                <ArrowDown size={15} />{newCount > 0 ? (newCount === 1 ? tr("modals.neue_nachricht") : tr("chatView.neue_nachrichten")) : tr("chatView.zu_neuesten_springen")}
              </motion.button>
            )}
          </AnimatePresence>

          {canWrite
            ? <Composer channel={channel} title={title ?? ""} perms={perms} guild={guild} files={files} setFiles={setFiles} onEditLast={editLast} typers={typers} />
            : (
              <div className="mx-5 mb-4 mt-1 h-12 rounded-[16px] glass-subtle flex items-center justify-center gap-2 text-fg-muted text-[13.5px]">
                {channel.data?.archived ? <><Archive size={15} />{tr("chatView.dieser_kanal_ist_archiviert")}</> : <><Lock size={15} />{tr("chatView.du_hast_keine_berechtigung_in")}</>}
              </div>
            )}
        </div>

        <AnimatePresence>
          {panel && (
            <motion.aside key="panel" className="w-[380px] max-w-[48%] max-sm:max-w-none max-sm:w-full max-sm:absolute max-sm:inset-0 max-sm:z-30 max-sm:[background:linear-gradient(var(--glass-strong),var(--glass-strong)),var(--app-base)] divider-y flex flex-col min-h-0 shrink-0" aria-label={tr("chatView.seitenpanel")} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24, transition: tween(DUR.fast) }} transition={spring}>
              <div className="contents" onClick={onContentClick}>
                <ChatPanel kind={panel.kind} setKind={(k) => setPanel({ kind: k })} query={search} setQuery={setSearch} nonce={searchNonce} channel={channel} guild={guild} isDm={isDm}
                  onJump={openResult} onClose={() => setPanel(null)} userNames={userNames} channelNames={channelNames} roles={roleMap} emojis={allEmojis} listPinned={(list ?? []).filter((m) => m.pinned)} />
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Drop-Zone über dem ganzen Chat */}
      <AnimatePresence>
        {drag > 0 && (
          <motion.div key="drop" className="absolute inset-2 z-40 rounded-[18px] flex items-center justify-center pointer-events-none"
            style={{ background: "color-mix(in oklab, var(--brand) 14%, transparent)", border: "2px dashed color-mix(in oklab, var(--brand) 65%, transparent)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: tween(DUR.fast) }} transition={tween(DUR.fast)}>
            <motion.div className="glass-strong rounded-3xl px-10 py-8 flex flex-col items-center text-center" initial={{ scale: 0.9, y: 10 }} animate={{ scale: 1, y: 0 }} transition={spring}>
              <motion.div className="w-16 h-16 rounded-2xl flex items-center justify-center text-brand-fg mb-4" style={{ background: "linear-gradient(135deg, color-mix(in oklab, var(--brand) 80%, white), var(--brand))" }}
                animate={{ y: [0, -6, 0] }} transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}><UploadCloud size={30} /></motion.div>
              <div className="text-[18px] font-semibold text-fg-strong tracking-tight">{tr("chatView.dateien_hier_ablegen")}</div>
              <div className="text-[13px] text-fg-muted mt-1">Sie werden an {isDm ? title : `#${title}`} angehängt</div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {superBurst && <div key={superBurst.key} className="super-burst absolute left-1/2 top-1/2 text-7xl z-30" onAnimationEnd={() => setState({ superBurst: null })}>{superBurst.emoji}</div>}
    </div>
  );
}

function MessageSkeleton() {
  const rows = [[0.62, 0.38], [0.8], [0.45, 0.7, 0.3], [0.55], [0.72, 0.4]];
  return (
    <div className="px-5 pt-6 space-y-5" aria-busy="true" aria-label={tr("chatView.nachrichten_werden_geladen")}>
      {rows.map((lines, i) => (
        <div key={i} className="flex gap-3" style={{ opacity: 1 - i * 0.12 }}>
          <Skeleton className="w-9 h-9 !rounded-full shrink-0" />
          <div className="flex-1 space-y-2 pt-1">
            <Skeleton className="h-3 w-28" />
            {lines.map((w, j) => <Skeleton key={j} className="h-3" style={{ width: `${w * 100}%` }} />)}
          </div>
        </div>
      ))}
    </div>
  );
}

function Welcome({ channel, title, isDm, recipient }: { channel: Channel; title?: string; isDm: boolean; recipient?: any }) {
  const claude = channel.type === "claude";
  const Icon = CHANNEL_ICON[channel.type] ?? Hash;
  return (
    <div className="px-5 pt-16 pb-6">
      {isDm && recipient ? <div className="mb-4"><Avatar user={recipient} size={72} /></div> : (
        <div className="w-16 h-16 rounded-[20px] flex items-center justify-center mb-4 text-white shadow-2"
          style={{ background: claude ? "linear-gradient(135deg,#e8977a,#c4623f)" : "linear-gradient(135deg, color-mix(in oklab, var(--brand) 75%, white), var(--brand))" }}>
          {claude ? <Sparkles size={30} /> : <Icon size={30} />}
        </div>
      )}
      <h1 className="text-[26px] font-bold text-fg-strong tracking-tight" style={{ fontFamily: "var(--font-display)" }}>{isDm ? title : tr("chatView.willkommen_in_title", { title })}</h1>
      <p className="text-fg-muted text-[14.5px] mt-1 max-w-xl">{claude
        ? tr("chatView.hier_arbeitet_claude_mit_jede")
        : isDm ? tr("chatView.das_ist_der_anfang_deines", { title }) : tr("chatView.das_ist_der_anfang_des", { title })}</p>
    </div>
  );
}
