// Eine Chat-Nachricht: Kopf (Avatar, Name, Rolle, Zeit), Inhalt, Anhänge, Einbettungen, Umfrage, Freigabe,
// Reaktionen und die schwebende Aktionsleiste.
import { t as tr } from "../i18n";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Reply, Pencil, Trash2, SmilePlus, MessagesSquare, Sparkles, BarChart3, Check, Ban, Pin, PinOff, MoreHorizontal, Copy, Download, Play, Music2, CornerUpLeft, ShieldCheck, Bookmark, Forward, Quote, History, MailOpen, BellPlus, Lock, Users } from "lucide-react";
import { useStore, can, P } from "../store";
import { api, fmtBytes, fileUrl } from "../api";
import { DisplayName, GuildTag, RoleIcon } from "../premium";
import { renderMarkdown, isEmojiOnly } from "../markdown";
import { Avatar, EMOJI_QUICK, toast, confirmDialog, Modal, Button, Input, Badge } from "../components/ui";
import { motion, AnimatePresence, spring } from "../design/motion";
import { playUi } from "../design/sounds";
import { EmojiPicker, EmojiGlyph } from "./EmojiPicker";
import { Floating } from "./Floating";
import { Lightbox, type LightboxItem } from "./Lightbox";
import { findEmbeds, fileKind, fullDate, timeShort, type Embed } from "./util";
import { pushRecentEmoji } from "./emojiData";
import { AboStatus, AboHint } from "./ClaudeAbo";
import { VoicePlayer } from "./VoiceMessage";
import { LinkPreviewCard, previewUrls } from "./LinkPreview";
import { ForwardDialog, HistoryDialog } from "./ChatDialogs";
import { useChat, toggleBookmark, isMentioned } from "./chatState";
import "./chat.css";

export type MessageProps = {
  m: any; grouped: boolean; fresh: boolean; perms: number; me: any; channel: any; guild: any; userNames: Record<string, string>; emojis: any[];
  openThread?: (c: any) => void; editing: boolean; setEditing: (id: string | null) => void; highlight: boolean; onJump: (id: string) => void; channelNames?: Record<string, string>;
};

export const MessageItem = memo(function MessageItem({ m, grouped, fresh, perms, me, channel, guild, userNames, emojis, openThread, editing, setEditing, highlight, onJump, channelNames }: MessageProps) {
  const [pickerAnchor, setPickerAnchor] = useState<HTMLElement | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [threadDlg, setThreadDlg] = useState(false);
  const [fwdDlg, setFwdDlg] = useState(false);
  const [histDlg, setHistDlg] = useState(false);
  const [remindOpen, setRemindOpen] = useState(false);
  const saved = useChat((s) => s.bookmarks.has(m.id));
  const [hover, setHover] = useState(false);
  const author = m.author ?? {};
  const mine = author.id === me.id;
  const isClaude = author.id === "claude";
  const mentioned = !mine && isMentioned(m, me.id, guild?.id);
  const members = useStore((s) => s.members[guild?.id ?? ""]);
  const member = members?.find((x: any) => x.id === author.id);
  const memberRoles = member && guild ? guild.roles.filter((r: any) => member.role_ids?.includes(r.id)).sort((a: any, b: any) => b.position - a.position) : [];
  const topRole = memberRoles.find((r: any) => r.color !== "#99aab5");
  const iconRole = memberRoles.find((r: any) => r.icon);
  const emojiOnly = isEmojiOnly(m.content);
  const roleMap = useMemo(() => Object.fromEntries((guild?.roles ?? []).filter((r: any) => !r.is_everyone).map((r: any) => [r.id, { name: r.name, color: r.color }])), [guild?.roles]);
  const html = useMemo(() => renderMarkdown(m.content, { emojis, users: userNames, channels: channelNames, roles: roleMap }), [m.content, emojis, userNames, channelNames, roleMap]);
  const embeds = useMemo(() => findEmbeds(m.content), [m.content]);
  const previews = useMemo(() => (m.content ? previewUrls(m.content, embeds.map((e) => e.url)) : []), [m.content, embeds]);
  const voice = m.data?.voice ? m.attachments?.find((a: any) => a.mime?.startsWith("audio/")) : null;
  const canManage = can(perms, P.MANAGE_MESSAGES);
  const openProfile = () => useStore.getState().openModal("profile", { userId: author.id });

  const react = (emoji: string, sup = false) => {
    const r = m.reactions?.find((x: any) => x.emoji === emoji);
    if (r?.me && !sup) api(`/messages/${m.id}/reactions?emoji=${encodeURIComponent(emoji)}`, { method: "DELETE" }).catch((e) => toast(e.message));
    else { api(`/messages/${m.id}/reactions`, { body: { emoji, super: sup } }).catch((e) => toast(e.message)); playUi("tap"); }
    setPickerAnchor(null);
  };
  const del = async (e?: React.MouseEvent) => {
    setMenuAnchor(null);
    if (!e?.shiftKey && !(await confirmDialog({ title: "Nachricht löschen?", text: tr("chatMessageItem.das_kann_nicht_rueckgaengig_gemacht"), confirm: tr("chatChatPanel.loeschen"), danger: true }))) return;
    api(`/messages/${m.id}`, { method: "DELETE" }).catch((err) => toast(err.message));
  };
  const togglePin = () => { setMenuAnchor(null); api(`/messages/${m.id}`, { method: "PATCH", body: { pinned: !m.pinned } }).then(() => toast(m.pinned ? tr("chatMessageItem.nachricht_geloest") : tr("chatMessageItem.nachricht_angepinnt"), { kind: "success" })).catch((e) => toast(e.message)); };
  const reply = () => useStore.getState().setState({ replyTo: m });
  const quote = () => { setMenuAnchor(null); window.dispatchEvent(new CustomEvent("nexus:quote", { detail: { channelId: channel.id, text: `${m.author?.display_name ?? ""} schrieb:\n${(m.content || "").replace(/<@([a-z0-9_]+)>/g, (_: string, id: string) => "@" + (userNames[id] ?? id))}` } })); };
  const bookmark = async () => { setMenuAnchor(null); try { const on = await toggleBookmark(m.id); toast(on ? tr("chatMessageItem.gespeichert_du_findest_die_nachricht") : tr("chatMessageItem.aus_gespeichert_entfernt"), { kind: "success" }); } catch (e: any) { toast(e.message); } };
  const markUnread = () => { setMenuAnchor(null); api(`/messages/${m.id}/mark-unread`, { method: "POST", body: {} }).then(() => toast(tr("chatMessageItem.ab_hier_als_ungelesen_markiert"), { kind: "success" })).catch((e) => toast(e.message)); };
  const remind = (ms: number, label: string) => {
    setMenuAnchor(null); setRemindOpen(false);
    api("/reminders", { body: { text: (m.content || tr("chatMessageItem.nachricht")).replace(/<@&?[a-z0-9_]+>/g, "").slice(0, 120) || tr("chatMessageItem.nachricht"), at: new Date(Date.now() + ms).toISOString(), channelId: channel.id, messageId: m.id } })
      .then(() => toast(`Ich erinnere dich ${label}`, { kind: "success" })).catch((e) => toast(e.message));
  };
  const canThread = !!channel.guild_id && channel.type !== "thread" && !m.data?.threadId;

  if (m.kind === "system") return (
    <div className={`flex justify-center px-5 py-2 ${fresh ? "animate-fade-in" : ""}`}>
      <div className="inline-flex items-center gap-2 text-[12.5px] text-fg-muted px-3 py-1 rounded-full bg-bg-2">
        <Sparkles size={13} className="text-claude" />{m.content}<span className="text-fg-subtle" title={fullDate(m.createdAt)}>{timeShort(m.createdAt)}</span>
      </div>
    </div>
  );

  const tone = highlight ? "hl" : mentioned ? "mention" : isClaude ? "claude" : mine ? "mine" : "";
  const barOpen = !!pickerAnchor || !!menuAnchor;
  const spot = (e: React.MouseEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`); e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`); };

  return (
    <div data-mid={m.id} data-grouped={grouped ? "1" : undefined} data-tone={tone || undefined} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onMouseMove={spot}
      className={`msg-row nx-msg group ${grouped ? "py-[3px]" : "pt-2 pb-[3px] mt-2"} ${fresh ? "animate-slide-up" : ""}`}>
      {m.replyTo && (
        <button type="button" onClick={() => m.replyTo.id && onJump(m.replyTo.id)} className="flex items-center gap-1.5 text-[12.5px] text-fg-muted ml-[18px] mb-1 max-w-full min-w-0 group/reply">
          <span className="w-[26px] h-[11px] mt-[9px] shrink-0 rounded-tl-[8px] border-l-2 border-t-2 border-[color-mix(in_oklab,var(--fg-muted)_40%,transparent)]" />
          <CornerUpLeft size={12} className="shrink-0 text-fg-subtle" />
          <b className="text-fg font-semibold shrink-0">{m.replyTo.display_name ?? tr("callcalls.unbekannt")}</b>
          <span className="truncate group-hover/reply:text-fg transition-colors">{(m.replyTo.content ?? "").replace(/<@([a-z0-9_]+)>/g, (_: string, id: string) => "@" + (userNames[id] ?? id)).slice(0, 140) || tr("chatMessageItem.anhang")}</span>
        </button>
      )}
      <div className="flex gap-3">
        <div className="w-9 shrink-0 flex justify-center">
          {grouped
            ? <span className="text-[10.5px] text-fg-subtle opacity-0 group-hover:opacity-100 leading-[22px] tabular-nums transition-opacity" title={fullDate(m.createdAt)}>{timeShort(m.createdAt)}</span>
            : <div className="mt-0.5"><Avatar user={{ ...author, avatar_url: member?.guild_avatar_url ?? author.avatar_url }} size={36} onClick={openProfile} /></div>}
        </div>
        <div className="min-w-0 flex-1">
          {!grouped && (
            <div className="flex items-baseline gap-2 leading-[22px]">
              <button type="button" className="font-semibold text-[14px] hover:underline underline-offset-2 text-fg-strong truncate" onClick={openProfile}><DisplayName user={author} role={topRole} nick={member?.nick} /></button>
              {iconRole && <span title={iconRole.name} className="self-center"><RoleIcon icon={iconRole.icon} size={15} /></span>}
              <GuildTag tag={author.guild_tag} />
              {author.is_bot && (isClaude
                ? <span className="self-center inline-flex items-center gap-1 h-[18px] px-1.5 rounded-md text-[10.5px] font-semibold text-claude bg-claude/15"><Sparkles size={10} />{tr("chatMessageItem.ki")}</span>
                : <Badge tone="brand" className="self-center !h-[18px] !text-[10.5px]">BOT</Badge>)}
              <span className="text-[11.5px] text-fg-subtle tabular-nums" title={fullDate(m.createdAt)}>{timeShort(m.createdAt)}</span>
              {m.pinned && <Pin size={11} className="text-warn self-center" aria-label={tr("chatChatPanel.angepinnt")} />}
              {saved && <Bookmark size={11} className="text-brand self-center" fill="currentColor" aria-label={tr("chatChatPanel.gespeichert")} />}
            </div>
          )}
          {m.data?.forwarded && (
            <div className="flex items-center gap-1.5 text-[12px] text-fg-muted mb-0.5"><Forward size={12} className="text-fg-subtle" />{tr("chatMessageItem.weitergeleitet_von")} <b className="text-fg font-semibold">{m.data.forwarded.authorName}</b>{m.data.forwarded.channelName && <span className="text-fg-subtle">in #{m.data.forwarded.channelName}</span>}</div>
          )}
          {editing ? <EditBox m={m} onDone={() => setEditing(null)} onDelete={() => del()} /> : m.content && (
            <div className={`md text-[14.5px] leading-[1.5] text-fg ${emojiOnly ? "jumbo text-[44px] leading-tight py-0.5" : ""}`}
              onClick={(e) => { const t = e.target as HTMLElement; if (t.classList.contains("spoiler")) t.classList.toggle("open"); }}>
              <span dangerouslySetInnerHTML={{ __html: html }} />
              {m.editedAt && <button type="button" className="text-[11px] text-fg-subtle ml-1.5 hover:text-fg hover:underline" title={`Bearbeitet: ${fullDate(m.editedAt)} – Verlauf anzeigen`} onClick={() => setHistDlg(true)}>(bearbeitet)</button>}
            </div>
          )}
          {m.data?.sticker && <img src={m.data.sticker.url} alt={m.data.sticker.name} title={m.data.sticker.name} className="w-36 h-36 object-contain mt-1 animate-pop" />}
          {voice && <VoicePlayer attachment={voice} voice={m.data.voice} />}
          {m.attachments?.length > 0 && <Attachments list={voice ? m.attachments.filter((a: any) => a.id !== voice.id) : m.attachments} />}
          {embeds.map((e) => <EmbedCard key={e.url} e={e} />)}
          {previews.map((u) => <LinkPreviewCard key={u} url={u} />)}
          {m.poll && <Poll m={m} canClose={mine || canManage} />}
          {m.kind === "approval" && <Approval m={m} />}
          {(isClaude || (author.is_bot && m.data?.abo?.agentId) || (author.is_bot && m.data?.aboHint)) && (m.data?.abo || m.data?.aboHint) && <><AboStatus m={m} me={me} canManage={canManage} /><AboHint m={m} me={me} /></>}
          {m.data?.threadId && (
            <button onClick={() => openThread?.({ id: m.data.threadId, name: m.data.threadName, type: "thread", guild_id: channel.guild_id, parent_id: channel.id, data: {} })}
              className="press mt-1.5 inline-flex items-center gap-2 text-[13px] surface !rounded-xl px-3 py-1.5 hover:bg-bg-hover max-w-full">
              <MessagesSquare size={15} className="text-brand shrink-0" /><span className="font-medium text-fg-strong truncate">{m.data.threadName}</span><span className="text-link shrink-0">{tr("chatMessageItem.thread_ansehen")}</span>
            </button>
          )}
          {m.reactions?.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 mt-1.5">
              {m.reactions.map((r: any) => (
                <button key={r.emoji} type="button" onClick={() => react(r.emoji)} title={r.me ? tr("chatMessageItem.reaktion_entfernen") : tr("chatMessageItem.mitreagieren")}
                  className={`nx-react press animate-pop h-7 pointer-coarse:h-9 pl-1.5 pr-2 rounded-full text-[13px] flex items-center gap-1.5 border transition-colors ${r.me ? "bg-brand/18 border-brand/60 text-fg-strong" : "bg-bg-2 border-[var(--separator)] hover:border-[var(--field-border-hover)] text-fg"}`}
                  style={r.super ? { boxShadow: "0 0 0 1px #ffb34088, 0 0 14px -2px #ffb340aa" } : undefined}>
                  <EmojiGlyph e={r.emoji} emojis={emojis} size={16} />
                  <span key={r.count} className="text-[12px] font-semibold tabular-nums inline-block animate-pop">{r.count}</span>
                </button>
              ))}
              <button type="button" aria-label={tr("chatMessageItem.reaktion_hinzufuegen")} onClick={(e) => setPickerAnchor(e.currentTarget)}
                className="press h-7 w-8 pointer-coarse:h-9 pointer-coarse:w-11 rounded-full flex items-center justify-center text-fg-subtle hover:text-fg bg-bg-2 border border-[var(--separator)] opacity-0 pointer-coarse:opacity-100 group-hover:opacity-100 transition-opacity">
                <SmilePlus size={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      {!editing && (hover || barOpen) && (
        <div className="absolute -top-4 right-3 z-10 glass-strong rounded-xl p-0.5 flex items-center text-fg-muted animate-[nx-slide-up_160ms_var(--ease-smooth)_both]"
          style={{ boxShadow: "inset 0 1px 0 0 var(--glass-highlight), var(--shadow-2)" }}>
          {EMOJI_QUICK.slice(0, 3).map((e) => (
            <button key={e} type="button" className="press w-8 h-8 pointer-coarse:w-11 pointer-coarse:h-11 rounded-[9px] text-[17px] hover:bg-bg-active hover:scale-110 transition-transform" onClick={() => { pushRecentEmoji(e); react(e); }}>{e}</button>
          ))}
          <span className="w-px h-5 bg-[var(--separator)] mx-0.5" />
          <BarBtn label={tr("chatMessageItem.reaktion")} onClick={(e) => setPickerAnchor(pickerAnchor ? null : e.currentTarget)} active={!!pickerAnchor}><SmilePlus size={17} /></BarBtn>
          <BarBtn label={tr("chatChatDialogs.antworten")} onClick={reply}><Reply size={17} /></BarBtn>
          {canThread && <BarBtn label={tr("chatMessageItem.thread_erstellen")} onClick={() => setThreadDlg(true)}><MessagesSquare size={17} /></BarBtn>}
          {mine && !m.poll && <BarBtn label={tr("chatMessageItem.bearbeiten")} onClick={() => setEditing(m.id)}><Pencil size={16} /></BarBtn>}
          <BarBtn label={tr("callControls.mehr")} onClick={(e) => setMenuAnchor(menuAnchor ? null : e.currentTarget)} active={!!menuAnchor}><MoreHorizontal size={17} /></BarBtn>
        </div>
      )}

      {pickerAnchor && (
        <Floating anchor={pickerAnchor} onClose={() => setPickerAnchor(null)} placement="top-end">
          <EmojiPicker allowSuper onPick={(e, sup) => react(e, sup)} onClose={() => setPickerAnchor(null)} />
        </Floating>
      )}
      {menuAnchor && (
        <Floating anchor={menuAnchor} onClose={() => setMenuAnchor(null)} placement="bottom-end" offset={6}>
          <div className="glass-strong rounded-xl p-1 w-64 text-[13.5px] max-h-[70vh] overflow-y-auto" role="menu">
            <MenuItem icon={<Reply size={15} />} onClick={() => { setMenuAnchor(null); reply(); }}>{tr("chatChatDialogs.antworten")}</MenuItem>
            {canThread && <MenuItem icon={<MessagesSquare size={15} />} onClick={() => { setMenuAnchor(null); setThreadDlg(true); }}>{tr("chatMessageItem.thread_erstellen")}</MenuItem>}
            {mine && !m.poll && <MenuItem icon={<Pencil size={15} />} onClick={() => { setMenuAnchor(null); setEditing(m.id); }}>{tr("chatMessageItem.bearbeiten")}</MenuItem>}
            {canManage && <MenuItem icon={m.pinned ? <PinOff size={15} /> : <Pin size={15} />} onClick={togglePin}>{m.pinned ? tr("callTile.loesen") : tr("chatMessageItem.anpinnen")}</MenuItem>}
            <MenuItem icon={<Bookmark size={15} fill={saved ? "currentColor" : "none"} />} onClick={bookmark}>{saved ? tr("chatChatPanel.aus_gespeichert_entfernen") : tr("chatMessageItem.speichern")}</MenuItem>
            <MenuItem icon={<Forward size={15} />} onClick={() => { setMenuAnchor(null); setFwdDlg(true); }}>{tr("chatChatDialogs.weiterleiten")}</MenuItem>
            {m.content && <MenuItem icon={<Quote size={15} />} onClick={quote}>{tr("chatMessageItem.zitieren")}</MenuItem>}
            {m.editedAt && <MenuItem icon={<History size={15} />} onClick={() => { setMenuAnchor(null); setHistDlg(true); }}>{tr("chatChatDialogs.bearbeitungsverlauf")}</MenuItem>}
            <MenuItem icon={<MailOpen size={15} />} onClick={markUnread}>{tr("chatMessageItem.ab_hier_als_ungelesen_markieren")}</MenuItem>
            <MenuItem icon={<BellPlus size={15} />} onClick={() => setRemindOpen(!remindOpen)}>{tr("chatMessageItem.erinnere_mich")}</MenuItem>
            {remindOpen && <div className="pl-9 pr-1 pb-1 space-y-0.5">{([[tr("chatMessageItem.in_20_minuten"), 20 * 60_000], [tr("chatMessageItem.in_1_stunde"), 3_600_000], [tr("chatMessageItem.in_3_stunden"), 3 * 3_600_000], [tr("chatMessageItem.morgen_frueh"), (() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d.getTime() - Date.now(); })()]] as const).map(([l, ms]) => (
              <button key={l} type="button" role="menuitem" onClick={() => remind(ms, l)} className="w-full h-7 px-2 rounded-lg text-left text-[13px] text-fg-muted hover:bg-bg-active hover:text-fg-strong">{l}</button>))}</div>}
            {m.content && <MenuItem icon={<Copy size={15} />} onClick={() => { setMenuAnchor(null); navigator.clipboard?.writeText(m.content); toast(tr("chatMessageItem.text_kopiert"), { kind: "success" }); }}>{tr("chatMessageItem.text_kopieren")}</MenuItem>}
            {(mine || canManage) && <>
              <div className="h-px bg-[var(--separator)] my-1 mx-2" />
              <MenuItem icon={<Trash2 size={15} />} danger onClick={(e) => del(e)}>{tr("chatChatPanel.loeschen")}</MenuItem>
            </>}
          </div>
        </Floating>
      )}
      {fwdDlg && <ForwardDialog m={m} onClose={() => setFwdDlg(false)} />}
      {histDlg && <HistoryDialog m={m} onClose={() => setHistDlg(false)} />}
      {threadDlg && <ThreadDialog m={m} channel={channel} openThread={openThread} onClose={() => setThreadDlg(false)} />}
    </div>
  );
});

function BarBtn({ label, onClick, children, active }: { label: string; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; children: React.ReactNode; active?: boolean }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick}
      className={`press w-8 h-8 pointer-coarse:w-11 pointer-coarse:h-11 rounded-[9px] flex items-center justify-center transition-colors ${active ? "bg-bg-active text-fg-strong" : "hover:bg-bg-active hover:text-fg-strong"}`}>{children}</button>
  );
}
function MenuItem({ icon, children, onClick, danger }: { icon: React.ReactNode; children: React.ReactNode; onClick: (e: React.MouseEvent) => void; danger?: boolean }) {
  return (
    <button type="button" role="menuitem" onClick={onClick}
      className={`w-full h-8 px-2.5 rounded-lg flex items-center gap-2.5 text-left transition-colors ${danger ? "text-danger hover:bg-danger/12" : "text-fg hover:bg-bg-active hover:text-fg-strong"}`}>
      <span className={danger ? "" : "text-fg-muted"}>{icon}</span>{children}
    </button>
  );
}

// ---------------------------------------------------------------- Bearbeiten
function EditBox({ m, onDone, onDelete }: { m: any; onDone: () => void; onDelete: () => void }) {
  const [v, setV] = useState(m.content);
  const save = async () => {
    if (v === m.content) return onDone();
    if (!v.trim()) { onDone(); return onDelete(); }
    try { await api(`/messages/${m.id}`, { method: "PATCH", body: { content: v } }); onDone(); } catch (e: any) { toast(e.message); }
  };
  return (
    <div className="mt-1">
      <div className="field !p-0 focus-within:!bg-[var(--field-bg-focus)]">
        <textarea autoFocus value={v} onChange={(e) => setV(e.target.value)} onFocus={(e) => { const l = e.target.value.length; e.target.setSelectionRange(l, l); }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); save(); } if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onDone(); } }}
          className="w-full bg-transparent px-3 py-2 outline-none resize-none text-[14.5px] text-fg-strong" rows={Math.min(10, v.split("\n").length)} />
      </div>
      <div className="text-[11.5px] text-fg-subtle mt-1">{tr("chatMessageItem.esc_zum")} <button type="button" className="text-link hover:underline" onClick={onDone}>{tr("chatChatDialogs.abbrechen")}</button> {tr("chatMessageItem.enter_zum")} <button type="button" className="text-link hover:underline" onClick={save}>{tr("chatMessageItem.speichern")}</button></div>
    </div>
  );
}

// ---------------------------------------------------------------- Thread
function ThreadDialog({ m, channel, openThread, onClose }: { m: any; channel: any; openThread?: (c: any) => void; onClose: () => void }) {
  const [name, setName] = useState((m.content || "Thread").replace(/[*_`~>#|]/g, "").replace(/<@[a-z0-9_]+>/g, "").trim().slice(0, 60) || "Thread");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const r = await api(`/channels/${channel.id}/threads`, { body: { name: name.trim(), messageId: m.id } });
      onClose();
      openThread?.({ id: r.id, name: name.trim(), type: "thread", guild_id: channel.guild_id, parent_id: channel.id, data: {} });
    } catch (e: any) { toast(e.message); setBusy(false); }
  };
  return (
    <Modal title={tr("chatMessageItem.thread_erstellen")} subtitle={tr("chatMessageItem.eine_eigene_unterhaltung_zu_dieser")} icon={<MessagesSquare size={18} />} onClose={onClose} size="sm"
      footer={<><Button kind="secondary" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={go} loading={busy} disabled={!name.trim()}>{tr("chatMessageItem.thread_starten")}</Button></>}>
      <Input label={tr("chatMessageItem.titel_des_threads")} value={name} autoFocus maxLength={100} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} />
    </Modal>
  );
}

// ---------------------------------------------------------------- Anhänge
function Attachments({ list }: { list: any[] }) {
  const [lb, setLb] = useState<{ items: LightboxItem[]; index: number } | null>(null);
  const images = list.filter((a) => a.mime?.startsWith("image/"));
  const others = list.filter((a) => !a.mime?.startsWith("image/"));
  const open = (i: number, el: HTMLElement) => setLb({ index: i, items: images.map((a, j) => ({ url: fileUrl(a.id, a.name), name: a.name, size: a.size, from: j === i ? el.getBoundingClientRect() : undefined })) });
  return (
    <>
      {images.length > 0 && (
        <div className={`mt-1.5 ${images.length === 1 ? "" : "grid grid-cols-2 gap-1.5 max-w-[420px]"}`}>
          {images.map((a, i) => (
            <button key={a.id} type="button" onClick={(e) => open(i, e.currentTarget)} title={a.name}
              className={`group/img relative block overflow-hidden rounded-[14px] border border-[var(--separator)] bg-bg-2 cursor-zoom-in ${images.length === 1 ? "max-w-[min(420px,100%)]" : "aspect-[4/3]"}`}>
              <img src={fileUrl(a.id, a.name)} alt={a.name} loading="lazy" draggable={false}
                className={`transition-transform duration-500 group-hover/img:scale-[1.03] ${images.length === 1 ? "max-h-[320px] w-auto object-contain" : "w-full h-full object-cover"}`} />
            </button>
          ))}
        </div>
      )}
      {others.map((a) => {
        const url = fileUrl(a.id, a.name);
        if (a.mime?.startsWith("video/")) return <video key={a.id} src={url} controls preload="metadata" className="mt-1.5 max-w-[min(520px,100%)] max-h-80 rounded-[14px] border border-[var(--separator)] bg-black" />;
        if (a.mime?.startsWith("audio/")) return (
          <div key={a.id} className="mt-1.5 surface !rounded-[14px] p-2.5 max-w-sm">
            <div className="text-[12.5px] text-fg-muted mb-1.5 flex items-center gap-1.5 truncate"><Music2 size={13} />{a.name}</div>
            <audio src={url} controls className="w-full h-9" />
          </div>
        );
        const k = fileKind(a.name, a.mime);
        const Icon = k.icon;
        return (
          <div key={a.id} className="mt-1.5 surface !rounded-[14px] flex items-center gap-3 p-2.5 pr-2 max-w-sm lift">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: `color-mix(in oklab, ${k.color} 16%, transparent)`, color: k.color }}><Icon size={20} /></div>
            <div className="min-w-0 flex-1">
              <a href={url} target="_blank" rel="noreferrer" className="block truncate text-[13.5px] font-medium text-fg-strong hover:text-link">{a.name}</a>
              <div className="text-[11.5px] text-fg-subtle tabular-nums">{k.label} · {fmtBytes(a.size)}</div>
            </div>
            <a href={url + "?download=1"} title={tr("chatLightbox.herunterladen")} aria-label={tr("chatLightbox.herunterladen")} className="press w-8 h-8 rounded-[9px] flex items-center justify-center text-fg-muted hover:text-fg-strong hover:bg-bg-hover"><Download size={17} /></a>
          </div>
        );
      })}
      <AnimatePresence>{lb && <Lightbox items={lb.items} index={lb.index} onClose={() => { playUi("close"); setLb(null); }} />}</AnimatePresence>
    </>
  );
}

// ---------------------------------------------------------------- Einbettungen
function EmbedCard({ e }: { e: Embed }) {
  const [play, setPlay] = useState(false);
  const [thumbOk, setThumbOk] = useState(true);
  if (e.kind === "spotify") {
    const tall = ["album", "playlist", "artist", "show"].includes(e.type);
    return (
      <div className="mt-1.5 max-w-[420px] rounded-[14px] overflow-hidden border border-[var(--separator)] bg-bg-2">
        <iframe title="Spotify" src={`https://open.spotify.com/embed/${e.type}/${e.id}`} width="100%" height={tall ? 352 : 152} loading="lazy"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" style={{ border: 0, display: "block" }} />
      </div>
    );
  }
  return (
    <div className="mt-1.5 max-w-[420px] rounded-[14px] overflow-hidden border border-[var(--separator)] bg-bg-2 shadow-1">
      <div className="relative aspect-video bg-black">
        {play ? (
          <iframe title="YouTube" src={`https://www.youtube-nocookie.com/embed/${e.id}?autoplay=1${e.start ? `&start=${e.start}` : ""}`} className="absolute inset-0 w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen style={{ border: 0 }} />
        ) : (
          <button type="button" onClick={() => setPlay(true)} className="absolute inset-0 group/yt" aria-label={tr("chatMessageItem.video_abspielen")}>
            {thumbOk
              ? <img src={`https://i.ytimg.com/vi/${e.id}/hqdefault.jpg`} alt="" className="w-full h-full object-cover opacity-90 group-hover/yt:opacity-100 transition-opacity" onError={() => setThumbOk(false)} />
              : <div className="w-full h-full" style={{ background: "linear-gradient(135deg,#2a1b3d,#44203a 50%,#1b1f3a)" }} />}
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="w-16 h-16 rounded-full flex items-center justify-center text-white glass-strong group-hover/yt:scale-110 transition-transform duration-300" style={{ background: "rgb(0 0 0 / .45)" }}><Play size={26} fill="currentColor" className="ml-1" /></span>
            </span>
          </button>
        )}
      </div>
      <a href={e.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-3 py-2 text-[12.5px] text-fg-muted hover:text-fg">
        <span className="w-5 h-5 rounded-md flex items-center justify-center text-white text-[9px] font-bold" style={{ background: "#ff3b30" }}>▶</span>
        <span className="truncate">Video · youtube.com</span>
      </a>
    </div>
  );
}

// ---------------------------------------------------------------- Umfrage
function leftLabel(endsAt: string, now: number) {
  const ms = new Date(endsAt).getTime() - now;
  if (ms <= 0) return "beendet";
  const min = Math.ceil(ms / 60_000);
  if (min < 60) return tr("chatMessageItem.noch_min_min", { min });
  if (min < 48 * 60) return tr("chatMessageItem.noch_v_std", { v: Math.ceil(min / 60) });
  return tr("chatMessageItem.noch_v_tage", { v: Math.ceil(min / 1440) });
}
function Poll({ m, canClose }: { m: any; canClose: boolean }) {
  const [now, setNow] = useState(Date.now());
  const [voters, setVoters] = useState<Record<number, any[]> | null>(null);
  const [showVoters, setShowVoters] = useState(false);
  const endsAt: string | null = m.poll.endsAt ?? null;
  const closed = !!m.poll.closed || (!!endsAt && new Date(endsAt).getTime() <= now) || !!m.poll.closedAt;
  useEffect(() => { if (!endsAt || closed) return; const t = setInterval(() => setNow(Date.now()), 20_000); return () => clearInterval(t); }, [endsAt, closed]);
  useEffect(() => { if (showVoters) api(`/messages/${m.id}/poll/voters`).then(setVoters).catch(() => setVoters({})); }, [showVoters, m.poll.votes]);
  const total = m.poll.votes.reduce((s: number, v: any) => s + v.count, 0);
  const max = Math.max(0, ...m.poll.votes.map((v: any) => v.count));
  const close = async () => { if (await confirmDialog({ title: "Umfrage beenden?", text: tr("chatMessageItem.danach_kann_niemand_mehr_abstimmen"), confirm: tr("chatMessageItem.beenden") })) api(`/messages/${m.id}/poll/close`, { body: {} }).catch((e) => toast(e.message)); };
  return (
    <div className="mt-2 surface !rounded-2xl p-4 max-w-md" data-poll data-closed={closed ? "1" : undefined}>
      <div className="flex items-start gap-2.5 mb-3">
        <div className="w-8 h-8 rounded-[10px] flex items-center justify-center text-brand shrink-0" style={{ background: "color-mix(in oklab, var(--brand) 15%, transparent)" }}><BarChart3 size={16} /></div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-fg-strong leading-snug">{m.poll.question}</div>
          <div className="text-[12px] text-fg-muted">{closed ? tr("chatMessageItem.umfrage_beendet") : m.poll.multi ? tr("chatMessageItem.mehrere_antworten_moeglich") : tr("chatMessageItem.eine_antwort_waehlen")}{endsAt && !closed && <> · <span className="tabular-nums" title={fullDate(endsAt)}>{leftLabel(endsAt, now)}</span></>}</div>
        </div>
        {closed && <span className="inline-flex items-center gap-1 h-5 px-2 rounded-full text-[11px] font-semibold bg-bg-3 text-fg-muted shrink-0"><Lock size={10} />{tr("chatMessageItem.beendet")}</span>}
      </div>
      <div className="space-y-1.5">
        {m.poll.options.map((o: string, i: number) => {
          const v = m.poll.votes.find((x: any) => x.option === i);
          const pct = total ? Math.round(((v?.count ?? 0) / total) * 100) : 0;
          const lead = total > 0 && (v?.count ?? 0) === max;
          return (
            <button key={i} type="button" disabled={closed} onClick={() => { playUi("tap"); api(`/messages/${m.id}/vote`, { body: { option: i } }).catch((e) => toast(e.message)); }}
              className={`press relative w-full text-left rounded-xl border overflow-hidden transition-colors disabled:cursor-default ${v?.me ? "border-brand/70" : "border-[var(--separator)] hover:border-[var(--field-border-hover)]"} ${closed ? "!transform-none" : ""}`}>
              <motion.div className={`absolute inset-y-0 left-0 ${lead ? (closed ? "bg-ok/30" : "bg-brand/30") : "bg-brand/15"}`} initial={false} animate={{ width: `${pct}%` }} transition={spring} />
              <div className="relative flex items-center justify-between gap-3 px-3 py-2 text-[13.5px]">
                <span className="flex items-center gap-2 min-w-0">
                  <span className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${v?.me ? "bg-brand border-brand text-white" : "border-[var(--field-border-hover)]"}`}>{v?.me && <Check size={11} strokeWidth={3} />}</span>
                  <span className="truncate text-fg-strong">{o}</span>
                  {closed && lead && <span className="text-[11px] font-semibold text-ok shrink-0">{tr("chatMessageItem.gewinnt")}</span>}
                </span>
                <span className="text-fg-muted tabular-nums text-[12.5px] shrink-0">{v?.count ?? 0} · {pct} %</span>
              </div>
              {showVoters && voters?.[i]?.length ? <div className="relative px-3 pb-2 -mt-0.5 flex flex-wrap gap-1">{voters[i].slice(0, 12).map((u: any) => <span key={u.id} className="inline-flex items-center gap-1 h-5 pl-0.5 pr-1.5 rounded-full bg-bg-3 text-[11px] text-fg-muted"><Avatar user={u} size={16} />{u.display_name}</span>)}</div> : null}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-3 text-[12px] text-fg-subtle mt-2.5">
        <span>{total} {total === 1 ? tr("chatMessageItem.stimme") : tr("chatMessageItem.stimmen")}</span>
        {total > 0 && <button type="button" className="hover:text-fg hover:underline flex items-center gap-1" onClick={() => setShowVoters(!showVoters)}><Users size={12} />{showVoters ? tr("chatMessageItem.verbergen") : "Wer hat abgestimmt?"}</button>}
        {canClose && !closed && <button type="button" className="ml-auto hover:text-fg hover:underline" onClick={close}>{tr("chatMessageItem.umfrage_beenden")}</button>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Freigabe (Claude-Werkzeug)
function Approval({ m }: { m: any }) {
  const d = m.data;
  const [busy, setBusy] = useState(false);
  const decide = async (approve: boolean) => { setBusy(true); try { await api(`/approvals/${d.approvalId}`, { body: { approve } }); playUi(approve ? "success" : "tap"); } catch (e: any) { toast(e.message); } setBusy(false); };
  return (
    <div className="mt-1.5 surface !rounded-2xl p-3.5 max-w-lg" style={{ boxShadow: "inset 3px 0 0 var(--color-claude), var(--shadow-1)" }}>
      <div className="text-[13px] text-fg-muted mb-2 flex items-center gap-1.5"><ShieldCheck size={15} className="text-claude" />{tr("chatMessageItem.claude_moechte_ausfuehren")}</div>
      <pre className="text-[12px] font-mono bg-bg-0 rounded-xl p-2.5 overflow-x-auto max-h-56 text-fg">{d.tool}({JSON.stringify(d.input, null, 2)})</pre>
      {d.state === "pending" ? (
        <div className="flex gap-2 mt-3">
          <Button kind="success" size="sm" icon={<Check size={14} />} disabled={busy} onClick={() => decide(true)}>{tr("chatMessageItem.freigeben")}</Button>
          <Button kind="secondary" size="sm" icon={<Ban size={14} />} disabled={busy} onClick={() => decide(false)}>{tr("callIncomingCall.ablehnen")}</Button>
        </div>
      ) : <div className={`mt-2.5 text-[13px] font-medium flex items-center gap-1.5 ${d.state === "approved" ? "text-ok" : "text-danger"}`}>{d.state === "approved" ? <><Check size={14} />{tr("chatMessageItem.freigegeben")}</> : <><Ban size={14} />{tr("chatCodeCards.abgelehnt")}</>}</div>}
    </div>
  );
}

