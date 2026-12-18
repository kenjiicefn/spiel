// Composer: Glas-Eingabefeld mit Auto-Höhe, Anhängen, Emoji-Picker, Slash-Befehlen, @-Erwähnungen, #-Kanälen,
// :emoji:-Kurzwahl, Antwort-Leiste, Entwurf pro Kanal und Tipp-Anzeige.
import { t as tr, getLocale } from "../i18n";
import "./chat.css";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Plus, Smile, SendHorizontal, BarChart3, Sticker, X, Reply, Hash, Sparkles, Type, CornerDownLeft, Loader2, CalendarClock, Users } from "lucide-react";
import { useStore, can, P, type Channel } from "../store";
import { api, getSocket, fmtBytes } from "../api";
import { uploadFile } from "../upload";
import { Avatar, toast, Kbd } from "../components/ui";
import { motion, AnimatePresence, spring, tween, DUR } from "../design/motion";
import { playUi } from "../design/sounds";
import { EmojiPicker } from "./EmojiPicker";
import { Floating } from "./Floating";
import { matchSlash, parseSlash, type SlashCommand } from "./SlashCommands";
import { searchEmojis, pushRecentEmoji } from "./emojiData";
import { fileKind } from "./util";
import { PollDialog, ScheduleMenu } from "./ChatDialogs";
import { VoiceRecorder, RecordButton, canRecord } from "./VoiceMessage";
import { useChat, loadScheduled } from "./chatState";

const draftKey = (cid: string) => `nexus.draft.${cid}`;
export const readDraft = (cid: string) => { try { return localStorage.getItem(draftKey(cid)) ?? ""; } catch { return ""; } };
const writeDraft = (cid: string, v: string) => { try { if (v) localStorage.setItem(draftKey(cid), v); else localStorage.removeItem(draftKey(cid)); } catch { /* privat */ } };

type Suggest =
  | { kind: "slash"; items: SlashCommand[] }
  | { kind: "mention"; items: { id: string; name: string; sub: string; user: any; role?: { color?: string } }[] }
  | { kind: "channel"; items: { id: string; name: string; type: string }[] }
  | { kind: "emoji"; items: { e: string; k: string; url?: string }[] };

export function Composer({ channel, title, perms, guild, files, setFiles, onEditLast, typers }: {
  channel: Channel; title: string; perms: number; guild: any; files: File[]; setFiles: (f: File[]) => void; onEditLast: () => void; typers: string[];
}) {
  const replyTo = useStore((s) => s.replyTo);
  const me = useStore((s) => s.me);
  const members = useStore((s) => s.members[guild?.id ?? ""]);
  const allEmojis = useStore((s) => s.allEmojis);
  const [text, setText] = useState(() => readDraft(channel.id));
  const [caret, setCaret] = useState(0);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState(0);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [picker, setPicker] = useState<null | "emoji" | "sticker">(null);
  const [help, setHelp] = useState(false);
  const [schedMenu, setSchedMenu] = useState(false);
  const [recording, setRecording] = useState(false);
  const schedBtn = useRef<HTMLButtonElement>(null);
  const dialog = useChat((s) => s.dialog);
  const emojiBtn = useRef<HTMLButtonElement>(null);
  const helpBtn = useRef<HTMLButtonElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const lastTyping = useRef(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const filesRef = useRef(files); filesRef.current = files;
  const refs = useRef(new Map<string, string>()); // "@Anna" → "<@id>", "#kanal" → "<#id>"
  const max = me.limits?.maxMessageLength ?? 4000;
  const isDm = !channel.guild_id;

  useEffect(() => {
    // alter Entwurf aus sessionStorage übernehmen
    const old = sessionStorage.getItem("draft." + channel.id);
    if (old && !readDraft(channel.id)) writeDraft(channel.id, old);
    sessionStorage.removeItem("draft." + channel.id);
    setText(readDraft(channel.id)); refs.current.clear();
    requestAnimationFrame(() => { const el = ta.current; if (el) { el.focus({ preventScroll: true }); el.setSelectionRange(el.value.length, el.value.length); } });
  }, [channel.id]);
  useEffect(() => { writeDraft(channel.id, text); }, [text, channel.id]);
  useEffect(() => { if (replyTo) ta.current?.focus(); }, [replyTo]);
  const pendingCaret = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = ta.current; if (!el) return;
    el.style.height = "0px"; el.style.height = Math.min(el.scrollHeight, 320) + "px";
    if (pendingCaret.current !== null) { const c = pendingCaret.current; pendingCaret.current = null; el.focus(); el.setSelectionRange(c, c); }
  }, [text]);

  // ---------------------------------------------------------------- Vorschläge
  const before = text.slice(0, caret);
  const suggest: Suggest | null = useMemo(() => {
    const slash = matchSlash(text, { channel, guildId: channel.guild_id });
    if (/^\/\S*$/.test(text) && slash.length) return { kind: "slash", items: slash };
    const tok = before.match(/(^|\s)([@#:])([^\s@#:]*)$/);
    if (!tok) return null;
    const [, , sigil, q] = tok;
    const ql = q.toLowerCase();
    if (sigil === "@") {
      const list: { id: string; name: string; sub: string; user: any; role?: { color?: string } }[] = (members ?? []).map((m: any) => ({ id: m.id, name: m.nick ?? m.display_name, sub: m.username ?? "", user: m }));
      if (!isDm && guild?.claude_enabled !== false && !list.some((x) => x.id === "claude")) list.unshift({ id: "claude", name: "Claude", sub: tr("chatComposer.ki_teammitglied"), user: { id: "claude", display_name: "Claude" } });
      if (isDm) for (const r of (channel.recipients ?? useStore.getState().dms.find((d) => d.id === channel.id)?.recipients ?? [])) list.push({ id: r.id, name: r.display_name, sub: r.username ?? "", user: r });
      const items = list.filter((x) => x.id !== me.id && (x.name.toLowerCase().startsWith(ql) || x.sub.toLowerCase().startsWith(ql) || (ql.length > 1 && x.name.toLowerCase().includes(ql)))).slice(0, 8);
      if (!isDm && guild) {
        const canAll = can(perms, P.MENTION_EVERYONE);
        for (const r of guild.roles ?? []) if (!r.is_everyone && (r.mentionable || canAll) && (r.name.toLowerCase().startsWith(ql) || (ql.length > 1 && r.name.toLowerCase().includes(ql))) && items.length < 10)
          items.push({ id: "role:" + r.id, name: r.name, sub: r.mentionable ? tr("chatComposer.rolle_alle_traeger_benachrichtigen") : tr("chatComposer.rolle_nur_mit_berechtigung"), user: { display_name: "@" }, role: { color: r.color } });
      }
      if (!isDm && "everyone".startsWith(ql) && ql && can(perms, P.MENTION_EVERYONE)) items.push({ id: "everyone", name: "everyone", sub: tr("chatComposer.alle_in_diesem_kanal_benachrichtigen"), user: { display_name: "@" } });
      return items.length ? { kind: "mention", items } : null;
    }
    if (sigil === "#" && guild) {
      const items = guild.channels.filter((c: any) => !["category"].includes(c.type) && c.name.toLowerCase().includes(ql)).slice(0, 8).map((c: any) => ({ id: c.id, name: c.name, type: c.type }));
      return items.length ? { kind: "channel", items } : null;
    }
    if (sigil === ":" && q.length >= 2) {
      const custom = allEmojis.filter((e) => e.kind === "emoji" && e.name.toLowerCase().includes(ql)).slice(0, 4).map((e) => ({ e: `:${e.name}:`, k: e.name, url: e.url }));
      const items = [...custom, ...searchEmojis(ql, 8 - custom.length)];
      return items.length ? { kind: "emoji", items } : null;
    }
    return null;
  }, [text, caret, members, guild, allEmojis]);
  const sugKey = suggest ? suggest.kind + ":" + before.slice(-24) : null;
  const showSuggest = suggest && sugKey !== dismissed;
  useEffect(() => { setSel(0); }, [sugKey]);

  const replaceToken = (insert: string) => {
    const el = ta.current!;
    const pos = caret;
    const start = before.search(/[@#:][^\s@#:]*$/);
    const next = text.slice(0, start) + insert + text.slice(pos);
    void el;
    setText(next);
    const c = start + insert.length;
    pendingCaret.current = c; setCaret(c);
  };
  const accept = (i = sel) => {
    if (!suggest) return;
    if (suggest.kind === "slash") {
      const c = suggest.items[i]; const v = `/${c.name} `; setText(v);
      pendingCaret.current = v.length; setCaret(v.length);
      return;
    }
    if (suggest.kind === "mention") {
      const it = suggest.items[i];
      if (it.id === "claude") return replaceToken("@Claude ");
      if (it.id === "everyone") return replaceToken("@everyone ");
      if (it.id.startsWith("role:")) { refs.current.set("@" + it.name, `<@&${it.id.slice(5)}>`); return replaceToken(`@${it.name} `); }
      refs.current.set("@" + it.name, `<@${it.id}>`);
      return replaceToken(`@${it.name} `);
    }
    if (suggest.kind === "channel") { const it = suggest.items[i]; refs.current.set("#" + it.name, `<#${it.id}>`); return replaceToken(`#${it.name} `); }
    if (suggest.kind === "emoji") { const it = suggest.items[i]; pushRecentEmoji(it.e); return replaceToken(it.e + " "); }
  };

  // ---------------------------------------------------------------- Senden
  const resolveRefs = (s: string, map: Map<string, string>) => {
    // längste Namen zuerst, damit „@Anna Lena“ nicht von „@Anna“ zerschnitten wird
    for (const [k, v] of [...map].sort((a, b) => b[0].length - a[0].length)) s = s.split(k).join(v);
    return s;
  };
  const send = () => {
    const content = text.trim() ? text : "";
    const sentFiles = files;
    if (!content.trim() && !sentFiles.length) return;
    if (sentFiles.length && busy) return; // ein Upload-Paket nach dem anderen
    if (content.length > max) { toast(tr("chatComposer.hoechstens_max_zeichen", { max }), { kind: "error" }); return; }
    const slash = parseSlash(content.trim(), { channel, guildId: channel.guild_id });
    if (slash?.cmd.needsArg && !slash.arg) { toast(tr("chatComposer.name_v_da_fehlt_noch", { name: slash.cmd.name, v: slash.cmd.args ?? "" }), { kind: "warn" }); return; }
    const reply = replyTo?.id;
    const map = new Map(refs.current);
    // Eingabe sofort leeren – gesendet wird im Hintergrund, streng in Reihenfolge
    setText(""); refs.current.clear(); useStore.getState().setState({ replyTo: null });
    if (sentFiles.length) setBusy(true);
    queue.current = queue.current.then(async () => {
      try {
        let out = content;
        if (slash) {
          const r = await slash.cmd.run(slash.arg, { channel, guildId: channel.guild_id });
          if (r === null) return;
          out = r;
        }
        const atts = [];
        for (const f of sentFiles) atts.push(await uploadFile(f, { channelId: channel.id, guildId: channel.guild_id }));
        await api(`/channels/${channel.id}/messages`, { body: { content: resolveRefs(out, map), attachments: atts, replyTo: reply } });
        playUi("send");
        if (sentFiles.length) setFiles(filesRef.current.filter((f) => !sentFiles.includes(f)));
      } catch (e: any) {
        toast(e.message, { kind: "error" });
        setText((t) => (t ? t : content)); // nichts geht verloren
      } finally {
        if (sentFiles.length) setBusy(false);
      }
    });
  };

  /** Später senden: Text (+ Dateien) wird beim Server geplant. */
  const schedule = (when: Date) => {
    const content = text.trim(); const sentFiles = files;
    if (!content && !sentFiles.length) { toast(tr("chatComposer.schreib_zuerst_eine_nachricht_die"), { kind: "warn" }); return; }
    if (content.length > max) { toast(tr("chatComposer.hoechstens_max_zeichen", { max }), { kind: "error" }); return; }
    const map = new Map(refs.current); const reply = replyTo?.id;
    setText(""); refs.current.clear(); useStore.getState().setState({ replyTo: null });
    queue.current = queue.current.then(async () => {
      try {
        const atts = [];
        for (const f of sentFiles) atts.push(await uploadFile(f, { channelId: channel.id, guildId: channel.guild_id }));
        await api(`/channels/${channel.id}/scheduled`, { body: { content: resolveRefs(content, map), sendAt: when.toISOString(), attachments: atts, replyTo: reply } });
        if (sentFiles.length) setFiles(filesRef.current.filter((f) => !sentFiles.includes(f)));
        loadScheduled(); playUi("success");
        toast(tr("chatComposer.geplant_fuer_v", { v: when.toLocaleString(getLocale(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) }), { kind: "success", action: { label: tr("chatComposer.anzeigen"), onClick: () => useChat.setState({ panelRequest: { kind: "scheduled", n: Date.now() } }) } });
      } catch (e: any) { toast(e.message, { kind: "error" }); setText((t) => (t ? t : content)); }
    });
  };
  const sendVoice = async (r: { file: File; duration: number; waveform: number[] }) => {
    setRecording(false); setBusy(true);
    try {
      const att = await uploadFile(r.file, { channelId: channel.id, guildId: channel.guild_id });
      await api(`/channels/${channel.id}/messages`, { body: { content: "", attachments: [att], voice: { duration: r.duration, waveform: r.waveform }, replyTo: replyTo?.id } });
      useStore.getState().setState({ replyTo: null }); playUi("send");
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  // „Zitieren“ aus dem Nachrichtenmenü
  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent).detail; if (d?.channelId !== channel.id) return;
      const q = String(d.text).split("\n").map((l: string) => `> ${l}`).join("\n") + "\n\n";
      setText((t) => (t ? t.replace(/\s*$/, "\n") : "") + q);
      requestAnimationFrame(() => { const el = ta.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); setCaret(el.value.length); } });
    };
    window.addEventListener("nexus:quote", h);
    return () => window.removeEventListener("nexus:quote", h);
  }, [channel.id]);

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (showSuggest && suggest) {
      const n = suggest.items.length;
      if (e.key === "ArrowDown") { e.preventDefault(); setSel((sel + 1) % n); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setSel((sel - 1 + n) % n); return; }
      if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey && !(suggest.kind === "slash" && parseSlash(text.trim(), { channel, guildId: channel.guild_id })))) { e.preventDefault(); accept(); return; }
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setDismissed(sugKey); return; }
    }
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); return; }
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && e.altKey) { e.preventDefault(); setSchedMenu(true); return; }
    if (e.key === "Escape" && replyTo) { e.preventDefault(); useStore.getState().setState({ replyTo: null }); return; }
    if (e.key === "ArrowUp" && !text && !files.length) { e.preventDefault(); onEditLast(); }
  };
  const onChange = (v: string, pos: number) => {
    setText(v); setCaret(pos);
    if (v && !v.startsWith("/") && Date.now() - lastTyping.current > 4000) { lastTyping.current = Date.now(); getSocket().emit("typing", channel.id); }
  };
  const onPaste = (e: React.ClipboardEvent) => { const fs = [...e.clipboardData.files]; if (fs.length && can(perms, P.ATTACH_FILES)) { e.preventDefault(); setFiles([...files, ...fs]); } };
  const insertAtCaret = (s: string) => {
    const el = ta.current; const pos = el?.selectionStart ?? text.length;
    const next = text.slice(0, pos) + s + text.slice(pos);
    setText(next);
    pendingCaret.current = pos + s.length; setCaret(pos + s.length);
  };

  const placeholder = channel.type === "claude" ? tr("chatComposer.schreib_claude_einen_auftrag") : tr("chatComposer.nachricht_an_v_title", { v: channel.guild_id ? "#" : "@", title });
  const canSend = !!(text.trim() || files.length) && text.length <= max;
  const slashHint = (() => { const p = parseSlash(text.trim(), { channel, guildId: channel.guild_id }); return p && !showSuggest ? p.cmd : null; })();

  return (
    <div className="px-3 sm:px-5 pb-1.5 pt-1 relative">
      {/* Vorschlagsliste */}
      <AnimatePresence>
        {showSuggest && suggest && (
          <motion.div key={suggest.kind} className="absolute left-3 right-3 sm:left-5 sm:right-5 bottom-full mb-1 z-30 glass-strong rounded-2xl p-1.5 max-h-80 overflow-y-auto"
            initial={{ opacity: 0, y: 6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 4, transition: tween(DUR.fast) }} transition={spring} role="listbox" style={{ background: "linear-gradient(var(--glass-strong), var(--glass-strong)), var(--app-base)" }}>
            <div className="section-label px-2.5 pt-1 pb-1.5 flex justify-between">
              <span>{suggest.kind === "slash" ? tr("chatComposer.befehle_2") : suggest.kind === "mention" ? tr("chatComposer.mitglieder_rollen") : suggest.kind === "channel" ? tr("chatComposer.kanaele") : "Emojis"}</span>
              <span className="font-normal text-fg-subtle flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> {tr("chatComposer.waehlen")} <Kbd>Tab</Kbd> {tr("chatComposer.uebernehmen")}</span>
            </div>
            {suggest.items.map((it: any, i: number) => (
              <button key={suggest.kind === "emoji" ? it.e : suggest.kind === "slash" ? it.name : it.id} type="button" role="option" aria-selected={i === sel}
                onMouseEnter={() => setSel(i)} onMouseDown={(e) => { e.preventDefault(); accept(i); }}
                className={`w-full flex items-center gap-2.5 px-2.5 h-10 rounded-xl text-left transition-colors ${i === sel ? "bg-bg-active text-fg-strong" : "text-fg"}`}>
                {suggest.kind === "slash" && <>
                  <span className="w-7 h-7 rounded-lg bg-bg-3 flex items-center justify-center text-[15px]">{it.icon}</span>
                  <span className="font-semibold text-fg-strong">/{it.name}</span>{it.args && <span className="text-fg-subtle text-[13px] font-mono">{it.args}</span>}
                  <span className="ml-auto text-[12.5px] text-fg-muted truncate">{it.description}</span>
                </>}
                {suggest.kind === "mention" && <>
                  {it.id === "claude" ? <span className="w-7 h-7 rounded-full flex items-center justify-center text-white" style={{ background: "linear-gradient(135deg,#e08a6a,#c4623f)" }}><Sparkles size={14} /></span>
                    : it.id === "everyone" ? <span className="w-7 h-7 rounded-full bg-bg-3 flex items-center justify-center font-semibold">@</span>
                    : it.role ? <span className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: `color-mix(in oklab, ${it.role.color && it.role.color !== "#99aab5" ? it.role.color : "var(--brand)"} 22%, transparent)`, color: it.role.color && it.role.color !== "#99aab5" ? it.role.color : "var(--brand)" }}><Users size={14} /></span>
                    : <Avatar user={it.user} size={28} status={useStore.getState().presence[it.id]} />}
                  <span className="font-medium">{it.name}</span><span className="text-[12.5px] text-fg-subtle truncate">{it.sub}</span>
                </>}
                {suggest.kind === "channel" && <><Hash size={16} className="text-fg-muted" /><span className="font-medium">{it.name}</span><span className="ml-auto text-[12px] text-fg-subtle">{guild?.channels.find((c: any) => c.id === it.id && c.parent_id) ? guild.channels.find((c: any) => c.id === guild.channels.find((x: any) => x.id === it.id).parent_id)?.name : ""}</span></>}
                {suggest.kind === "emoji" && <><span className="w-7 h-7 flex items-center justify-center text-[20px]">{it.url ? <img src={it.url} className="w-6 h-6 object-contain" /> : it.e}</span><span className="text-fg-muted">:{it.k.split(" ")[0]}:</span></>}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="nx-composer" data-claude={channel.type === "claude" ? "1" : undefined}>
        <AnimatePresence initial={false}>
          {replyTo && (
            <motion.div key="reply" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={tween(DUR.base)} className="overflow-hidden">
              <div className="flex items-center gap-2 pl-4 pr-2 pt-2 text-[13px] text-fg-muted">
                <Reply size={14} className="text-brand shrink-0" />
                <span className="shrink-0">{tr("chatComposer.antwort_an")} <b className="text-fg-strong font-semibold">{replyTo.author?.display_name}</b></span>
                <span className="truncate text-fg-subtle">{(replyTo.content ?? "").slice(0, 120)}</span>
                <button type="button" aria-label={tr("chatComposer.antwort_verwerfen")} title={tr("chatComposer.antwort_verwerfen_esc")} onClick={() => useStore.getState().setState({ replyTo: null })} className="press ml-auto w-6 h-6 rounded-full flex items-center justify-center hover:bg-bg-hover text-fg-muted shrink-0"><X size={14} /></button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {files.length > 0 && (
          <div className="flex gap-2 overflow-x-auto px-3 pt-3">
            {files.map((f, i) => <FileChip key={f.name + f.size + i} f={f} onRemove={() => setFiles(files.filter((_, j) => j !== i))} />)}
          </div>
        )}
        {recording ? <VoiceRecorder onSend={sendVoice} onCancel={() => setRecording(false)} /> : <div className="flex items-end gap-1 px-1.5 py-1.5 max-sm:flex-wrap">
          {can(perms, P.ATTACH_FILES) && (
            <label className="press w-9 h-9 pointer-coarse:w-11 pointer-coarse:h-11 rounded-full flex items-center justify-center text-fg-muted hover:text-fg-strong hover:bg-bg-hover cursor-pointer shrink-0" title={tr("chatComposer.datei_hochladen_bis_50_gb")}>
              <Plus size={20} /><input type="file" multiple hidden onChange={(e) => { setFiles([...files, ...(e.target.files ?? [])]); e.target.value = ""; }} />
            </label>
          )}
          <textarea ref={ta} value={text} rows={1} placeholder={placeholder} aria-label={placeholder}
            onChange={(e) => onChange(e.target.value, e.target.selectionStart)} onKeyDown={onKey} onPaste={onPaste}
            onSelect={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart)} onClick={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart)}
            className="flex-1 min-w-0 max-sm:order-first max-sm:basis-full max-sm:px-3 bg-transparent px-1.5 py-[7px] outline-none resize-none text-[16px] sm:text-[14.5px] leading-[22px] text-fg-strong placeholder:text-fg-subtle max-h-80" />
          {text.length > max - 300 && <span className={`self-center text-[12px] tabular-nums mr-1 ${text.length > max ? "text-danger font-semibold" : "text-fg-subtle"}`}>{max - text.length}</span>}
          <div className="flex items-center shrink-0 max-sm:flex-1 max-sm:justify-end">
            <ToolBtn label={tr("chatComposer.formatierung")} ref_={helpBtn} active={help} onClick={() => setHelp(!help)}><Type size={18} /></ToolBtn>
            {!isDm && <ToolBtn label={tr("chatChatPanel.umfrage")} onClick={() => useChat.setState({ dialog: "poll" })}><BarChart3 size={18} /></ToolBtn>}
            <ToolBtn label={tr("chatComposer.sticker")} onClick={() => setPicker(picker === "sticker" ? null : "sticker")}><Sticker size={18} /></ToolBtn>
            <ToolBtn label="Emoji" ref_={emojiBtn} active={!!picker} onClick={() => setPicker(picker ? null : "emoji")}><Smile size={19} /></ToolBtn>
            {canSend && <ToolBtn label={tr("chatChatDialogs.spaeter_senden")} ref_={schedBtn} active={schedMenu} onClick={() => setSchedMenu(!schedMenu)}><CalendarClock size={18} /></ToolBtn>}
            {!canSend && !busy && canRecord() && can(perms, P.ATTACH_FILES) && <RecordButton onClick={() => setRecording(true)} />}
            <button type="button" title={tr("chatComposer.senden_2")} aria-label={tr("chatComposer.senden_2")} onClick={send} disabled={busy || !canSend}
              className={`press ml-1 w-9 h-9 max-md:w-11 max-md:h-11 pointer-coarse:w-11 pointer-coarse:h-11 rounded-full flex items-center justify-center transition-all duration-200 ${canSend ? "text-brand-fg shadow-1 scale-100" : "text-fg-subtle bg-bg-3 scale-95"}`}
              style={canSend ? { background: "linear-gradient(180deg, color-mix(in oklab, var(--brand) 85%, white), var(--brand))" } : undefined}>
              {busy ? <Loader2 size={17} className="animate-spin" /> : <SendHorizontal size={17} />}
            </button>
          </div>
        </div>}
      </div>

      {/* Fußzeile: Tipp-Anzeige bzw. Hinweise */}
      <div className="h-6 px-2 flex items-center text-[12px] text-fg-muted">
        <AnimatePresence mode="wait" initial={false}>
          {typers.length > 0 ? (
            <motion.div key="typing" className="flex items-center gap-2 min-w-0" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={tween(DUR.fast)}>
              <TypingDots />
              <span className="truncate"><b className="text-fg font-semibold">{typers.length > 3 ? `${typers.length} Personen` : typers.join(", ").replace(/, ([^,]*)$/, " und $1")}</b> {typers.length > 1 ? "schreiben" : typers[0] === "Claude" ? "denkt" : "schreibt"} …</span>
            </motion.div>
          ) : slashHint ? (
            <motion.div key="slash" className="flex items-center gap-1.5 text-fg-subtle truncate" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <span>{slashHint.icon}</span><b className="text-fg-muted">/{slashHint.name}</b>{slashHint.args && <span className="font-mono">{slashHint.args}</span>}<span>– {slashHint.description}</span>
            </motion.div>
          ) : text.length > 0 ? (
            <motion.div key="hint" className="ml-auto flex items-center gap-1 text-fg-subtle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <CornerDownLeft size={11} />{tr("chatComposer.senden")} <Kbd>⇧</Kbd><Kbd>↵</Kbd> {tr("chatComposer.neue_zeile")}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {schedMenu && schedBtn.current && (
        <Floating anchor={schedBtn.current} onClose={() => setSchedMenu(false)} placement="top-end" offset={12}>
          <ScheduleMenu onPick={schedule} onClose={() => setSchedMenu(false)} />
        </Floating>
      )}
      {dialog === "poll" && <PollDialog channel={channel} onClose={() => useChat.setState({ dialog: null })} />}
      {picker && emojiBtn.current && (
        <Floating anchor={emojiBtn.current} onClose={() => setPicker(null)} placement="top-end" offset={12}>
          <EmojiPicker stickers initialTab={picker} onClose={() => setPicker(null)} onPick={(e) => { insertAtCaret(e); }}
            onSticker={async (s) => { setPicker(null); try { await api(`/channels/${channel.id}/messages`, { body: { content: "", sticker: { id: s.id, url: s.url, name: s.name } } }); playUi("send"); } catch (e: any) { toast(e.message); } }} />
        </Floating>
      )}
      {help && helpBtn.current && (
        <Floating anchor={helpBtn.current} onClose={() => setHelp(false)} placement="top-end" offset={12}>
          <div className="glass-strong rounded-2xl p-3 w-72 text-[13px]">
            <div className="font-semibold text-fg-strong mb-2">{tr("chatComposer.formatierung")}</div>
            {[["**fett**", <b>fett</b>], ["_kursiv_", <i>kursiv</i>], ["~~durch~~", <s>durch</s>], ["`code`", <code className="font-mono text-[12px] bg-bg-3 rounded px-1">code</code>], ["||Spoiler||", <span className="bg-fg-subtle rounded px-1 text-transparent">Spoiler</span>], ["> Zitat", <span className="border-l-2 border-brand/60 pl-1.5 text-fg-muted">{tr("chatComposer.zitat")}</span>], ["- [ ] Aufgabe", <span>{tr("chatComposer.aufgabe")}</span>], ["```js", <span className="font-mono text-[12px]">{tr("chatComposer.codeblock")}</span>]].map(([k, v], i) => (
              <div key={i} className="flex items-center justify-between h-7 border-b border-[var(--separator)] last:border-0">
                <span className="font-mono text-[12px] text-fg-muted">{k}</span><span className="text-fg">{v}</span>
              </div>
            ))}
            <div className="mt-2.5 text-[12px] text-fg-subtle leading-relaxed"><b className="text-fg-muted">/</b> {tr("chatComposer.befehle")} <b className="text-fg-muted">@</b> {tr("chatComposer.erwaehnen")} <b className="text-fg-muted">#</b> {tr("chatComposer.kanal")} <b className="text-fg-muted">:</b> Emoji · <Kbd>↑</Kbd> {tr("chatComposer.letzte_nachricht_bearbeiten")}</div>
          </div>
        </Floating>
      )}
    </div>
  );
}

function ToolBtn({ label, onClick, children, active, ref_ }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean; ref_?: React.Ref<HTMLButtonElement> }) {
  return (
    <button ref={ref_} type="button" title={label} aria-label={label} onClick={onClick}
      className={`press w-9 h-9 pointer-coarse:w-11 pointer-coarse:h-11 rounded-full flex items-center justify-center transition-colors ${active ? "text-fg-strong bg-bg-active" : "text-fg-muted hover:text-fg-strong hover:bg-bg-hover"}`}>{children}</button>
  );
}

function FileChip({ f, onRemove }: { f: File; onRemove: () => void }) {
  const url = useMemo(() => (f.type.startsWith("image/") ? URL.createObjectURL(f) : null), [f]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const k = fileKind(f.name, f.type); const Icon = k.icon;
  return (
    <motion.div className="relative shrink-0 w-40 surface !rounded-xl p-1.5 group/chip" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={spring}>
      {url ? <img src={url} alt="" className="h-24 w-full object-cover rounded-lg" />
        : <div className="h-24 rounded-lg flex items-center justify-center" style={{ background: `color-mix(in oklab, ${k.color} 13%, transparent)`, color: k.color }}><Icon size={34} /></div>}
      <div className="px-1 pt-1.5">
        <div className="text-[12px] text-fg-strong truncate font-medium">{f.name}</div>
        <div className="text-[11px] text-fg-subtle tabular-nums">{fmtBytes(f.size)}</div>
      </div>
      <button type="button" aria-label={tr("chatComposer.anhang_entfernen")} title={tr("chatComposer.anhang_entfernen")} onClick={onRemove}
        className="press absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-danger text-white flex items-center justify-center shadow-1 opacity-90 hover:opacity-100"><X size={13} /></button>
    </motion.div>
  );
}

export function TypingDots() {
  return (
    <span className="inline-flex items-center gap-[3px] h-4 px-1.5 rounded-full bg-bg-3">
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="w-[5px] h-[5px] rounded-full bg-fg-muted" animate={{ y: [0, -3, 0], opacity: [0.45, 1, 0.45] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: "easeInOut" }} />
      ))}
    </span>
  );
}
