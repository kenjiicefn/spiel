// Editor-Schublade für einen Social-Beitrag: Text je Plattform mit Zeichenzähler, Hashtags, Medien, Vorschau, Freigabe, Veröffentlichen.
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Hash, ImagePlus, FolderOpen, X, Send, Check, Undo2, MessageSquareWarning, Copy, ExternalLink, CircleCheck, Trash2, Info, Heart, MessageCircle, Repeat2, Bookmark, Play, Clock, Film,
} from "lucide-react";
import { api, fileUrl } from "../../api";
import { useStore } from "../../store";
import { uploadFile } from "../../upload";
import { Sheet, Button, Input, Textarea, Select, Avatar, Modal, Spinner, toast, confirmDialog, Badge } from "../../components/ui";
import { motion, AnimatePresence, spring, Collapse } from "../../design/motion";
import { playUi } from "../../design/sounds";
import { PLATFORMS, PLATFORM, STATUSES, STATUS, PlatformDot, StatusPill, cx, textFor, countChars, toLocalInput, fmtWhen, type Post, type PlatformId, type Comment, type Media } from "./shared";

type Draft = Pick<Post, "title" | "body" | "variants" | "platforms" | "media" | "scheduled_at" | "status" | "assignee_id" | "campaign" | "tags" | "notes">;

export default function Editor({ guild, postId, initialDate, onClose, onSaved }: { guild: any; postId?: string; initialDate?: Date; onClose: () => void; onSaved: () => void }) {
  const gid = guild.id;
  const me = useStore((s) => s.me);
  const members = (useStore((s) => s.members[gid]) ?? []).filter((m: any) => !m.is_bot);
  const [post, setPost] = useState<(Post & { comments: Comment[] }) | null>(null);
  const [d, setD] = useState<Draft>(() => ({
    title: "", body: "", variants: {}, platforms: ["instagram"], media: [], status: "idee", assignee_id: me?.id ?? null, campaign: "", tags: [], notes: "",
    scheduled_at: initialDate ? (() => { const x = new Date(initialDate); x.setHours(10, 0, 0, 0); return x.toISOString(); })() : null,
  }));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<"all" | PlatformId>("all");
  const [preview, setPreview] = useState<PlatformId>("instagram");
  const [tags, setTags] = useState<{ tag: string; count: number }[]>([]);
  const [conns, setConns] = useState<any[]>([]);
  const [picker, setPicker] = useState(false);
  const [uploading, setUploading] = useState(0);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadPost = async (id: string) => {
    try {
      const p = await api(`/social/posts/${id}`);
      setPost(p);
      setD({ title: p.title, body: p.body, variants: p.variants ?? {}, platforms: p.platforms, media: p.media ?? [], scheduled_at: p.scheduled_at, status: p.status, assignee_id: p.assignee_id, campaign: p.campaign, tags: p.tags, notes: p.notes });
      if (p.platforms[0]) setPreview(p.platforms[0]);
      setDirty(false);
    } catch (e: any) { toast(e.message, { kind: "error" }); onClose(); }
  };
  useEffect(() => { if (postId) loadPost(postId); else setTimeout(() => bodyRef.current?.focus(), 200); }, [postId]);
  useEffect(() => {
    api(`/guilds/${gid}/social/hashtags`).then(setTags).catch(() => {});
    api(`/guilds/${gid}/integrations`).then((c) => setConns(c.connections ?? [])).catch(() => {});
  }, [gid]);
  useEffect(() => { if (!d.platforms.includes(preview) && d.platforms[0]) setPreview(d.platforms[0]); if (tab !== "all" && !d.platforms.includes(tab)) setTab("all"); }, [d.platforms]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => { setD((x) => ({ ...x, [k]: v })); setDirty(true); };
  const curText = tab === "all" ? d.body : d.variants[tab] ?? "";
  const setCurText = (t: string) => tab === "all" ? set("body", t) : set("variants", { ...d.variants, [tab]: t });

  const save = async (extra: Partial<Draft> = {}, quiet = false) => {
    setSaving(true);
    const body = { ...d, ...extra, status: (extra.status ?? (d.status === "idee" && d.body.trim() ? "entwurf" : d.status)) };
    // Status „freigegeben“ wird nur über den Freigabe-Ablauf gesetzt
    if (post && body.status === post.status) delete (body as any).status;
    try {
      const p = post ? await api(`/social/posts/${post.id}`, { method: "PATCH", body }) : await api(`/guilds/${gid}/social/posts`, { body });
      if (!quiet) { playUi(post ? "success" : "success"); toast(post ? "Gespeichert" : "Beitrag erstellt", { kind: "success" }); }
      if (p.approvalRevoked) toast("Inhalt geändert – die Freigabe wurde zurückgesetzt.", { kind: "warn" });
      setDirty(false); onSaved();
      await loadPost(p.id);
      return p as Post;
    } catch (e: any) { toast(e.message, { kind: "error" }); return null; } finally { setSaving(false); }
  };
  const close = async () => {
    if (dirty && !(await confirmDialog({ title: "Änderungen verwerfen?", text: "Du hast ungespeicherte Änderungen.", confirm: "Verwerfen", danger: true }))) return;
    onClose();
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === "s") { e.preventDefault(); save(); } };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const approval = async (action: "request" | "approve" | "changes" | "withdraw", note?: string) => {
    let p = post;
    if (!p || dirty) p = await save({}, true) as any;
    if (!p) return;
    try {
      await api(`/social/posts/${p.id}/approval`, { body: { action, note } });
      if (action === "approve") { playUi("complete"); toast("Freigegeben ✓", { kind: "success" }); }
      else if (action === "request") { playUi("send"); toast("Freigabe angefordert – dein Team wird benachrichtigt", { kind: "success" }); }
      else if (action === "changes") toast("Änderungswunsch gesendet", { kind: "success" });
      onSaved(); loadPost(p.id);
    } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const del = async () => {
    if (!post || !(await confirmDialog({ title: "Beitrag löschen?", text: "Das kann nicht rückgängig gemacht werden.", confirm: "Löschen", danger: true }))) return;
    await api(`/social/posts/${post.id}`, { method: "DELETE" }); toast("Beitrag gelöscht"); onSaved(); onClose();
  };

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    for (const f of Array.from(files)) {
      setUploading((n) => n + 1);
      try {
        const r = await uploadFile(f, { guildId: gid, folder: "/Social-Planer" });
        setD((x) => ({ ...x, media: [...x.media, { id: r.id, name: r.name, mime: r.mime, size: r.size }] })); setDirty(true);
      } catch (e: any) { toast(`Upload fehlgeschlagen: ${e.message}`, { kind: "error" }); } finally { setUploading((n) => n - 1); }
    }
  };
  const insertTag = (t: string) => {
    const tag = `#${t}`;
    if (curText.toLowerCase().includes(tag.toLowerCase())) return;
    setCurText(curText + (curText && !/\s$/.test(curText) ? " " : "") + tag);
    playUi("tap");
  };

  const status = post?.status ?? d.status;
  const canApprove = post?.status === "in_pruefung" && (post.approval_requested_by !== me?.id || guild.owner_id === me?.id);
  const requester = members.find((m: any) => m.id === post?.approval_requested_by);
  const approver = members.find((m: any) => m.id === post?.approved_by);
  const suggestions = tags.filter((t) => !curText.toLowerCase().includes(`#${t.tag}`)).slice(0, 12);

  return (
    <Sheet width={1000} onClose={close} title={<span className="flex items-center gap-2.5">{post ? "Beitrag bearbeiten" : "Neuer Beitrag"}<StatusPill s={status} /></span>}
      footer={<>
        {post && <Button kind="ghost" className="text-danger mr-auto" icon={<Trash2 size={14} />} onClick={del}>Löschen</Button>}
        <Button kind="secondary" onClick={close}>Schließen</Button>
        <Button onClick={() => save()} loading={saving} disabled={!d.platforms.length} title="Speichern (⌘S)">{post ? "Speichern" : "Beitrag anlegen"}</Button>
      </>}>
      {postId && !post ? <div className="py-20 flex justify-center"><Spinner size={22} /></div> : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6">
          {/* ---------------- linke Spalte: Inhalt */}
          <div className="min-w-0">
            <Input label="Titel" placeholder="Arbeitstitel, z. B. „Sommer-Launch Teaser“" value={d.title} onChange={(e) => set("title", e.target.value)} />

            <div className="text-[12.5px] font-medium text-fg-muted mb-1.5">Plattformen</div>
            <div className="flex flex-wrap gap-1.5 mb-4" role="group" aria-label="Plattformen">
              {PLATFORMS.map((p) => {
                const on = d.platforms.includes(p.id);
                return (
                  <button key={p.id} aria-pressed={on} onClick={() => { playUi(on ? "toggleOff" : "toggleOn"); set("platforms", on ? d.platforms.filter((x) => x !== p.id) : [...d.platforms, p.id]); }}
                    className={cx("press inline-flex items-center gap-1.5 h-8 pl-1.5 pr-2.5 rounded-full text-[12.5px] font-medium border transition-all", on ? "text-fg-strong" : "text-fg-muted border-[var(--separator)] opacity-70 hover:opacity-100")}
                    style={on ? { borderColor: p.color, background: `color-mix(in oklab, ${p.color} 14%, transparent)` } : undefined}>
                    <PlatformDot id={p.id} size={20} />{p.label}{on && <Check size={13} />}
                  </button>
                );
              })}
            </div>

            {/* Text mit Tabs je Plattform */}
            <div className="flex items-center gap-1 mb-1.5 flex-wrap">
              <TabBtn active={tab === "all"} onClick={() => setTab("all")}>Haupttext</TabBtn>
              {d.platforms.map((pl) => (
                <TabBtn key={pl} active={tab === pl} onClick={() => setTab(pl)}>
                  <PlatformDot id={pl} size={14} />{PLATFORM[pl].label}{d.variants[pl]?.trim() && <span className="w-1.5 h-1.5 rounded-full bg-brand" title="eigener Text" />}
                </TabBtn>
              ))}
            </div>
            <textarea ref={bodyRef} value={curText} onChange={(e) => setCurText(e.target.value)} aria-label="Beitragstext"
              placeholder={tab === "all" ? "Was möchtest du teilen? Hashtags einfach mit # schreiben." : `Eigener Text für ${PLATFORM[tab].label} – leer lassen, um den Haupttext zu übernehmen.${tab === "youtube" ? " (YouTube: Videotitel)" : ""}`}
              className="field resize-y min-h-[170px] text-[14px] leading-relaxed" />
            {/* Zähler je Plattform */}
            <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 mb-3" data-testid="char-counters">
              {d.platforms.map((pl) => {
                const t = textFor({ ...d }, pl); const n = countChars(t, pl); const lim = PLATFORM[pl].limit; const r = n / lim;
                return (
                  <span key={pl} className={cx("inline-flex items-center gap-1.5 text-[12px] tabular-nums", r > 1 ? "text-danger font-semibold" : r > 0.9 ? "text-warn" : "text-fg-muted")} title={`${PLATFORM[pl].label}${PLATFORM[pl].limitLabel ? ` (${PLATFORM[pl].limitLabel})` : ""}`}>
                    <Ring pct={Math.min(1, r)} color={r > 1 ? "var(--danger)" : r > 0.9 ? "var(--warn)" : PLATFORM[pl].color} />
                    {PLATFORM[pl].label}{PLATFORM[pl].limitLabel ? ` ${PLATFORM[pl].limitLabel}` : ""} {n}/{lim}
                  </span>
                );
              })}
            </div>
            {suggestions.length > 0 && (
              <div className="mb-4">
                <div className="text-[12px] text-fg-subtle mb-1.5 flex items-center gap-1"><Hash size={12} />Häufig genutzt</div>
                <div className="flex flex-wrap gap-1">
                  {suggestions.map((t) => <button key={t.tag} onClick={() => insertTag(t.tag)} className="press h-6 px-2 rounded-md text-[12px] bg-bg-3 text-fg hover:bg-bg-active border border-[var(--separator)]">#{t.tag}<span className="text-fg-subtle ml-1 tabular-nums">{t.count}</span></button>)}
                </div>
              </div>
            )}

            {/* Medien */}
            <div className="text-[12.5px] font-medium text-fg-muted mb-1.5">Medien</div>
            <div className="flex flex-wrap gap-2 mb-4">
              {d.media.map((m) => (
                <div key={m.id} className="relative w-20 h-20 rounded-xl overflow-hidden bg-bg-3 group border border-[var(--separator)]">
                  {m.mime?.startsWith("image/") ? <img src={fileUrl(m.id)} alt={m.name} className="w-full h-full object-cover" /> : <div className="w-full h-full flex flex-col items-center justify-center text-fg-muted text-[10px] p-1 text-center"><Film size={18} /><span className="truncate w-full">{m.name}</span></div>}
                  <button onClick={() => set("media", d.media.filter((x) => x.id !== m.id))} className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity" aria-label={`${m.name} entfernen`}><X size={12} /></button>
                </div>
              ))}
              {uploading > 0 && <div className="w-20 h-20 rounded-xl bg-bg-3 flex items-center justify-center"><Spinner /></div>}
              <button onClick={() => fileRef.current?.click()} className="w-20 h-20 rounded-xl border border-dashed border-[var(--separator)] flex flex-col items-center justify-center gap-1 text-[11px] text-fg-muted hover:bg-bg-hover hover:text-fg-strong transition-colors"><ImagePlus size={18} />Hochladen</button>
              <button onClick={() => setPicker(true)} className="w-20 h-20 rounded-xl border border-dashed border-[var(--separator)] flex flex-col items-center justify-center gap-1 text-[11px] text-fg-muted hover:bg-bg-hover hover:text-fg-strong transition-colors"><FolderOpen size={18} />Datenträger</button>
              <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
            </div>

            <div className="grid grid-cols-2 gap-x-3">
              <Input label="Geplant für" type="datetime-local" value={toLocalInput(d.scheduled_at)} onChange={(e) => set("scheduled_at", e.target.value ? new Date(e.target.value).toISOString() : null)} hint={d.scheduled_at ? "Erinnerung zum Zeitpunkt" : undefined} />
              <Select label="Zuständig" value={d.assignee_id ?? ""} onChange={(e: any) => set("assignee_id", e.target.value || null)}>
                <option value="">Niemand</option>
                {members.map((m: any) => <option key={m.id} value={m.id}>{m.nick || m.display_name}{m.id === me?.id ? " (ich)" : ""}</option>)}
              </Select>
              <Input label="Kampagne" placeholder="z. B. Sommer 2027" value={d.campaign} onChange={(e) => set("campaign", e.target.value)} />
              <Input label="Schlagwörter" hint="mit Komma" placeholder="intern, produkt" value={d.tags.join(", ")} onChange={(e) => set("tags", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} />
            </div>
            <Textarea label="Notizen fürs Team" value={d.notes} onChange={(e: any) => set("notes", e.target.value)} placeholder="Briefing, Ideen, Links …" className="min-h-[64px]" />
            {!post && <Select label="Status" value={d.status} onChange={(e: any) => set("status", e.target.value)}>{STATUSES.filter((s) => ["idee", "entwurf"].includes(s.id)).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</Select>}
          </div>

          {/* ---------------- rechte Spalte: Vorschau, Freigabe, Veröffentlichen */}
          <div className="min-w-0 flex flex-col gap-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="section-label">Vorschau</span>
                <div className="flex gap-1">{d.platforms.map((pl) => (
                  <button key={pl} onClick={() => setPreview(pl)} aria-pressed={preview === pl} className={cx("rounded-[7px] p-0.5 transition-all", preview === pl ? "ring-2 ring-brand" : "opacity-60 hover:opacity-100")} title={PLATFORM[pl].label}><PlatformDot id={pl} size={18} /></button>
                ))}</div>
              </div>
              {d.platforms.length ? <Preview platform={preview} draft={d} guild={guild} /> : <div className="text-[12.5px] text-fg-subtle">Wähle mindestens eine Plattform.</div>}
            </div>

            <ApprovalBox post={post} dirty={dirty} canApprove={!!canApprove} requester={requester} approver={approver} meId={me?.id} onAction={approval} />

            {post && <PublishBox post={post} draft={d} conns={conns} onDone={() => { onSaved(); loadPost(post.id); }} />}

            {post && <Comments post={post} onAdded={() => loadPost(post.id)} />}
          </div>
        </div>
      )}
      <AnimatePresence>{picker && <MediaPicker gid={gid} onClose={() => setPicker(false)} onPick={(m) => { if (!d.media.some((x) => x.id === m.id)) set("media", [...d.media, m]); setPicker(false); }} />}</AnimatePresence>
    </Sheet>
  );
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} aria-pressed={active} className={cx("inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-[12.5px] font-medium transition-colors", active ? "bg-bg-active text-fg-strong" : "text-fg-muted hover:text-fg hover:bg-bg-hover")}>{children}</button>;
}
function Ring({ pct, color }: { pct: number; color: string }) {
  const r = 6, c = 2 * Math.PI * r;
  return <svg width="16" height="16" viewBox="0 0 16 16" className="-rotate-90"><circle cx="8" cy="8" r={r} fill="none" stroke="var(--separator)" strokeWidth="2.2" /><circle cx="8" cy="8" r={r} fill="none" stroke={color} strokeWidth="2.2" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} strokeLinecap="round" /></svg>;
}

// ------------------------------------------------------------------ Vorschau (stilisiert, ohne Markenlogos)
function Preview({ platform, draft, guild }: { platform: PlatformId; draft: Draft; guild: any }) {
  const P = PLATFORM[platform];
  const text = textFor(draft, platform);
  const img = draft.media.find((m) => m.mime?.startsWith("image/"));
  const vertical = P.aspect < 1;
  const over = countChars(text, platform) > P.limit;
  const shown = text.length > 260 ? text.slice(0, 260) + " … mehr" : text;
  const Media = (
    <div className="relative w-full overflow-hidden bg-bg-3" style={{ aspectRatio: String(P.aspect) }}>
      {img ? <img src={fileUrl(img.id)} alt="" className="absolute inset-0 w-full h-full object-cover" />
        : <div className="absolute inset-0" style={{ background: `linear-gradient(135deg, color-mix(in oklab, ${P.color} 55%, #222), color-mix(in oklab, ${P.color} 20%, #111))` }}><div className="absolute inset-0 flex items-center justify-center text-white/70 text-[11px]">{P.aspectLabel} · kein Bild</div></div>}
      {(platform === "tiktok" || platform === "youtube") && <div className="absolute inset-0 flex items-center justify-center"><div className="w-11 h-11 rounded-full bg-black/45 backdrop-blur flex items-center justify-center text-white"><Play size={18} fill="currentColor" /></div></div>}
    </div>
  );
  const head = (
    <div className="flex items-center gap-2 px-3 py-2.5">
      <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[12px] font-semibold" style={{ background: `linear-gradient(135deg, var(--brand), color-mix(in oklab, var(--brand) 55%, #000))` }}>{guild.name.slice(0, 1)}</div>
      <div className="min-w-0 leading-tight"><div className="text-[12.5px] font-semibold text-fg-strong truncate">{guild.name}</div><div className="text-[10.5px] text-fg-subtle">{P.label} · {draft.scheduled_at ? fmtWhen(draft.scheduled_at) : "Entwurf"}</div></div>
    </div>
  );
  const body = <div className={cx("px-3 py-2 text-[12.5px] whitespace-pre-wrap break-words", over ? "text-danger" : "text-fg")}>{renderTags(shown) || <span className="text-fg-subtle">Noch kein Text</span>}</div>;
  return (
    <motion.div key={platform} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={spring} data-testid="preview"
      className={cx("rounded-2xl overflow-hidden border border-[var(--separator)] bg-bg-1 shadow-2 mx-auto", vertical ? "max-w-[230px]" : "w-full")}>
      {vertical ? (
        <div className="relative">{Media}
          <div className="absolute inset-x-0 bottom-0 p-3 pt-10 text-white text-[12px]" style={{ background: "linear-gradient(transparent, rgb(0 0 0 / .75))" }}>
            <div className="font-semibold mb-0.5">@{guild.name.toLowerCase().replace(/\s+/g, "")}</div>
            <div className="line-clamp-3 whitespace-pre-wrap">{text || "Noch kein Text"}</div>
          </div>
        </div>
      ) : platform === "youtube" ? (
        <>{Media}<div className="p-3"><div className={cx("text-[13px] font-semibold line-clamp-2", over ? "text-danger" : "text-fg-strong")}>{text || "Videotitel"}</div><div className="text-[11px] text-fg-subtle mt-1">{guild.name} · 0 Aufrufe</div></div></>
      ) : platform === "x" || platform === "linkedin" || platform === "facebook" ? (
        <>{head}{body}{draft.media.length > 0 && <div className="px-3 pb-2"><div className="rounded-xl overflow-hidden">{Media}</div></div>}
          <div className="flex justify-around px-3 py-2 text-fg-subtle border-t border-[var(--separator)]"><MessageCircle size={15} /><Repeat2 size={15} /><Heart size={15} /><Send size={15} /></div></>
      ) : (
        <>{head}{Media}<div className="flex gap-3 px-3 pt-2.5 text-fg-strong"><Heart size={17} /><MessageCircle size={17} /><Send size={17} /><Bookmark size={17} className="ml-auto" /></div>{body}</>
      )}
    </motion.div>
  );
}
function renderTags(t: string) {
  const parts = t.split(/(#[\p{L}\p{N}_]+)/u);
  return parts.map((p, i) => (p.startsWith("#") ? <span key={i} className="text-info">{p}</span> : p));
}

// ------------------------------------------------------------------ Freigabe
function ApprovalBox({ post, dirty, canApprove, requester, approver, meId, onAction }: { post: Post | null; dirty: boolean; canApprove: boolean; requester?: any; approver?: any; meId?: string; onAction: (a: "request" | "approve" | "changes" | "withdraw", note?: string) => void }) {
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState(false);
  const s = post?.status ?? "idee";
  return (
    <div className="surface p-4" data-testid="approval-box">
      <div className="section-label mb-2">Freigabe</div>
      {s === "in_pruefung" ? (
        <>
          <div className="flex items-center gap-2 text-[13px] text-fg mb-3"><Clock size={15} className="text-warn" />{requester ? <>{requester.display_name} bittet um Freigabe</> : "Wartet auf Freigabe"}</div>
          {canApprove ? (
            <>
              <Collapse open={asking}><Textarea placeholder="Was soll geändert werden?" value={note} onChange={(e: any) => setNote(e.target.value)} className="min-h-[60px]" /></Collapse>
              <div className="flex gap-2">
                <Button kind="success" icon={<Check size={14} />} onClick={() => onAction("approve")}>Freigeben</Button>
                <Button kind="secondary" icon={<MessageSquareWarning size={14} />} onClick={() => (asking && note.trim() ? (onAction("changes", note), setAsking(false), setNote("")) : setAsking(true))}>{asking ? "Senden" : "Änderungen"}</Button>
              </div>
            </>
          ) : post?.approval_requested_by === meId ? (
            <><p className="text-[12.5px] text-fg-muted mb-3">Eine Kollegin oder ein Kollege muss freigeben.</p><Button size="sm" kind="ghost" icon={<Undo2 size={13} />} onClick={() => onAction("withdraw")}>Anfrage zurückziehen</Button></>
          ) : null}
        </>
      ) : s === "freigegeben" || s === "geplant" || s === "veroeffentlicht" ? (
        <div className="flex items-center gap-2 text-[13px] text-fg"><CircleCheck size={16} className="text-ok" />Freigegeben{approver ? ` von ${approver.display_name}` : ""}{post?.approved_at ? ` · ${new Date(post.approved_at).toLocaleDateString("de-DE")}` : ""}</div>
      ) : (
        <>
          <p className="text-[12.5px] text-fg-muted mb-3">Vier Augen sehen mehr: Bitte dein Team, den Beitrag vor dem Veröffentlichen freizugeben.</p>
          <Button icon={<Send size={14} />} onClick={() => onAction("request")} disabled={!post && !dirty}>Freigabe anfordern</Button>
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Veröffentlichen
function PublishBox({ post, draft, conns, onDone }: { post: Post; draft: Draft; conns: any[]; onDone: () => void }) {
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const [urls, setUrls] = useState<Record<string, string>>({});
  const mark = async (pl: PlatformId) => {
    try {
      await api(`/social/posts/${post.id}/published`, { body: { platform: pl, url: urls[pl] || "" } });
      playUi("complete"); toast(`Auf ${PLATFORM[pl].label} als veröffentlicht markiert`, { kind: "success" }); onDone();
    } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const copyOpen = async (pl: PlatformId) => {
    const t = textFor(draft, pl);
    try { await navigator.clipboard.writeText(t); } catch { /* Fallback unten */ }
    window.open(PLATFORM[pl].compose(t), "_blank", "noopener");
    setOpened({ ...opened, [pl]: true });
    toast(`Text kopiert – ${PLATFORM[pl].label} geöffnet`, { kind: "success" });
  };
  const connectedFor = (pl: PlatformId) => conns.some((c) => (c.provider === pl || ((pl === "instagram" || pl === "facebook") && c.provider === "meta")) && c.status === "active");
  const notApproved = !["freigegeben", "geplant", "veroeffentlicht"].includes(post.status);
  return (
    <div className="surface p-4" data-testid="publish-box">
      <div className="section-label mb-2">Veröffentlichen</div>
      {notApproved && <div className="flex gap-2 text-[12px] text-fg-muted mb-3"><Info size={14} className="shrink-0 mt-px" />Noch nicht freigegeben – du kannst trotzdem veröffentlichen.</div>}
      <div className="flex flex-col gap-2.5">
        {post.platforms.map((pl) => {
          const done = pl in (post.published_urls ?? {});
          return (
            <div key={pl} className="rounded-xl border border-[var(--separator)] p-2.5">
              <div className="flex items-center gap-2">
                <PlatformDot id={pl} size={20} />
                <span className="text-[13px] font-medium text-fg-strong flex-1">{PLATFORM[pl].label}</span>
                {done ? <Badge tone="ok"><Check size={11} />Veröffentlicht</Badge>
                  : <Button size="sm" kind="secondary" icon={<Copy size={12} />} onClick={() => copyOpen(pl)}>Kopieren & öffnen</Button>}
              </div>
              {done && post.published_urls[pl] && <a href={post.published_urls[pl]} target="_blank" rel="noreferrer" className="text-[12px] text-brand hover:underline flex items-center gap-1 mt-1.5 truncate"><ExternalLink size={11} />{post.published_urls[pl]}</a>}
              {!done && connectedFor(pl) && <div className="text-[11.5px] text-fg-subtle mt-1.5">Konto ist verbunden – direktes Veröffentlichen über die API ist für {PLATFORM[pl].label} noch nicht implementiert.</div>}
              <Collapse open={!done && !!opened[pl]}>
                <div className="flex gap-1.5 mt-2">
                  <input className="field h-8 text-[12.5px] flex-1" placeholder="Link zum Beitrag (optional)" value={urls[pl] ?? ""} onChange={(e) => setUrls({ ...urls, [pl]: e.target.value })} />
                  <Button size="sm" kind="success" onClick={() => mark(pl)}>Erledigt</Button>
                </div>
              </Collapse>
              {!done && !opened[pl] && <button className="text-[11.5px] text-fg-subtle hover:text-fg mt-1.5" onClick={() => setOpened({ ...opened, [pl]: true })}>Schon gepostet? Als veröffentlicht markieren</button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Kommentare
const KIND_LABEL: Record<string, string> = { approval_request: "bittet um Freigabe", approved: "hat freigegeben", changes_requested: "wünscht Änderungen", published: "hat veröffentlicht" };
function Comments({ post, onAdded }: { post: Post & { comments: Comment[] }; onAdded: () => void }) {
  const [text, setText] = useState("");
  const send = async () => {
    if (!text.trim()) return;
    try { await api(`/social/posts/${post.id}/comments`, { body: { body: text } }); setText(""); playUi("send"); onAdded(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  return (
    <div>
      <div className="section-label mb-2">Verlauf & Kommentare</div>
      <div className="flex flex-col gap-2.5 mb-2.5">
        {post.comments.map((c) => (
          <div key={c.id} className="flex gap-2.5">
            <Avatar user={{ display_name: c.display_name ?? "?", avatar_url: c.avatar_url, accent_color: c.accent_color }} size={24} />
            <div className="min-w-0 flex-1">
              <div className="text-[12px] text-fg-muted"><span className="font-semibold text-fg-strong">{c.display_name ?? "Gelöscht"}</span>{KIND_LABEL[c.kind] ? ` ${KIND_LABEL[c.kind]}` : ""} · {new Date(c.created_at).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })}</div>
              <div className={cx("text-[13px] whitespace-pre-wrap break-words", c.kind === "changes_requested" ? "text-warn" : c.kind === "approved" ? "text-ok" : "text-fg")}>{c.body}</div>
            </div>
          </div>
        ))}
        {!post.comments.length && <div className="text-[12px] text-fg-subtle">Noch keine Kommentare.</div>}
      </div>
      <div className="flex gap-1.5">
        <input className="field h-8 text-[13px] flex-1" placeholder="Kommentar schreiben …" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") send(); }} />
        <Button size="sm" kind="secondary" onClick={send} disabled={!text.trim()}>Senden</Button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Medien aus dem Datenträger
function MediaPicker({ gid, onClose, onPick }: { gid: string; onClose: () => void; onPick: (m: Media) => void }) {
  const [files, setFiles] = useState<any[] | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    const t = setTimeout(() => api(`/guilds/${gid}/files?q=${encodeURIComponent(q || ".")}`).then((r) => setFiles(r.files.filter((f: any) => /^(image|video)\//.test(f.mime)))).catch(() => setFiles([])), 200);
    return () => clearTimeout(t);
  }, [gid, q]);
  const list = useMemo(() => files ?? [], [files]);
  return (
    <Modal title="Aus dem Datenträger" size="lg" onClose={onClose} icon={<FolderOpen size={18} />}>
      <input className="field mb-3" placeholder="Dateien suchen …" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      {!files ? <div className="py-10 flex justify-center"><Spinner /></div> : !list.length ? <div className="text-center text-[13px] text-fg-muted py-10">Keine Bilder oder Videos gefunden.</div> : (
        <div className="grid grid-cols-4 gap-2 max-h-[55vh] overflow-y-auto">
          {list.map((f) => (
            <button key={f.id} onClick={() => onPick({ id: f.id, name: f.name, mime: f.mime, size: f.size })} className="press group rounded-xl overflow-hidden border border-[var(--separator)] hover:ring-2 hover:ring-brand text-left">
              <div className="aspect-square bg-bg-3">{f.mime.startsWith("image/") ? <img src={fileUrl(f.id)} alt="" className="w-full h-full object-cover" loading="lazy" /> : <div className="w-full h-full flex items-center justify-center text-fg-muted"><Film size={22} /></div>}</div>
              <div className="text-[11px] text-fg-muted truncate px-1.5 py-1">{f.name}</div>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
