// Editor-Schublade für einen Social-Beitrag: Text je Plattform mit Zeichenzähler, Hashtags, Medien, Vorschau, Freigabe, Veröffentlichen.
import { t as tr, getLocale } from "../../i18n";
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
import { PLATFORMS, PLATFORM, STATUSES, STATUS, PlatformDot, StatusPill, cx, textFor, countChars, toLocalInput, fmtWhen, usePlatformInfo, type Post, type PlatformId, type Comment, type Media } from "./shared";
import PublishPanel from "./PublishPanel";
import { HashtagSetBar } from "./HashtagSets";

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
  const pinfo = usePlatformInfo(gid);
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
      if (!quiet) { playUi(post ? "success" : "success"); toast(post ? tr("chatChatPanel.gespeichert") : tr("socialEditor.beitrag_erstellt"), { kind: "success" }); }
      if (p.approvalRevoked) toast(tr("socialEditor.inhalt_geaendert_die_freigabe_wurde"), { kind: "warn" });
      setDirty(false); onSaved();
      await loadPost(p.id);
      return p as Post;
    } catch (e: any) { toast(e.message, { kind: "error" }); return null; } finally { setSaving(false); }
  };
  const close = async () => {
    if (dirty && !(await confirmDialog({ title: "Änderungen verwerfen?", text: tr("socialEditor.du_hast_ungespeicherte_aenderungen"), confirm: tr("socialEditor.verwerfen"), danger: true }))) return;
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
      if (action === "approve") { playUi("complete"); toast(tr("socialEditor.freigegeben"), { kind: "success" }); }
      else if (action === "request") { playUi("send"); toast(tr("socialEditor.freigabe_angefordert_dein_team_wird"), { kind: "success" }); }
      else if (action === "changes") toast(tr("socialEditor.aenderungswunsch_gesendet"), { kind: "success" });
      onSaved(); loadPost(p.id);
    } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const del = async () => {
    if (!post || !(await confirmDialog({ title: "Beitrag löschen?", text: tr("socialEditor.das_kann_nicht_rueckgaengig_gemacht"), confirm: tr("chatChatPanel.loeschen"), danger: true }))) return;
    await api(`/social/posts/${post.id}`, { method: "DELETE" }); toast(tr("socialEditor.beitrag_geloescht")); onSaved(); onClose();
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
    <Sheet width={1000} onClose={close} title={<span className="flex items-center gap-2.5">{post ? tr("socialEditor.beitrag_bearbeiten") : tr("socialEditor.neuer_beitrag")}<StatusPill s={status} /></span>}
      footer={<>
        {post && <Button kind="ghost" className="text-danger mr-auto" icon={<Trash2 size={14} />} onClick={del}>{tr("chatChatPanel.loeschen")}</Button>}
        <Button kind="secondary" onClick={close}>{tr("callRoster.schliessen")}</Button>
        <Button onClick={() => save()} loading={saving} disabled={!d.platforms.length} title={tr("socialEditor.speichern_s")}>{post ? tr("chatMessageItem.speichern") : tr("socialEditor.beitrag_anlegen")}</Button>
      </>}>
      {postId && !post ? <div className="py-20 flex justify-center"><Spinner size={22} /></div> : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6">
          {/* ---------------- linke Spalte: Inhalt */}
          <div className="min-w-0">
            <Input label={tr("calendarEventDialog.titel")} placeholder={tr("socialEditor.arbeitstitel_z_b_sommer_launch")} value={d.title} onChange={(e) => set("title", e.target.value)} />

            <div className="text-[12.5px] font-medium text-fg-muted mb-1.5">{tr("socialEditor.plattformen")}</div>
            <div className="flex flex-wrap gap-1.5 mb-4" role="group" aria-label={tr("socialEditor.plattformen")}>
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
              <TabBtn active={tab === "all"} onClick={() => setTab("all")}>{tr("socialEditor.haupttext")}</TabBtn>
              {d.platforms.map((pl) => (
                <TabBtn key={pl} active={tab === pl} onClick={() => setTab(pl)}>
                  <PlatformDot id={pl} size={14} />{PLATFORM[pl].label}{d.variants[pl]?.trim() && <span className="w-1.5 h-1.5 rounded-full bg-brand" title={tr("socialEditor.eigener_text")} />}
                </TabBtn>
              ))}
            </div>
            <textarea ref={bodyRef} value={curText} onChange={(e) => setCurText(e.target.value)} aria-label={tr("socialEditor.beitragstext")}
              placeholder={tab === "all" ? tr("socialEditor.was_moechtest_du_teilen_hashtags") : tr("socialEditor.eigener_text_fuer_v_leer", { v: PLATFORM[tab].label, v2: tab === "youtube" ? " (YouTube: Videotitel)" : "" })}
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
                <div className="text-[12px] text-fg-muted mb-1.5 flex items-center gap-1"><Hash size={12} />{tr("socialEditor.haeufig_genutzt")}</div>
                <div className="flex flex-wrap gap-1">
                  {suggestions.map((t) => <button key={t.tag} onClick={() => insertTag(t.tag)} className="press h-6 px-2 rounded-md text-[12px] bg-bg-3 text-fg hover:bg-bg-active border border-[var(--separator)]">#{t.tag}<span className="text-fg-muted ml-1 tabular-nums">{t.count}</span></button>)}
                </div>
              </div>
            )}

            <HashtagSetBar gid={gid} text={curText} onInsert={(tags) => { const add = tags.filter((t) => !curText.toLowerCase().includes(`#${t}`)).map((t) => `#${t}`).join(" "); if (add) setCurText(curText + (curText && !/\s$/.test(curText) ? " " : "") + add); }} />

            {/* Medien */}
            <div className="text-[12.5px] font-medium text-fg-muted mb-1.5">{tr("connectorsHealth.medien")}</div>
            <div className="flex flex-wrap gap-2 mb-4">
              {d.media.map((m) => (
                <div key={m.id} className="relative w-20 h-20 rounded-xl overflow-hidden bg-bg-3 group border border-[var(--separator)]">
                  {m.mime?.startsWith("image/") ? <img src={fileUrl(m.id)} alt={m.name} className="w-full h-full object-cover" /> : <div className="w-full h-full flex flex-col items-center justify-center text-fg-muted text-[10px] p-1 text-center"><Film size={18} /><span className="truncate w-full">{m.name}</span></div>}
                  <button onClick={() => set("media", d.media.filter((x) => x.id !== m.id))} className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity" aria-label={`${m.name} entfernen`}><X size={12} /></button>
                </div>
              ))}
              {uploading > 0 && <div className="w-20 h-20 rounded-xl bg-bg-3 flex items-center justify-center"><Spinner /></div>}
              <button onClick={() => fileRef.current?.click()} className="w-20 h-20 rounded-xl border border-dashed border-[var(--separator)] flex flex-col items-center justify-center gap-1 text-[11px] text-fg-muted hover:bg-bg-hover hover:text-fg-strong transition-colors"><ImagePlus size={18} />{tr("guildSettings.hochladen")}</button>
              <button onClick={() => setPicker(true)} className="w-20 h-20 rounded-xl border border-dashed border-[var(--separator)] flex flex-col items-center justify-center gap-1 text-[11px] text-fg-muted hover:bg-bg-hover hover:text-fg-strong transition-colors"><FolderOpen size={18} />{tr("modals.datentraeger")}</button>
              <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
            </div>

            <div className="grid grid-cols-2 gap-x-3">
              <Input label={tr("socialEditor.geplant_fuer")} type="datetime-local" value={toLocalInput(d.scheduled_at)} onChange={(e) => set("scheduled_at", e.target.value ? new Date(e.target.value).toISOString() : null)} hint={d.scheduled_at ? tr("socialEditor.erinnerung_zum_zeitpunkt") : undefined} />
              <Select label={tr("socialEditor.zustaendig")} value={d.assignee_id ?? ""} onChange={(e: any) => set("assignee_id", e.target.value || null)}>
                <option value="">{tr("socialEditor.niemand")}</option>
                {members.map((m: any) => <option key={m.id} value={m.id}>{m.nick || m.display_name}{m.id === me?.id ? " (ich)" : ""}</option>)}
              </Select>
              <Input label={tr("socialEditor.kampagne")} placeholder={tr("socialCampaigns.z_b_sommer_2027")} value={d.campaign} onChange={(e) => set("campaign", e.target.value)} />
              <Input label={tr("socialEditor.schlagwoerter")} hint={tr("socialEditor.mit_komma")} placeholder={tr("socialEditor.intern_produkt")} value={d.tags.join(", ")} onChange={(e) => set("tags", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} />
            </div>
            <Textarea label={tr("socialEditor.notizen_fuers_team")} value={d.notes} onChange={(e: any) => set("notes", e.target.value)} placeholder={tr("socialEditor.briefing_ideen_links")} className="min-h-[64px]" />
            {!post && <Select label="Status" value={d.status} onChange={(e: any) => set("status", e.target.value)}>{STATUSES.filter((s) => ["idee", "entwurf"].includes(s.id)).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</Select>}
          </div>

          {/* ---------------- rechte Spalte: Vorschau, Freigabe, Veröffentlichen */}
          <div className="min-w-0 flex flex-col gap-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="section-label">{tr("commandPalette.vorschau")}</span>
                <div className="flex gap-1">{d.platforms.map((pl) => (
                  <button key={pl} onClick={() => setPreview(pl)} aria-pressed={preview === pl} className={cx("rounded-[7px] p-0.5 transition-all", preview === pl ? "ring-2 ring-brand" : "opacity-60 hover:opacity-100")} title={PLATFORM[pl].label}><PlatformDot id={pl} size={18} /></button>
                ))}</div>
              </div>
              {d.platforms.length ? <Preview platform={preview} draft={d} guild={guild} /> : <div className="text-[12.5px] text-fg-muted">{tr("socialEditor.waehle_mindestens_eine_plattform")}</div>}
            </div>

            <ApprovalBox post={post} dirty={dirty} canApprove={!!canApprove} requester={requester} approver={approver} meId={me?.id} onAction={approval} />

            {post && <PublishPanel post={post} draft={d} dirty={dirty} info={pinfo} onDone={() => { onSaved(); loadPost(post.id); }} />}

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
  const shown = text.length > 260 ? text.slice(0, 260) + tr("socialEditor.mehr") : text;
  const Media = (
    <div className="relative w-full overflow-hidden bg-bg-3" style={{ aspectRatio: String(P.aspect) }}>
      {img ? <img src={fileUrl(img.id)} alt="" className="absolute inset-0 w-full h-full object-cover" />
        : <div className="absolute inset-0" style={{ background: `linear-gradient(135deg, color-mix(in oklab, ${P.color} 55%, #222), color-mix(in oklab, ${P.color} 20%, #111))` }}><div className="absolute inset-0 flex items-center justify-center text-white/70 text-[11px]">{tr("socialEditor.aspectlabel_kein_bild", { aspectLabel: P.aspectLabel })}</div></div>}
      {(platform === "tiktok" || platform === "youtube") && <div className="absolute inset-0 flex items-center justify-center"><div className="w-11 h-11 rounded-full bg-black/45 backdrop-blur flex items-center justify-center text-white"><Play size={18} fill="currentColor" /></div></div>}
    </div>
  );
  const head = (
    <div className="flex items-center gap-2 px-3 py-2.5">
      <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[12px] font-semibold" style={{ background: `linear-gradient(135deg, var(--brand), color-mix(in oklab, var(--brand) 55%, #000))` }}>{guild.name.slice(0, 1)}</div>
      <div className="min-w-0 leading-tight"><div className="text-[12.5px] font-semibold text-fg-strong truncate">{guild.name}</div><div className="text-[10.5px] text-fg-muted">{P.label} · {draft.scheduled_at ? fmtWhen(draft.scheduled_at) : tr("invoicesPaper.entwurf")}</div></div>
    </div>
  );
  const body = <div className={cx("px-3 py-2 text-[12.5px] whitespace-pre-wrap break-words", over ? "text-danger" : "text-fg")}>{renderTags(shown) || <span className="text-fg-muted">{tr("socialEditor.noch_kein_text")}</span>}</div>;
  return (
    <motion.div key={platform} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={spring} data-testid="preview"
      className={cx("rounded-2xl overflow-hidden border border-[var(--separator)] bg-bg-1 shadow-2 mx-auto", vertical ? "max-w-[230px]" : "w-full")}>
      {vertical ? (
        <div className="relative">{Media}
          <div className="absolute inset-x-0 bottom-0 p-3 pt-10 text-white text-[12px]" style={{ background: "linear-gradient(transparent, rgb(0 0 0 / .75))" }}>
            <div className="font-semibold mb-0.5">@{guild.name.toLowerCase().replace(/\s+/g, "")}</div>
            <div className="line-clamp-3 whitespace-pre-wrap">{text || tr("socialEditor.noch_kein_text")}</div>
          </div>
        </div>
      ) : platform === "youtube" ? (
        <>{Media}<div className="p-3"><div className={cx("text-[13px] font-semibold line-clamp-2", over ? "text-danger" : "text-fg-strong")}>{text || tr("socialEditor.videotitel")}</div><div className="text-[11px] text-fg-muted mt-1">{tr("socialEditor.name_0_aufrufe", { name: guild.name })}</div></div></>
      ) : ["x", "linkedin", "facebook", "bluesky", "mastodon", "telegram", "discord", "wordpress"].includes(platform) ? (
        <>{head}{body}{draft.media.length > 0 && <div className="px-3 pb-2"><div className="rounded-xl overflow-hidden">{Media}</div></div>}
          <div className="flex justify-around px-3 py-2 text-fg-muted border-t border-[var(--separator)]"><MessageCircle size={15} /><Repeat2 size={15} /><Heart size={15} /><Send size={15} /></div></>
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
      <div className="section-label mb-2">{tr("guildSettings.freigabe")}</div>
      {s === "in_pruefung" ? (
        <>
          <div className="flex items-center gap-2 text-[13px] text-fg mb-3"><Clock size={15} className="text-warn" />{requester ? <>{requester.display_name} bittet um Freigabe</> : tr("socialEditor.wartet_auf_freigabe")}</div>
          {canApprove ? (
            <>
              <Collapse open={asking}><Textarea placeholder="Was soll geändert werden?" value={note} onChange={(e: any) => setNote(e.target.value)} className="min-h-[60px]" /></Collapse>
              <div className="flex gap-2">
                <Button kind="success" icon={<Check size={14} />} onClick={() => onAction("approve")}>{tr("chatMessageItem.freigeben")}</Button>
                <Button kind="secondary" icon={<MessageSquareWarning size={14} />} onClick={() => (asking && note.trim() ? (onAction("changes", note), setAsking(false), setNote("")) : setAsking(true))}>{asking ? tr("chatComposer.senden_2") : tr("chatCodePanel.aenderungen")}</Button>
              </div>
            </>
          ) : post?.approval_requested_by === meId ? (
            <><p className="text-[12.5px] text-fg-muted mb-3">{tr("socialEditor.eine_kollegin_oder_ein_kollege")}</p><Button size="sm" kind="ghost" icon={<Undo2 size={13} />} onClick={() => onAction("withdraw")}>{tr("socialEditor.anfrage_zurueckziehen")}</Button></>
          ) : null}
        </>
      ) : s === "freigegeben" || s === "geplant" || s === "veroeffentlicht" ? (
        <div className="flex items-center gap-2 text-[13px] text-fg"><CircleCheck size={16} className="text-ok" />Freigegeben{approver ? ` von ${approver.display_name}` : ""}{post?.approved_at ? ` · ${new Date(post.approved_at).toLocaleDateString(getLocale())}` : ""}</div>
      ) : (
        <>
          <p className="text-[12.5px] text-fg-muted mb-3">{tr("socialEditor.vier_augen_sehen_mehr_bitte")}</p>
          <Button icon={<Send size={14} />} onClick={() => onAction("request")} disabled={!post && !dirty}>{tr("socialEditor.freigabe_anfordern")}</Button>
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Kommentare
const KIND_LABEL: Record<string, string> = { approval_request: "bittet um Freigabe", approved: "hat freigegeben", changes_requested: tr("socialEditor.wuenscht_aenderungen"), published: tr("socialEditor.hat_veroeffentlicht") };
function Comments({ post, onAdded }: { post: Post & { comments: Comment[] }; onAdded: () => void }) {
  const [text, setText] = useState("");
  const send = async () => {
    if (!text.trim()) return;
    try { await api(`/social/posts/${post.id}/comments`, { body: { body: text } }); setText(""); playUi("send"); onAdded(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  return (
    <div>
      <div className="section-label mb-2">{tr("socialEditor.verlauf_kommentare")}</div>
      <div className="flex flex-col gap-2.5 mb-2.5">
        {post.comments.map((c) => (
          <div key={c.id} className="flex gap-2.5">
            <Avatar user={{ display_name: c.display_name ?? "?", avatar_url: c.avatar_url, accent_color: c.accent_color }} size={24} />
            <div className="min-w-0 flex-1">
              <div className="text-[12px] text-fg-muted"><span className="font-semibold text-fg-strong">{c.display_name ?? tr("socialEditor.geloescht")}</span>{KIND_LABEL[c.kind] ? ` ${KIND_LABEL[c.kind]}` : ""} · {new Date(c.created_at).toLocaleString(getLocale(), { dateStyle: "short", timeStyle: "short" })}</div>
              <div className={cx("text-[13px] whitespace-pre-wrap break-words", c.kind === "changes_requested" ? "text-warn" : c.kind === "approved" ? "text-ok" : "text-fg")}>{c.body}</div>
            </div>
          </div>
        ))}
        {!post.comments.length && <div className="text-[12px] text-fg-muted">{tr("socialEditor.noch_keine_kommentare")}</div>}
      </div>
      <div className="flex gap-1.5">
        <input className="field h-8 text-[13px] flex-1" placeholder={tr("socialEditor.kommentar_schreiben")} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") send(); }} />
        <Button size="sm" kind="secondary" onClick={send} disabled={!text.trim()}>{tr("chatComposer.senden_2")}</Button>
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
    <Modal title={tr("socialEditor.aus_dem_datentraeger")} size="lg" onClose={onClose} icon={<FolderOpen size={18} />}>
      <input className="field mb-3" placeholder={tr("socialEditor.dateien_suchen")} value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      {!files ? <div className="py-10 flex justify-center"><Spinner /></div> : !list.length ? <div className="text-center text-[13px] text-fg-muted py-10">{tr("socialEditor.keine_bilder_oder_videos_gefunden")}</div> : (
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
