import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Hash, Pin, Users, Search, PlusCircle, Smile, SendHorizontal, Reply, Pencil, Trash2, SmilePlus, MessagesSquare, X, Sparkles, ArrowLeft, BarChart3, Phone, Bell, Sticker, Megaphone, Download, FileIcon, Check, Ban } from "lucide-react";
import { useStore, can, P, type Channel } from "../store";
import { api, getSocket, fmtTime, fmtBytes, fileUrl } from "../api";
import { DisplayName, GuildTag, RoleIcon } from "../premium";
import { renderMarkdown, isEmojiOnly } from "../markdown";
import { uploadFile } from "../upload";
import { Avatar, EMOJI_QUICK, toast } from "../components/ui";
import { joinVoice } from "../voice";
import { CHANNEL_ICON } from "../components/Sidebar";

export default function ChatView({ channel, parent, onBack, openThread, compact }: { channel: Channel; parent?: Channel; onBack?: () => void; openThread?: (c: any) => void; compact?: boolean }) {
  const { messages, loadMessages, hasMore, me, guilds, guildId, typing, members, memberListOpen, setState, openModal, superBurst, allEmojis, dms } = useStore();
  const guild = guilds.find((g) => g.id === guildId);
  const list = messages[channel.id];
  const scroller = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<any[] | null>(null);
  const [pins, setPins] = useState<any[] | null>(null);
  const perms = channel.permissions ?? (parent?.permissions) ?? 0xffffffff;
  const isDm = !channel.guild_id;
  const dm = dms.find((d) => d.id === channel.id);
  const userNames = useMemo(() => Object.fromEntries((members[guildId ?? ""] ?? []).map((m: any) => [m.id, m.nick ?? m.display_name])), [members, guildId]);
  const title = isDm ? (dm?.type === "group_dm" ? dm.name || dm.recipients?.map((r: any) => r.display_name).join(", ") : dm?.recipients?.[0]?.display_name) : channel.name;

  useEffect(() => { if (!list) loadMessages(channel.id); }, [channel.id]);
  useLayoutEffect(() => { if (atBottom && scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight; }, [list?.length, channel.id]);
  const onScroll = () => {
    const el = scroller.current!;
    setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
    if (el.scrollTop < 100 && hasMore[channel.id] && list?.length) {
      const h = el.scrollHeight;
      loadMessages(channel.id, list[0].id).then(() => requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - h; }));
    }
  };
  const doSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!search.trim()) return setResults(null);
    setResults(await api(`/search?q=${encodeURIComponent(search)}&${isDm ? `channelId=${channel.id}` : `guildId=${guildId}`}`));
  };
  const typers = Object.entries(typing[channel.id] ?? {}).filter(([, t]) => Date.now() - t < 6000).map(([u]) => u === "claude" ? "Claude" : userNames[u] ?? dm?.recipients?.find((r: any) => r.id === u)?.display_name ?? "Jemand");
  const [, force] = useState(0);
  useEffect(() => { const t = setInterval(() => force((x) => x + 1), 3000); return () => clearInterval(t); }, []);
  const Icon = CHANNEL_ICON[channel.type] ?? Hash;

  return (
    <div className="flex-1 flex flex-col min-w-0 chat-bg relative">
      {!compact && (
        <header className="h-12 px-4 flex items-center gap-2 shadow-[0_1px_0_rgba(0,0,0,.25)] shrink-0">
          {onBack && <button onClick={onBack} className="text-fg-muted hover:text-fg"><ArrowLeft size={20} /></button>}
          {isDm ? <Avatar user={dm?.recipients?.[0]} size={24} /> : <Icon size={22} className={channel.type === "claude" ? "text-claude" : "text-fg-muted"} />}
          {parent && <><span className="text-fg-muted">{parent.name}</span><span className="text-fg-muted">›</span></>}
          <span className="font-semibold text-fg-strong truncate">{title}</span>
          {channel.topic && <><div className="w-px h-6 bg-bg-active mx-2" /><span className="text-sm text-fg-muted truncate">{channel.topic}</span></>}
          <div className="flex-1" />
          {isDm && <button title="Anruf starten" onClick={() => joinVoice(channel.id, title ?? "Anruf", null)} className="text-fg-muted hover:text-fg"><Phone size={20} /></button>}
          {!isDm && <button title="Threads" className="text-fg-muted hover:text-fg" onClick={() => openModal("threads", { channel, openThread })}><MessagesSquare size={20} /></button>}
          <button title="Angepinnte Nachrichten" className="text-fg-muted hover:text-fg" onClick={async () => setPins(pins ? null : await api(`/channels/${channel.id}/messages?pinned=1`))}><Pin size={20} /></button>
          {!isDm && <button title="Mitgliederliste" className={memberListOpen ? "text-fg-strong" : "text-fg-muted hover:text-fg"} onClick={() => setState({ memberListOpen: !memberListOpen })}><Users size={20} /></button>}
          <form onSubmit={doSearch} className="relative">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Suchen" className="bg-bg-0 rounded px-2 py-1 text-sm w-40 focus:w-60 transition-all outline-none" />
            <Search size={14} className="absolute right-2 top-2 text-fg-muted" />
          </form>
        </header>
      )}
      <div className="flex-1 flex min-h-0">
        <div className="flex-1 flex flex-col min-w-0">
          <div ref={scroller} onScroll={onScroll} className="flex-1 overflow-y-auto pb-4">
            {list && !hasMore[channel.id] && <Welcome channel={channel} title={title} isDm={isDm} />}
            {list?.map((m, i) => (
              <Message key={m.id} m={m} prev={list[i - 1]} perms={perms} me={me} channel={channel} guild={guild} userNames={userNames} emojis={allEmojis} openThread={openThread} />
            ))}
          </div>
          {!(channel.type === "announcement" && !can(perms, P.MANAGE_MESSAGES)) && !channel.data?.archived
            ? <Composer channel={channel} title={title ?? ""} perms={perms} guild={guild} />
            : <div className="m-4 p-3 rounded bg-bg-1 text-fg-muted text-sm text-center">{channel.data?.archived ? "Dieser Kanal ist archiviert." : "Du hast keine Berechtigung, in diesem Kanal zu schreiben."}</div>}
          <div className="h-6 px-4 text-xs text-fg-strong -mt-1 truncate">
            {typers.length > 0 && <><span className="inline-flex gap-0.5 mr-1"><Dot /><Dot d={150} /><Dot d={300} /></span><b>{typers.join(", ")}</b> {typers.length > 1 ? "schreiben" : "schreibt"} …</>}
          </div>
        </div>
        {(results || pins) && (
          <aside className="w-96 bg-bg-1 border-l border-bg-0 flex flex-col">
            <div className="h-12 px-4 flex items-center justify-between font-semibold">{results ? `${results.length} Ergebnisse` : "Angepinnt"}<X className="cursor-pointer" onClick={() => { setResults(null); setPins(null); }} /></div>
            <div className="overflow-y-auto flex-1 p-2 space-y-2">
              {(results ?? pins ?? []).map((m) => (
                <div key={m.id} className="bg-bg-2 rounded p-2"><div className="flex gap-2 items-center text-sm"><Avatar user={m.author} size={20} /><b>{m.author?.display_name}</b><span className="text-fg-muted text-xs">{fmtTime(m.createdAt)}</span></div>
                  <div className="md text-sm mt-1" dangerouslySetInnerHTML={{ __html: renderMarkdown(m.content, { emojis: allEmojis }) }} /></div>
              ))}
            </div>
          </aside>
        )}
      </div>
      {superBurst && <div key={superBurst.key} className="super-burst absolute left-1/2 top-1/2 text-7xl" onAnimationEnd={() => setState({ superBurst: null })}>{superBurst.emoji}</div>}
    </div>
  );
}

const Dot = ({ d = 0 }: { d?: number }) => <span className="w-1.5 h-1.5 bg-fg rounded-full animate-bounce inline-block" style={{ animationDelay: `${d}ms` }} />;

function Welcome({ channel, title, isDm }: any) {
  return (
    <div className="px-4 pt-16 pb-4">
      <div className="w-16 h-16 rounded-full bg-bg-active flex items-center justify-center mb-2">{channel.type === "claude" ? <Sparkles size={36} className="text-claude" /> : <Hash size={40} />}</div>
      <h1 className="text-3xl font-bold text-fg-strong">{isDm ? title : `Willkommen in #${title}!`}</h1>
      <p className="text-fg-muted">{channel.type === "claude"
        ? "Hier arbeitet Claude mit: Jede Nachricht in diesem Kanal geht an Claude. Er kann eure Tabellen, Dateien, das Wiki und verbundene Konnektoren nutzen."
        : isDm ? `Das ist der Anfang deines Verlaufs mit ${title}.` : `Das ist der Anfang des Kanals #${title}. Tipp: Erwähne @Claude, damit Claude mithilft.`}</p>
    </div>
  );
}

function Message({ m, prev, perms, me, channel, guild, userNames, emojis, openThread }: any) {
  const [edit, setEdit] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  const grouped = prev && prev.author?.id === m.author?.id && !m.replyTo && new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 7 * 60000 && m.kind === "default" && prev.kind === "default";
  const mine = m.author?.id === me.id;
  const mentioned = m.content.includes(`<@${me.id}>`) || /@everyone/.test(m.content);
  const react = (emoji: string, sup = false) => {
    const r = m.reactions.find((x: any) => x.emoji === emoji);
    if (r?.me && !sup) api(`/messages/${m.id}/reactions?emoji=${encodeURIComponent(emoji)}`, { method: "DELETE" });
    else api(`/messages/${m.id}/reactions`, { body: { emoji, super: sup } });
    setPicker(false);
  };
  const del = () => confirm("Nachricht löschen?") && api(`/messages/${m.id}`, { method: "DELETE" });
  const saveEdit = async () => { await api(`/messages/${m.id}`, { method: "PATCH", body: { content: edit } }); setEdit(null); };
  const emojiOnly = isEmojiOnly(m.content);
  const html = useMemo(() => renderMarkdown(m.content, { emojis, users: userNames }), [m.content, emojis, userNames]);
  const author = m.author ?? {};
  const member = (useStore.getState().members[guild?.id] ?? []).find((x: any) => x.id === author.id);
  const memberRoles = member && guild ? guild.roles.filter((r: any) => member.role_ids?.includes(r.id)).sort((a: any, b: any) => b.position - a.position) : [];
  const topRole = memberRoles.find((r: any) => r.color !== "#99aab5");
  const iconRole = memberRoles.find((r: any) => r.icon);

  if (m.kind === "system") return <div className="px-4 py-1 text-fg-muted text-sm flex items-center gap-2 mt-2"><Sparkles size={14} className="text-claude" />{m.content}<span className="text-xs">{fmtTime(m.createdAt)}</span></div>;

  return (
    <div className={`msg-row group relative px-4 ${grouped ? "py-0.5" : "pt-1 pb-0.5 mt-3"} hover:bg-black/5 ${mentioned ? "bg-warn/10 border-l-2 border-warn" : ""}`}>
      {m.replyTo && (
        <div className="flex items-center gap-1 text-sm text-fg-muted ml-14 mb-0.5 truncate"><Reply size={14} className="-scale-x-100" /><b className="text-fg">@{m.replyTo.display_name ?? "?"}</b><span className="truncate">{m.replyTo.content}</span></div>
      )}
      <div className="flex gap-4">
        <div className="w-10 shrink-0">
          {grouped ? <span className="text-[10px] text-fg-muted opacity-0 group-hover:opacity-100 leading-6">{new Date(m.createdAt).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}</span>
            : <Avatar user={{ ...author, avatar_url: member?.guild_avatar_url ?? author.avatar_url }} size={40} onClick={() => useStore.getState().openModal("profile", { userId: author.id })} />}
        </div>
        <div className="min-w-0 flex-1">
          {!grouped && (
            <div className="flex items-baseline gap-2">
              <span className="font-medium hover:underline cursor-pointer text-fg-strong" onClick={() => useStore.getState().openModal("profile", { userId: author.id })}><DisplayName user={author} role={topRole} nick={member?.nick} /></span>
              {iconRole && <span title={iconRole.name}><RoleIcon icon={iconRole.icon} size={16} /></span>}
              <GuildTag tag={author.guild_tag} />
              {author.is_bot && <span className={`text-[10px] font-semibold px-1 rounded text-white ${author.id === "claude" ? "bg-claude" : "bg-brand"}`}>{author.id === "claude" ? "KI" : "BOT"}</span>}
              <span className="text-xs text-fg-muted">{fmtTime(m.createdAt)}</span>
            </div>
          )}
          {edit !== null ? (
            <div>
              <textarea autoFocus value={edit} onChange={(e) => setEdit(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); saveEdit(); } if (e.key === "Escape") setEdit(null); }}
                className="w-full bg-bg-3 rounded p-2 outline-none resize-none" rows={Math.min(10, edit.split("\n").length + 1)} />
              <div className="text-xs text-fg-muted">Escape zum <a className="text-[#00a8fc] cursor-pointer" onClick={() => setEdit(null)}>Abbrechen</a> • Enter zum <a className="text-[#00a8fc] cursor-pointer" onClick={saveEdit}>Speichern</a></div>
            </div>
          ) : m.content && (
            <div className={`md ${emojiOnly ? "jumbo text-5xl leading-tight" : ""}`} onClick={(e) => (e.target as HTMLElement).classList.contains("spoiler") && (e.target as HTMLElement).classList.toggle("open")}>
              <span dangerouslySetInnerHTML={{ __html: html }} />{m.editedAt && <span className="text-[10px] text-fg-muted ml-1">(bearbeitet)</span>}
            </div>
          )}
          {m.data?.sticker && <img src={m.data.sticker.url} alt={m.data.sticker.name} className="w-40 h-40 object-contain mt-1" />}
          {m.attachments?.map((a: any) => <Attachment key={a.id} a={a} />)}
          {m.poll && <Poll m={m} />}
          {m.kind === "approval" && <Approval m={m} />}
          {m.data?.threadId && (
            <button onClick={() => openThread?.({ id: m.data.threadId, name: m.data.threadName, type: "thread", guild_id: channel.guild_id, parent_id: channel.id, data: {} })}
              className="mt-1 flex items-center gap-2 text-sm bg-bg-1 rounded px-3 py-1.5 hover:bg-bg-hover"><MessagesSquare size={16} /> {m.data.threadName} <span className="text-[#00a8fc]">Thread ansehen ›</span></button>
          )}
          {m.reactions?.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {m.reactions.map((r: any) => (
                <button key={r.emoji} onClick={() => react(r.emoji)} className={`px-1.5 py-0.5 rounded-lg text-sm flex items-center gap-1 border ${r.me ? "bg-brand/20 border-brand" : "bg-bg-1 border-transparent hover:border-fg-muted/40"} ${r.super ? "shadow-[0_0_8px_#f0b232]" : ""}`}>
                  <EmojiGlyph e={r.emoji} emojis={emojis} /> <span className="text-xs">{r.count}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {edit === null && (
        <div className="absolute -top-4 right-4 hidden group-hover:flex bg-bg-1 rounded shadow border border-bg-0 text-fg-muted">
          {EMOJI_QUICK.slice(0, 3).map((e) => <button key={e} className="p-1.5 hover:bg-bg-hover" onClick={() => react(e)}>{e}</button>)}
          <button title="Reaktion" className="p-1.5 hover:bg-bg-hover hover:text-fg" onClick={() => setPicker(!picker)}><SmilePlus size={18} /></button>
          <button title="Antworten" className="p-1.5 hover:bg-bg-hover hover:text-fg" onClick={() => useStore.getState().setState({ replyTo: m })}><Reply size={18} /></button>
          {channel.guild_id && channel.type !== "thread" && <button title="Thread erstellen" className="p-1.5 hover:bg-bg-hover hover:text-fg" onClick={async () => {
            const name = prompt("Thread-Name", m.content.slice(0, 40) || "Thread"); if (!name) return;
            const r = await api(`/channels/${channel.id}/threads`, { body: { name, messageId: m.id } }); openThread?.({ id: r.id, name, type: "thread", guild_id: channel.guild_id, parent_id: channel.id, data: {} });
          }}><MessagesSquare size={18} /></button>}
          {can(perms, P.MANAGE_MESSAGES) && <button title={m.pinned ? "Lösen" : "Anpinnen"} className="p-1.5 hover:bg-bg-hover hover:text-fg" onClick={() => api(`/messages/${m.id}`, { method: "PATCH", body: { pinned: !m.pinned } })}><Pin size={18} /></button>}
          {mine && <button title="Bearbeiten" className="p-1.5 hover:bg-bg-hover hover:text-fg" onClick={() => setEdit(m.content)}><Pencil size={18} /></button>}
          {(mine || can(perms, P.MANAGE_MESSAGES)) && <button title="Löschen" className="p-1.5 hover:bg-bg-hover text-danger" onClick={del}><Trash2 size={18} /></button>}
        </div>
      )}
      {picker && <div className="absolute right-4 top-6 z-20"><EmojiPicker onPick={(e, sup) => react(e, sup)} allowSuper onClose={() => setPicker(false)} /></div>}
    </div>
  );
}

export function EmojiGlyph({ e, emojis }: { e: string; emojis: any[] }) {
  const custom = e.match(/^:([\w]+):$/);
  if (custom) { const em = emojis.find((x) => x.name === custom[1]); if (em) return <img src={em.url} className="w-4 h-4 object-contain" />; }
  return <span>{e}</span>;
}

export function EmojiPicker({ onPick, onClose, allowSuper, stickers, onSticker }: { onPick: (e: string, sup?: boolean) => void; onClose: () => void; allowSuper?: boolean; stickers?: boolean; onSticker?: (s: any) => void }) {
  const { allEmojis } = useStore();
  const [sup, setSup] = useState(false);
  const [tab, setTab] = useState<"emoji" | "sticker">("emoji");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    setTimeout(() => document.addEventListener("mousedown", h));
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const custom = allEmojis.filter((e) => e.kind === "emoji");
  const stick = allEmojis.filter((e) => e.kind === "sticker");
  const more = "😀😃😄😁😆😅🤣😊😇🙂😉😌😋😛😜🤪🤨🧐🤓🤩🥳😏😒😞😔😟😕🙁😣😖😫😩🥺😭😤😠😡🤯😳🥵🥶😱😨🤗🤭🤫🤥😶😐😑😬🙄😯😴🤤😪😵🤐🥴🤢🤮🤧😷🤒🤕🤑🤠😈👹👻💩🤖👋🤚✋🖖👌🤌✌️🤞🤟🤘🤙👈👉👆👇☝️👍👎✊👊🤛🤜👏🙌👐🤲🤝🙏💪🧠❤️🧡💛💚💙💜🖤🤍💔💕💞💯💢💥💫💦💨🔥⭐🌟✨⚡☀️🌈☕🍕🍔🍟🍺🍻🥂🎉🎊🎁🏆🥇⚽🎮🎧🎵💻📱💡📌📎✏️📝📅📈📉✅❌⚠️❓❗🚀🛠️💰💸📦🔒🔑".match(/\p{Extended_Pictographic}️?/gu) ?? [];
  return (
    <div ref={ref} className="bg-bg-1 rounded-lg shadow-2xl w-80 border border-bg-0">
      <div className="flex gap-2 p-2 border-b border-bg-0 text-sm">
        <button className={tab === "emoji" ? "text-fg-strong font-semibold" : "text-fg-muted"} onClick={() => setTab("emoji")}>Emoji</button>
        {stickers && <button className={tab === "sticker" ? "text-fg-strong font-semibold" : "text-fg-muted"} onClick={() => setTab("sticker")}>Sticker</button>}
        <div className="flex-1" />
        {allowSuper && <label className="flex items-center gap-1 text-xs text-warn cursor-pointer"><input type="checkbox" checked={sup} onChange={(e) => setSup(e.target.checked)} />Super-Reaktion</label>}
      </div>
      <div className="h-72 overflow-y-auto p-2">
        {tab === "emoji" ? <>
          {custom.length > 0 && <><div className="text-xs uppercase text-fg-muted mb-1">Server-Emojis (überall nutzbar)</div>
            <div className="grid grid-cols-8 gap-1 mb-2">{custom.map((e) => <button key={e.id} title={`:${e.name}: · ${e.guild_name}`} className="p-1 rounded hover:bg-bg-hover" onClick={() => onPick(`:${e.name}:`, sup)}><img src={e.url} className="w-7 h-7 object-contain" /></button>)}</div></>}
          <div className="grid grid-cols-8 gap-1">{more.map((e) => <button key={e} className="text-2xl p-0.5 rounded hover:bg-bg-hover" onClick={() => onPick(e, sup)}>{e}</button>)}</div>
        </> : <div className="grid grid-cols-3 gap-2">{stick.map((s) => <button key={s.id} className="p-1 rounded hover:bg-bg-hover" onClick={() => onSticker?.(s)}><img src={s.url} className="w-full aspect-square object-contain" /></button>)}
          {!stick.length && <div className="col-span-3 text-sm text-fg-muted">Noch keine Sticker. Lade welche in den Server-Einstellungen hoch.</div>}</div>}
      </div>
    </div>
  );
}

function Attachment({ a }: { a: any }) {
  const url = fileUrl(a.id, a.name);
  if (a.mime?.startsWith("image/")) return <a href={url} target="_blank"><img src={url} className="mt-1 max-w-[min(500px,100%)] max-h-96 rounded cursor-zoom-in" loading="lazy" /></a>;
  if (a.mime?.startsWith("video/")) return <video src={url} controls preload="metadata" className="mt-1 max-w-[min(560px,100%)] max-h-96 rounded" />;
  if (a.mime?.startsWith("audio/")) return <audio src={url} controls className="mt-1" />;
  return (
    <div className="mt-1 flex items-center gap-3 bg-bg-1 border border-bg-0 rounded p-3 max-w-md">
      <FileIcon size={32} className="text-brand shrink-0" />
      <div className="min-w-0 flex-1"><a href={url} target="_blank" className="text-[#00a8fc] hover:underline truncate block">{a.name}</a><div className="text-xs text-fg-muted">{fmtBytes(a.size)}</div></div>
      <a href={url + "?download=1"} title="Herunterladen" className="text-fg-muted hover:text-fg"><Download size={20} /></a>
    </div>
  );
}

function Poll({ m }: { m: any }) {
  const total = m.poll.votes.reduce((s: number, v: any) => s + v.count, 0);
  return (
    <div className="mt-2 bg-bg-1 rounded-lg p-4 max-w-md border border-bg-0">
      <div className="font-semibold text-fg-strong mb-1 flex items-center gap-2"><BarChart3 size={18} />{m.poll.question}</div>
      <div className="text-xs text-fg-muted mb-2">{m.poll.multi ? "Mehrere Antworten möglich" : "Eine Antwort wählen"}</div>
      {m.poll.options.map((o: string, i: number) => {
        const v = m.poll.votes.find((x: any) => x.option === i);
        const pct = total ? Math.round(((v?.count ?? 0) / total) * 100) : 0;
        return (
          <button key={i} onClick={() => api(`/messages/${m.id}/vote`, { body: { option: i } })} className={`relative w-full text-left mb-1.5 rounded border overflow-hidden ${v?.me ? "border-brand" : "border-bg-active"}`}>
            <div className="absolute inset-y-0 left-0 bg-brand/30" style={{ width: `${pct}%` }} />
            <div className="relative flex justify-between px-3 py-2 text-sm"><span>{v?.me && "✓ "}{o}</span><span className="text-fg-muted">{v?.count ?? 0} · {pct}%</span></div>
          </button>
        );
      })}
      <div className="text-xs text-fg-muted">{total} Stimmen</div>
    </div>
  );
}

function Approval({ m }: { m: any }) {
  const d = m.data;
  const decide = (approve: boolean) => api(`/approvals/${d.approvalId}`, { body: { approve } }).catch((e) => toast(e.message));
  return (
    <div className="mt-1 bg-bg-1 border-l-4 border-claude rounded p-3 max-w-lg">
      <div className="text-sm text-fg-muted mb-1">Claude möchte ausführen:</div>
      <pre className="text-xs bg-bg-0 rounded p-2 overflow-x-auto">{d.tool}({JSON.stringify(d.input, null, 2)})</pre>
      {d.state === "pending" ? (
        <div className="flex gap-2 mt-2">
          <button onClick={() => decide(true)} className="bg-ok text-white px-3 py-1.5 rounded text-sm flex items-center gap-1"><Check size={16} />Freigeben</button>
          <button onClick={() => decide(false)} className="bg-bg-active px-3 py-1.5 rounded text-sm flex items-center gap-1"><Ban size={16} />Ablehnen</button>
        </div>
      ) : <div className={`mt-2 text-sm ${d.state === "approved" ? "text-ok" : "text-danger"}`}>{d.state === "approved" ? "✓ Freigegeben" : "✕ Abgelehnt"}</div>}
    </div>
  );
}

function Composer({ channel, title, perms, guild }: { channel: Channel; title: string; perms: number; guild: any }) {
  const { replyTo, setState, me, members, openModal } = useStore();
  const [text, setText] = useState(() => sessionStorage.getItem("draft." + channel.id) ?? "");
  const [files, setFiles] = useState<File[]>([]);
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const lastTyping = useRef(0);
  const ta = useRef<HTMLTextAreaElement>(null);
  const max = me.limits?.maxMessageLength ?? 4000;
  useEffect(() => { setText(sessionStorage.getItem("draft." + channel.id) ?? ""); setFiles([]); ta.current?.focus(); }, [channel.id]);
  useEffect(() => { sessionStorage.setItem("draft." + channel.id, text); }, [text]);
  useEffect(() => { if (replyTo) ta.current?.focus(); }, [replyTo]);
  const mentionQ = text.match(/@(\w*)$/)?.[1];
  const candidates = mentionQ !== undefined ? (members[guild?.id] ?? []).filter((m: any) => (m.nick ?? m.display_name).toLowerCase().startsWith(mentionQ.toLowerCase()) || m.username.startsWith(mentionQ.toLowerCase())).slice(0, 8) : [];

  const send = async () => {
    if (busy || (!text.trim() && !files.length)) return;
    if (text.length > max) return toast(`Max. ${max} Zeichen`);
    setBusy(true);
    try {
      const atts = [];
      for (const f of files) atts.push(await uploadFile(f, { channelId: channel.id, guildId: channel.guild_id }));
      await api(`/channels/${channel.id}/messages`, { body: { content: text, attachments: atts, replyTo: replyTo?.id } });
      setText(""); setFiles([]); setState({ replyTo: null });
    } catch (e: any) { toast(e.message); }
    setBusy(false);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (candidates.length && (e.key === "Tab" || e.key === "Enter")) {
      e.preventDefault();
      const m = candidates[0];
      setText(text.replace(/@\w*$/, m.id === "claude" ? "@Claude " : `<@${m.id}> `));
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
    if (e.key === "Escape") setState({ replyTo: null });
    if (e.key === "ArrowUp" && !text) {
      const mine = [...(useStore.getState().messages[channel.id] ?? [])].reverse().find((x) => x.author.id === me.id);
      if (mine) { const t = prompt("Nachricht bearbeiten", mine.content); if (t !== null) api(`/messages/${mine.id}`, { method: "PATCH", body: { content: t } }); }
    }
    if (Date.now() - lastTyping.current > 4000) { lastTyping.current = Date.now(); getSocket().emit("typing", channel.id); }
  };
  const onPaste = (e: React.ClipboardEvent) => { const fs = [...e.clipboardData.files]; if (fs.length) { e.preventDefault(); setFiles([...files, ...fs]); } };
  return (
    <div className="px-4 pb-1" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); setFiles([...files, ...e.dataTransfer.files]); }}>
      {replyTo && (
        <div className="bg-bg-1 rounded-t-lg px-4 py-2 text-sm text-fg-muted flex justify-between">
          <span>Antwort an <b className="text-fg">{replyTo.author.display_name}</b></span><X size={16} className="cursor-pointer" onClick={() => setState({ replyTo: null })} />
        </div>
      )}
      {files.length > 0 && (
        <div className="bg-bg-3 px-4 pt-3 flex gap-2 overflow-x-auto" style={{ borderRadius: replyTo ? 0 : "8px 8px 0 0" }}>
          {files.map((f, i) => (
            <div key={i} className="relative bg-bg-1 rounded p-2 w-44 shrink-0">
              {f.type.startsWith("image/") ? <img src={URL.createObjectURL(f)} className="h-24 w-full object-cover rounded" /> : <div className="h-24 flex items-center justify-center"><FileIcon size={40} /></div>}
              <div className="text-xs truncate mt-1">{f.name}</div><div className="text-[10px] text-fg-muted">{fmtBytes(f.size)}</div>
              <button className="absolute -top-2 -right-2 bg-danger rounded-full p-0.5" onClick={() => setFiles(files.filter((_, j) => j !== i))}><X size={14} /></button>
            </div>
          ))}
        </div>
      )}
      {candidates.length > 0 && (
        <div className="bg-bg-1 rounded-t-lg p-2">
          <div className="text-xs uppercase text-fg-muted px-2 mb-1">Mitglieder</div>
          {candidates.map((m: any) => <div key={m.id} className="flex items-center gap-2 px-2 py-1 rounded hover:bg-bg-hover cursor-pointer" onClick={() => setText(text.replace(/@\w*$/, m.id === "claude" ? "@Claude " : `<@${m.id}> `))}><Avatar user={m} size={24} />{m.nick ?? m.display_name}<span className="text-fg-muted text-sm">{m.username}</span></div>)}
        </div>
      )}
      <div className={`bg-bg-3 flex items-start px-4 ${replyTo || files.length || candidates.length ? "rounded-b-lg" : "rounded-lg"} relative`}>
        {can(perms, P.ATTACH_FILES) && (
          <label className="py-2.5 pr-3 text-fg-muted hover:text-fg cursor-pointer" title="Datei hochladen (bis 50 GB)">
            <PlusCircle size={24} /><input type="file" multiple hidden onChange={(e) => { setFiles([...files, ...(e.target.files ?? [])]); e.target.value = ""; }} />
          </label>
        )}
        <textarea ref={ta} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} onPaste={onPaste} rows={Math.min(12, text.split("\n").length)}
          placeholder={channel.type === "claude" ? "Schreib Claude einen Auftrag …" : `Nachricht an ${channel.guild_id ? "#" : "@"}${title}`}
          className="flex-1 bg-transparent py-2.5 outline-none resize-none max-h-80" />
        {text.length > max - 500 && <span className={`self-center text-xs mr-2 ${text.length > max ? "text-danger" : "text-fg-muted"}`}>{max - text.length}</span>}
        <button className="py-2.5 px-1 text-fg-muted hover:text-fg" title="Umfrage" onClick={() => openModal("poll", { channel })}><BarChart3 size={22} /></button>
        <button className="py-2.5 px-1 text-fg-muted hover:text-fg" title="Sticker" onClick={() => setPicker(true)}><Sticker size={22} /></button>
        <button className="py-2.5 px-1 text-fg-muted hover:text-fg" title="Emoji" onClick={() => setPicker(!picker)}><Smile size={22} /></button>
        <button className="py-2.5 pl-1 text-fg-muted hover:text-brand" title="Senden" onClick={send} disabled={busy}><SendHorizontal size={22} /></button>
        {picker && <div className="absolute right-2 bottom-12 z-30"><EmojiPicker stickers onClose={() => setPicker(false)} onPick={(e) => { setText(text + e); setPicker(false); ta.current?.focus(); }}
          onSticker={async (s) => { setPicker(false); await api(`/channels/${channel.id}/messages`, { body: { content: "", sticker: { id: s.id, url: s.url, name: s.name } } }); }} /></div>}
      </div>
    </div>
  );
}
void Bell; void Megaphone;
