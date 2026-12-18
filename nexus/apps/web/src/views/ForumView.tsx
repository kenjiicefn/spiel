// Forum: Beiträge als Karten-Raster oder Liste, Tags zum Filtern, Antwortzahl, letzte Aktivität, moderner „Neuer Beitrag“-Dialog.
import { t as tr, getLocale } from "../i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { MessagesSquare, Plus, Search, LayoutGrid, List, MessageCircle, Clock, X, Tag, Eye, PenLine } from "lucide-react";
import { api, getSocket, fmtTime } from "../api";
import { useStore, can, P, type Channel } from "../store";
import { Modal, Button, Input, Segmented, EmptyState, Skeleton, Avatar, toast, Kbd, PageHeader, PageBody, ScrollRow, Chip } from "../components/ui";
import { motion, AnimatePresence, spring, springSnappy } from "../design/motion";
import { playUi } from "../design/sounds";
import { renderMarkdown } from "../markdown";

const tagColor = (t: string) => {
  const hues = [262, 200, 330, 150, 25, 285, 215, 45];
  let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `oklch(0.72 0.13 ${hues[h % hues.length]})`;
};
const strip = (s: string) => (s ?? "").replace(/```[\s\S]*?```/g, "[Code]").replace(/<@[a-z0-9_]+>/g, "@…").replace(/[*_~`>#|]/g, "").trim();
const ago = (d?: string) => {
  if (!d) return "";
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return "gerade eben";
  if (s < 3600) return `vor ${Math.floor(s / 60)} min`;
  if (s < 86400) return `vor ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 7) { const n = Math.floor(s / 86400); return n === 1 ? "gestern" : tr("forumView.vor_n_tagen", { n }); }
  return new Date(d).toLocaleDateString(getLocale(), { day: "numeric", month: "short" });
};

export function TagChip({ t, active, onClick, onRemove }: { t: string; active?: boolean; onClick?: () => void; onRemove?: () => void }) {
  const c = tagColor(t);
  return (
    <span onClick={onClick} {...(onClick ? { role: "button", tabIndex: 0, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } } } : {})}
      className={`inline-flex items-center gap-1 h-[22px] px-2 rounded-full text-[11.5px] font-semibold whitespace-nowrap transition-shadow ${onClick ? "cursor-pointer max-md:h-11 max-md:px-3.5 max-md:text-[12.5px]" : ""}`}
      style={{ color: `color-mix(in oklab, ${c} 80%, var(--fg-strong))`, background: `color-mix(in oklab, ${c} ${active ? 30 : 15}%, transparent)`, boxShadow: active ? `inset 0 0 0 1px ${c}` : undefined }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: c }} />{t}
      {onRemove && <button type="button" aria-label={`Tag ${t} entfernen`} onClick={(e) => { e.stopPropagation(); onRemove(); }} className="ml-0.5 -mr-1 w-4 h-4 rounded-full flex items-center justify-center hover:bg-black/10"><X size={10} /></button>}
    </span>
  );
}

export default function ForumView({ channel, openThread }: { channel: Channel; openThread: (c: any) => void }) {
  const [posts, setPosts] = useState<any[] | null>(null);
  const [last, setLast] = useState<Record<string, any>>({});
  const [create, setCreate] = useState(false);
  const [q, setQ] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [sort, setSort] = useState<"activity" | "new">("activity");
  const [view, setView] = useState<"grid" | "list">(() => (localStorage.getItem("nexus.forum.view") as any) ?? "grid");
  const canPost = can(channel.permissions ?? 0xffffffff, P.SEND_MESSAGES);
  const load = async () => {
    try {
      const ps = await api<any[]>(`/channels/${channel.id}/threads`);
      setPosts(ps);
      // letzte Aktivität je Beitrag (neueste Nachricht)
      const entries = await Promise.all(ps.slice(0, 40).map(async (p) => {
        try { const [m] = await api<any[]>(`/channels/${p.id}/messages?limit=1`); return [p.id, m] as const; } catch { return [p.id, null] as const; }
      }));
      setLast(Object.fromEntries(entries));
    } catch (e: any) { toast(e.message); setPosts([]); }
  };
  useEffect(() => { setPosts(null); load(); }, [channel.id]);
  useEffect(() => { const s = getSocket(); const h = (e: any) => e.channelId === channel.id && load(); s.on("threads:update", h); return () => { s.off("threads:update", h); }; }, [channel.id]);
  useEffect(() => { localStorage.setItem("nexus.forum.view", view); }, [view]);

  const allTags = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of posts ?? []) for (const t of p.data?.tags ?? []) m.set(t, (m.get(t) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  }, [posts]);
  const activity = (p: any) => last[p.id]?.createdAt ?? p.created_at;
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (posts ?? [])
      .filter((p) => (!tag || p.data?.tags?.includes(tag)) && (!s || p.name.toLowerCase().includes(s) || (p.first_message ?? "").toLowerCase().includes(s)))
      .sort((a, b) => new Date(sort === "new" ? b.created_at : activity(b)).getTime() - new Date(sort === "new" ? a.created_at : activity(a)).getTime());
  }, [posts, q, tag, sort, last]);

  const open = (p: any) => openThread({ ...p, permissions: channel.permissions });

  return (
    <div className="flex-1 flex flex-col chat-bg min-w-0">
      <PageHeader title={channel.name} subtitle={channel.topic} icon={MessagesSquare} color="#af52de" className="max-md:[&_.page-header-row]:pt-3.5 max-md:[&_.page-header-row]:!gap-y-2"
        actions={<>
          <div className="hidden min-[640px]:block"><Segmented size="sm" value={view} onChange={setView} options={[{ value: "grid", label: <span className="flex items-center gap-1"><LayoutGrid size={13} />{tr("callControls.raster")}</span> }, { value: "list", label: <span className="flex items-center gap-1"><List size={13} />{tr("calendarView.liste")}</span> }]} /></div>
          {canPost && <Button onClick={() => setCreate(true)} icon={<Plus size={16} />}>{tr("socialEditor.neuer_beitrag")}</Button>}
        </>} />

      <PageBody max={1024}>
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full min-[640px]:w-72">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("forumView.beitraege_durchsuchen")} className="field !pl-9 !h-9" />
              </div>
              <ScrollRow className="max-md:w-full">
                <Chip className="max-md:!h-11" active={sort === "activity"} onClick={() => setSort("activity")}>{tr("crmView.letzte_aktivitaet")}</Chip>
                <Chip className="max-md:!h-11" active={sort === "new"} onClick={() => setSort("new")}>{tr("forumView.neueste")}</Chip>
              </ScrollRow>
            </div>
            {allTags.length > 0 && (
              <ScrollRow className="items-center !gap-1.5">
                <Tag size={13} className="text-fg-subtle mr-0.5 shrink-0" />
                {allTags.map((t) => <TagChip key={t} t={t} active={tag === t} onClick={() => { playUi("tap"); setTag(tag === t ? null : t); }} />)}
                {tag && <button className="text-[12px] text-fg-muted hover:text-fg ml-1 whitespace-nowrap min-h-8" onClick={() => setTag(null)}>{tr("settingsAdminPages.filter_zuruecksetzen")}</button>}
              </ScrollRow>
            )}
          </div>

          {!posts ? (
            <div className={view === "grid" ? "grid gap-3 grid-cols-[repeat(auto-fill,minmax(260px,1fr))]" : "space-y-2"}>
              {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className={view === "grid" ? "h-44 !rounded-[16px]" : "h-20 !rounded-[14px]"} />)}
            </div>
          ) : !posts.length ? (
            <EmptyState icon={<MessagesSquare size={24} />} title={tr("socialView.noch_keine_beitraege")} text={tr("forumView.starte_die_erste_diskussion_mit")}
              action={canPost ? <Button icon={<Plus size={16} />} onClick={() => setCreate(true)}>{tr("forumView.ersten_beitrag_schreiben")}</Button> : undefined} />
          ) : !shown.length ? (
            <EmptyState icon={<Search size={22} />} title={tr("chatChatDialogs.nichts_gefunden")} text={tr("forumView.kein_beitrag_passt_zu_suche")} action={<Button kind="secondary" onClick={() => { setQ(""); setTag(null); }}>{tr("settingsAdminPages.filter_zuruecksetzen")}</Button>} />
          ) : (
            <motion.div layout className={view === "grid" ? "grid gap-3 grid-cols-[repeat(auto-fill,minmax(260px,1fr))] stagger" : "space-y-2 stagger"}>
              {shown.map((p, i) => {
                const replies = Math.max(0, (p.message_count ?? 1) - 1);
                const lm = last[p.id];
                return view === "grid" ? (
                  <motion.button layout="position" key={p.id} type="button" onClick={() => open(p)} style={{ ["--i" as any]: Math.min(i, 12) }}
                    className="surface card-interactive spotlight text-left p-4 flex flex-col gap-2 min-h-44 !rounded-[16px]">
                    {(p.data?.tags ?? []).length > 0 && <div className="flex flex-wrap gap-1">{p.data.tags.slice(0, 3).map((t: string) => <TagChip key={t} t={t} />)}</div>}
                    <div className="font-semibold text-fg-strong text-[15.5px] leading-snug tracking-tight line-clamp-2">{p.name}</div>
                    <div className="text-[13px] text-fg-muted line-clamp-3 flex-1">{strip(p.first_message) || <span className="italic text-fg-subtle">{tr("forumView.kein_text")}</span>}</div>
                    <div className="flex items-center gap-2 text-[12px] text-fg-subtle pt-2 border-t border-[var(--separator)]">
                      <Avatar user={{ display_name: p.owner_name ?? "?" }} size={18} />
                      <span className="truncate text-fg-muted">{p.owner_name}</span>
                      <span className="ml-auto flex items-center gap-1 tabular-nums" title={`${replies} Antworten`}><MessageCircle size={12} />{replies}</span>
                      <span className="flex items-center gap-1" title={tr("forumView.letzte_aktivitaet_v", { v: fmtTime(activity(p)) })}><Clock size={12} />{ago(activity(p))}</span>
                    </div>
                  </motion.button>
                ) : (
                  <motion.button layout="position" key={p.id} type="button" onClick={() => open(p)} style={{ ["--i" as any]: Math.min(i, 12) }}
                    className="w-full surface card-interactive spotlight text-left px-4 py-3 flex items-center gap-3 md:gap-4 min-h-[64px] !rounded-[14px]">
                    <Avatar user={{ display_name: p.owner_name ?? "?" }} size={34} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0"><span className="font-semibold text-fg-strong truncate">{p.name}</span>{(p.data?.tags ?? []).slice(0, 3).map((t: string) => <TagChip key={t} t={t} />)}</div>
                      <div className="text-[13px] text-fg-muted truncate">{p.owner_name}: {strip(p.first_message)}</div>
                    </div>
                    <div className="text-right shrink-0 max-sm:hidden">
                      <div className="text-[13px] text-fg flex items-center gap-1 justify-end tabular-nums"><MessageCircle size={13} className="text-fg-subtle" />{replies} {replies === 1 ? tr("forumView.antwort") : tr("chatChatDialogs.antworten")}</div>
                      <div className="text-[11.5px] text-fg-subtle">{lm?.author?.display_name && replies > 0 ? `${lm.author.display_name} · ` : ""}{ago(activity(p))}</div>
                    </div>
                  </motion.button>
                );
              })}
            </motion.div>
          )}
      </PageBody>
      <AnimatePresence>{create && <NewPost channel={channel} knownTags={allTags} onClose={() => setCreate(false)} onCreated={(p) => open(p)} />}</AnimatePresence>
    </div>
  );
}

function NewPost({ channel, knownTags, onClose, onCreated }: { channel: Channel; knownTags: string[]; onClose: () => void; onCreated: (p: any) => void }) {
  const [name, setName] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const allEmojis = useStore((s) => s.allEmojis);
  const tagRef = useRef<HTMLInputElement>(null);
  const addTag = (t: string) => { const v = t.trim().replace(/,$/, ""); if (v && !tags.includes(v) && tags.length < 5) setTags([...tags, v]); setTagInput(""); };
  const suggestions = knownTags.filter((t) => !tags.includes(t) && t.toLowerCase().includes(tagInput.toLowerCase())).slice(0, 6);
  const submit = async () => {
    if (!name.trim() || !content.trim()) return;
    setBusy(true);
    try {
      const allTags = tagInput.trim() ? [...tags, tagInput.trim()] : tags;
      const r = await api(`/channels/${channel.id}/threads`, { body: { name: name.trim(), content, tags: allTags } });
      playUi("success"); onClose();
      onCreated({ id: r.id, name: name.trim(), type: "thread", guild_id: channel.guild_id, parent_id: channel.id, data: { tags: allTags } });
    } catch (e: any) { toast(e.message); setBusy(false); }
  };
  return (
    <Modal title={tr("socialEditor.neuer_beitrag")} subtitle={`in #${channel.name}`} icon={<PenLine size={18} />} size="lg" onClose={onClose}
      footer={<><span className="mr-auto self-center text-[12px] text-fg-subtle hidden min-[560px]:flex items-center gap-1"><Kbd>⌘</Kbd><Kbd>↵</Kbd> posten</span><Button kind="secondary" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={submit} loading={busy} disabled={!name.trim() || !content.trim()}>{tr("chatChatDialogs.posten")}</Button></>}>
      <div onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); submit(); } }}>
        <Input label={tr("calendarEventDialog.titel")} value={name} maxLength={100} placeholder="Worum geht es?" onChange={(e) => setName(e.target.value)} autoFocus className="!text-[15px] !h-11 font-medium" />
        <div className="mb-3">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[12.5px] font-medium text-fg-muted">{tr("chatMessageItem.nachricht")}</label>
            <Segmented size="sm" value={preview ? "p" : "e"} onChange={(v) => setPreview(v === "p")} options={[{ value: "e", label: <span className="flex items-center gap-1"><PenLine size={12} />{tr("forumView.schreiben")}</span> }, { value: "p", label: <span className="flex items-center gap-1"><Eye size={12} />{tr("commandPalette.vorschau")}</span> }]} />
          </div>
          {preview
            ? <div className="field md min-h-[180px] max-h-[320px] overflow-y-auto" dangerouslySetInnerHTML={{ __html: content.trim() ? renderMarkdown(content, { emojis: allEmojis }) : '<span style="color:var(--fg-subtle)">{tr("forumView.nichts_zum_anzeigen")}</span>' }} />
            : <textarea value={content} onChange={(e) => setContent(e.target.value)} rows={8} placeholder={tr("forumView.beschreib_dein_anliegen_markdown_wird")} className="field resize-y min-h-[180px]" />}
        </div>
        <label className="block text-[12.5px] font-medium text-fg-muted mb-1.5">Tags <span className="text-fg-subtle font-normal">{tr("forumView.bis_zu_5")}</span></label>
        <div className="field !h-auto min-h-10 flex flex-wrap items-center gap-1.5 !py-1.5 cursor-text" onClick={() => tagRef.current?.focus()}>
          <AnimatePresence initial={false}>
            {tags.map((t) => <motion.span key={t} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} transition={springSnappy}><TagChip t={t} onRemove={() => setTags(tags.filter((x) => x !== t))} /></motion.span>)}
          </AnimatePresence>
          <input ref={tagRef} value={tagInput} onChange={(e) => { const v = e.target.value; if (v.endsWith(",")) addTag(v); else setTagInput(v); }}
            onKeyDown={(e) => { if (e.key === "Enter" && tagInput.trim()) { e.preventDefault(); addTag(tagInput); } if (e.key === "Backspace" && !tagInput && tags.length) setTags(tags.slice(0, -1)); }}
            placeholder={tags.length ? "" : tr("forumView.z_b_frage_idee_bug")} className="flex-1 min-w-[120px] bg-transparent outline-none text-[13.5px] text-fg-strong placeholder:text-fg-subtle" />
        </div>
        {suggestions.length > 0 && (
          <motion.div className="flex flex-wrap gap-1.5 mt-2 items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={spring}>
            <span className="text-[11.5px] text-fg-subtle">{tr("forumView.vorschlaege")}</span>
            {suggestions.map((t) => <TagChip key={t} t={t} onClick={() => addTag(t)} />)}
          </motion.div>
        )}
      </div>
    </Modal>
  );
}
