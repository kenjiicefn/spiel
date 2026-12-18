import { t as tr } from "../i18n";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, FileText, Plus, Trash2, Pencil, Bold, Italic, Heading2, List, ListChecks, Code, Link2, Quote, ChevronRight, Search, Check, Loader2, Columns2, Eye, PenLine, BookOpen, FilePlus2, History, MessageSquare, Download, Printer, LayoutTemplate, BookmarkPlus } from "lucide-react";
import { useDeepLink } from "../deeplink";
import { flushSync } from "react-dom";
import { api, getSocket, fmtTime, ApiError } from "../api";
import { useCollab, sectionAt, mapPos } from "../workspace/collab/useCollab";
import { PresenceBar, EditingNotice } from "../workspace/collab/PresenceBar";
import { RemoteCarets } from "../workspace/collab/RemoteCarets";
import { DocConflictDialog, type DocConflict } from "../workspace/collab/ConflictDialogs";
import { renderMarkdown } from "../markdown";
import { useStore, can, P, type Channel } from "../store";
import { toast, Button, IconButton, EmptyState, Skeleton, confirmDialog, Kbd } from "../components/ui";
import { motion, AnimatePresence, springSnappy, spring } from "../design/motion";
import { playUi } from "../design/sounds";
import { VersionsModal, CommentsSheet, Backlinks, TemplateModal, SlashMenu, slashFilter, exportMarkdown, printDoc, linkifyWiki, type SlashItem } from "../workspace/DocsExtras";
import { Modal, Input } from "../components/ui";

const UNTITLED = "Unbenannte Seite";
type Doc = { id: string; title: string; updated_at: string; updated_by_name?: string; content?: string };
type Mode = "write" | "split" | "preview";
type SaveState = "saved" | "dirty" | "saving" | "error";

// ---------------------------------------------------------------- Seitenbaum (Titel „Bereich/Seite“ = Unterseite)
type TreeNode = { path: string; name: string; doc?: Doc; children: TreeNode[] };
function buildTree(docs: Doc[]): TreeNode[] {
  const root: TreeNode = { path: "", name: "", children: [] };
  const byPath = new Map<string, TreeNode>([["", root]]);
  const ensure = (path: string): TreeNode => {
    if (byPath.has(path)) return byPath.get(path)!;
    const parts = path.split("/");
    const parent = ensure(parts.slice(0, -1).join("/"));
    const n: TreeNode = { path, name: parts[parts.length - 1], children: [] };
    parent.children.push(n); byPath.set(path, n);
    return n;
  };
  for (const d of docs) {
    const path = d.title.split("/").map((s) => s.trim()).filter(Boolean).join("/") || d.title;
    const n = ensure(path);
    if (!n.doc) n.doc = d; else ensure(path + " (" + d.id.slice(-4) + ")").doc = d;
  }
  const sort = (ns: TreeNode[]) => { ns.sort((a, b) => a.name.localeCompare(b.name, "de", { numeric: true })); ns.forEach((n) => sort(n.children)); };
  sort(root.children);
  return root.children;
}

function headingsOf(md: string) {
  const out: { level: number; text: string; id: string }[] = [];
  let fence = false;
  const seen = new Map<string, number>();
  for (const line of md.split("\n")) {
    if (/^\s*```/.test(line)) { fence = !fence; continue; }
    if (fence) continue;
    const m = /^(#{1,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const text = m[2].replace(/[*_`~]/g, "");
    let id = "h-" + text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
    const n = seen.get(id) ?? 0; seen.set(id, n + 1); if (n) id += "-" + n;
    out.push({ level: m[1].length, text, id });
  }
  return out;
}

export default function DocsView({ channel }: { channel: Channel }) {
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [cur, setCur] = useState<any>(null);
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState("");
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState<Mode>(() => (localStorage.getItem("nexus.docmode") as Mode) || "split");
  const [save, setSave] = useState<SaveState>("saved");
  const [filter, setFilter] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [mList, setMList] = useState(true); // mobil: Seitenliste oder Seite
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentCount, setCommentCount] = useState(0);
  const [tplOpen, setTplOpen] = useState(false);
  const [saveTpl, setSaveTpl] = useState<string | null>(null);
  const [hits, setHits] = useState<{ id: string; title: string; snippet: string }[] | null>(null);
  const [slash, setSlash] = useState<{ start: number; query: string; index: number; top: number } | null>(null);
  const { allEmojis, guildId, me } = useStore();
  const canEdit = can(channel.permissions, P.MANAGE_DATA);
  const busy = useRef(false);
  const curId = useRef<string | null>(null); // synchron gesetzt: die Seite, die gerade geöffnet wird/ist (State hinkt hinterher)
  const openSeq = useRef(0); // nur die jüngste open()-Anfrage darf den Zustand setzen
  const taRef = useRef<HTMLTextAreaElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const saveTimer = useRef(0);
  const lastSaved = useRef({ content: "", title: "" });
  // Live-Zusammenarbeit: Revision des Servers, auf der mein Entwurf aufbaut (-1 = unbekannt → Server führt zusammen)
  const baseRev = useRef(-1);
  const persistChain = useRef<Promise<unknown>>(Promise.resolve());
  const [conflict, setConflict] = useState<(DocConflict & { rev: number; theirs: string; title: string; mergedMine: string; mergedTheirs: string }) | null>(null);
  const conflictRef = useRef(false); conflictRef.current = !!conflict;
  const collab = useCollab("doc", cur?.id);
  const lastMergeToast = useRef(0);

  const load = async () => setDocs(await api(`/channels/${channel.id}/docs`));
  const open = async (id: string, startEdit = false) => {
    const seq = ++openSeq.current;
    curId.current = id;
    await flush();
    const d = await api(`/docs/${id}`).catch((e) => { if (seq === openSeq.current) curId.current = null; throw e; });
    if (seq !== openSeq.current) return; // inzwischen wurde eine andere Seite geöffnet (z. B. neue Seite angelegt)
    setCur(d); setDraft(d.content); setTitle(d.title); setEdit(startEdit); setSave("saved"); setConflict(null);
    lastSaved.current = { content: d.content, title: d.title }; baseRev.current = d.rev ?? -1;
  };
  const refresh = async (id: string) => { const d = await api(`/docs/${id}`); setCur(d); };
  useEffect(() => {
    const q = filter.trim();
    if (q.length < 2) { setHits(null); return; }
    const h = setTimeout(() => api(`/channels/${channel.id}/docs/search?q=${encodeURIComponent(q)}`).then(setHits).catch(() => setHits(null)), 220);
    return () => clearTimeout(h);
  }, [filter, channel.id]);
  useEffect(() => { setCommentCount(0); if (!cur?.id) return; api(`/docs/${cur.id}/comments`).then((l) => setCommentCount(l.filter((c: any) => !c.resolved).length)).catch(() => {}); }, [cur?.id]);
  useEffect(() => { curId.current = null; openSeq.current++; setDocs(null); setCur(null); setEdit(false); setMList(true); load(); }, [channel.id]);
  useEffect(() => { if (!curId.current && docs?.[0] && !busy.current) open(docs[0].id); }, [docs]);
  // Treffer/Benachrichtigung → Wiki-Seite direkt öffnen (nach dem Zurücksetzen oben, damit die Auswahl nicht verloren geht)
  useDeepLink({ channelId: channel.id }, (d) => { if (d.kind === "wiki") { setMList(false); open(d.id).catch(() => toast(tr("deeplink.seite_nicht_gefunden"), { kind: "warn" })); } });
  useEffect(() => {
    const s = getSocket();
    const h = (e: any) => { if (e.channelId === channel.id) { load(); if (e.docId === cur?.id && !edit) refresh(cur.id); if (e.comments && e.docId === cur?.id) api(`/docs/${cur.id}/comments`).then((l) => setCommentCount(l.filter((c: any) => !c.resolved).length)).catch(() => {}); } };
    s.on("docs:update", h); return () => { s.off("docs:update", h); };
  }, [channel.id, cur?.id, edit]);
  useEffect(() => { localStorage.setItem("nexus.docmode", mode); }, [mode]);

  // ------------------------------------------------ Speichern (Autosave + explizit)
  const effectiveTitle = (t: string, content: string) => {
    const tt = t.trim();
    if (tt && tt !== UNTITLED) return tt.slice(0, 200);
    const h = /^#\s+(.+)$/m.exec(content)?.[1]?.trim();
    return (h || tt || UNTITLED).slice(0, 200);
  };
  /** Setzt Text von außen ein (Merge-Ergebnis, Änderung anderer) und hält dabei Cursor/Auswahl an derselben Stelle. */
  const applyText = (next: string) => {
    const ta = taRef.current, old = draftRef.current;
    if (next === old) return;
    const a = ta ? mapPos(old, next, ta.selectionStart) : 0, b = ta ? mapPos(old, next, ta.selectionEnd) : 0;
    flushSync(() => setDraft(next));
    if (ta && document.activeElement === ta) ta.setSelectionRange(a, b);
  };
  const doPersist = async (): Promise<boolean> => {
    if (!cur) return true;
    const content = draftRef.current, t = effectiveTitle(titleRef.current?.value ?? title, content);
    if (content === lastSaved.current.content && t === lastSaved.current.title) { setSave("saved"); return true; }
    if (conflictRef.current) return false; // erst entscheiden, dann geht es weiter
    setSave("saving");
    try {
      const r = await api(`/docs/${cur.id}/collab`, { method: "PUT", body: { baseRev: baseRev.current, base: lastSaved.current.content, content, title: t } });
      baseRev.current = r.rev; lastSaved.current = { content: r.content, title: r.title };
      if (r.content !== content) {
        // Änderungen anderer wurden eingearbeitet
        if (draftRef.current === content) { applyText(r.content); if (Date.now() - lastMergeToast.current > 8000) { lastMergeToast.current = Date.now(); toast(tr("collab.merged_toast_anon")); } }
        else { lastSaved.current = { content, title: r.title }; baseRev.current = -1; } // inzwischen weitergetippt: nächster Speichervorgang führt wieder zusammen
      }
      setSave(draftRef.current === lastSaved.current.content ? "saved" : "dirty");
      if (r.title !== cur.title) { setCur((c: any) => c && { ...c, title: r.title, rev: r.rev }); if ((titleRef.current?.value ?? "") === t) setTitle(r.title); load(); }
      else setCur((c: any) => c && { ...c, rev: r.rev });
      return true;
    } catch (e: any) {
      if (e instanceof ApiError && e.status === 409 && e.data?.code === "conflict") { setConflict(e.data); setSave("dirty"); return false; }
      setSave("error"); toast(e.status === 429 ? tr("collab.too_fast") : e.message, { kind: "error" }); return false;
    }
  };
  // Speichern nie parallel: sonst überholt ein zweiter Vorgang die Revision des ersten
  const persist = (): Promise<boolean> => { const run = persistChain.current.then(doPersist, doPersist); persistChain.current = run.catch(() => {}); return run; };
  const resolveConflict = (kind: "mine" | "theirs") => {
    const c = conflict; if (!c) return;
    conflictRef.current = false; setConflict(null);
    baseRev.current = c.rev; lastSaved.current = { content: c.theirs, title: c.title };
    applyText(kind === "mine" ? c.mergedMine : c.mergedTheirs);
    void persist();
  };
  // Andere speichern gerade: ohne eigene Änderungen übernehme ich sofort (Cursor bleibt), mit eigenen Änderungen führt der Server zusammen
  useEffect(() => {
    if (!cur?.id || !edit) return;
    const s = getSocket(); const did = cur.id;
    const h = async (e: any) => {
      if (e.docId !== did || e.rev <= baseRev.current) return;
      const clean = () => draftRef.current === lastSaved.current.content && (titleRef.current?.value ?? lastSaved.current.title) === lastSaved.current.title;
      if (!clean()) { clearTimeout(saveTimer.current); saveTimer.current = 0; void persist(); return; }
      const d = await api(`/docs/${did}`).catch(() => null);
      if (!d || curId.current !== did) return;
      if (!clean()) { void persist(); return; }
      if (d.rev <= baseRev.current) return;
      baseRev.current = d.rev; lastSaved.current = { content: d.content, title: d.title };
      applyText(d.content); setTitle(d.title); setCur((c: any) => c && { ...c, ...d });
    };
    s.on("collab:doc", h);
    const re = () => { if (draftRef.current !== lastSaved.current.content) void persist(); }; // Verbindung wieder da: Offline-Änderungen sichern
    s.on("connect", re);
    return () => { s.off("collab:doc", h); s.off("connect", re); };
  }, [cur?.id, edit]);
  // Eigener Zustand für die anderen: bearbeite ich gerade?
  useEffect(() => { collab.send({ editing: edit, ...(edit ? {} : { section: null, cursor: null }) }); }, [edit, cur?.id]);
  const reportCursor = (ta: HTMLTextAreaElement) => collab.send({ editing: true, cursor: { a: ta.selectionStart, b: ta.selectionEnd }, section: sectionAt(ta.value, ta.selectionStart) });
  const enterEdit = () => { setDraft(cur.content); setTitle(cur.title); lastSaved.current = { content: cur.content, title: cur.title }; baseRev.current = cur.rev ?? -1; setEdit(true); };
  const draftRef = useRef(draft); draftRef.current = draft;
  const flush = async () => { if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = 0; await persist(); } };
  const schedule = () => { setSave("dirty"); clearTimeout(saveTimer.current); saveTimer.current = window.setTimeout(() => { saveTimer.current = 0; persist(); }, 1200); };
  useEffect(() => () => { clearTimeout(saveTimer.current); }, []);
  const finish = async () => {
    clearTimeout(saveTimer.current); saveTimer.current = 0;
    if (await persist()) { setEdit(false); refresh(cur.id); playUi("success"); }
  };

  const create = async (parent?: string, tpl?: { title: string; content: string }) => {
    if (!canEdit) return;
    busy.current = true;
    try {
      await flush();
      const base = tpl?.title || UNTITLED;
      const t = parent ? `${parent}/${base}` : base;
      const r = await api(`/channels/${channel.id}/docs`, { body: { title: t, content: tpl?.content ?? "" } });
      await open(r.id, true); setMList(false);
      if (parent) setCollapsed((c) => { const n = new Set(c); n.delete(parent); return n; });
      setTimeout(() => { titleRef.current?.focus(); titleRef.current?.select(); }, 60);
    } catch (e: any) { toast(e.message, { kind: "error" }); }
    finally { busy.current = false; }
    load();
  };
  const remove = async () => {
    if (!cur) return;
    if (!(await confirmDialog({ title: "Seite löschen?", text: tr("docsView.title_wird_fuer_alle_geloescht", { title: cur.title }), confirm: tr("chatChatPanel.loeschen"), danger: true }))) return;
    clearTimeout(saveTimer.current); saveTimer.current = 0;
    await api(`/docs/${cur.id}`, { method: "DELETE" });
    curId.current = null; setCur(null); setEdit(false); toast(tr("docsView.seite_geloescht"), { kind: "success" }); load();
  };

  // ------------------------------------------------ Markdown-Werkzeuge
  const apply = (kind: string) => {
    const ta = taRef.current; if (!ta) return;
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const sel = value.slice(s, e);
    let next = value, a = s, b = e;
    const wrap = (l: string, r = l, ph = "Text") => { const inner = sel || ph; next = value.slice(0, s) + l + inner + r + value.slice(e); a = s + l.length; b = a + inner.length; };
    const linePrefix = (p: string | ((i: number) => string)) => {
      const ls = value.lastIndexOf("\n", s - 1) + 1;
      const le = value.indexOf("\n", e); const end = le < 0 ? value.length : le;
      const lines = value.slice(ls, end).split("\n").map((l, i) => (typeof p === "string" ? p : p(i)) + l);
      const block = lines.join("\n");
      next = value.slice(0, ls) + block + value.slice(end); a = ls; b = ls + block.length;
    };
    switch (kind) {
      case "bold": wrap("**"); break;
      case "italic": wrap("_"); break;
      case "code": sel.includes("\n") ? wrap("```\n", "\n```", "Code") : wrap("`", "`", "Code"); break;
      case "link": { const url = "https://"; next = value.slice(0, s) + `[${sel || tr("docsView.linktext")}](${url})` + value.slice(e); a = s + (sel || tr("docsView.linktext")).length + 3; b = a + url.length; break; }
      case "h2": linePrefix("## "); break;
      case "list": linePrefix("- "); break;
      case "task": linePrefix("- [ ] "); break;
      case "quote": linePrefix("> "); break;
    }
    setDraft(next); schedule();
    requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(a, b); });
  };
  const pickSlash = (it: SlashItem) => {
    const ta = taRef.current; if (!ta || !slash) return;
    const end = ta.selectionStart;
    const nv = draft.slice(0, slash.start) + it.insert + draft.slice(end);
    const pos = slash.start + (it.cursor ?? it.insert.length);
    setDraft(nv); setSlash(null); schedule();
    requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(pos, pos); });
  };
  const detectSlash = (value: string, caret: number, ta: HTMLTextAreaElement) => {
    const ls = value.lastIndexOf("\n", caret - 1) + 1;
    const m = /(^|\s)\/([^\s/]{0,20})$/.exec(value.slice(ls, caret));
    if (!m) { setSlash(null); return; }
    const line = value.slice(0, caret).split("\n").length - 1;
    setSlash((p) => ({ start: caret - m[2].length - 1, query: m[2], index: p && p.query === m[2] ? p.index : 0, top: Math.max(8, Math.min(24 + (line + 1) * 22 - ta.scrollTop, (ta.clientHeight || 300) - 250)) }));
  };
  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (slash) {
      const items = slashFilter(slash.query);
      if (e.key === "ArrowDown") { e.preventDefault(); setSlash({ ...slash, index: (slash.index + 1) % Math.max(1, items.length) }); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setSlash({ ...slash, index: (slash.index - 1 + items.length) % Math.max(1, items.length) }); return; }
      if ((e.key === "Enter" || e.key === "Tab") && items[slash.index]) { e.preventDefault(); pickSlash(items[slash.index]); return; }
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setSlash(null); return; }
    }
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === "Tab" && !slash) {
      // Einrücken in Listen / Tab im Text
      e.preventDefault();
      const ta = e.currentTarget; const { selectionStart: s0, selectionEnd: e0, value } = ta;
      const ls = value.lastIndexOf("\n", s0 - 1) + 1; const le = value.indexOf("\n", e0); const end = le < 0 ? value.length : le;
      const block = value.slice(ls, end).split("\n").map((l) => (e.shiftKey ? l.replace(/^( {1,2}|\t)/, "") : "  " + l)).join("\n");
      setDraft(value.slice(0, ls) + block + value.slice(end)); schedule();
      requestAnimationFrame(() => ta.setSelectionRange(ls, ls + block.length));
      return;
    }
    if (mod && e.key === "s") { e.preventDefault(); flush().then(() => persist()); }
    else if (mod && e.key === "b") { e.preventDefault(); apply("bold"); }
    else if (mod && e.key === "i") { e.preventDefault(); apply("italic"); }
    else if (mod && e.key === "k") { e.preventDefault(); apply("link"); }
    else if (mod && e.shiftKey && e.key.toLowerCase() === "x") { e.preventDefault(); apply("task"); }
    else if (mod && e.altKey && e.key === "2") { e.preventDefault(); apply("h2"); }
    else if (e.key === "Enter" && !e.shiftKey) {
      // Listen fortsetzen
      const ta = e.currentTarget; const { selectionStart: s, value } = ta;
      const ls = value.lastIndexOf("\n", s - 1) + 1; const line = value.slice(ls, s);
      const m = /^(\s*)([-*+] \[[ xX]\] |[-*+] |(\d+)\. )(.*)$/.exec(line);
      if (!m) return;
      e.preventDefault();
      if (!m[4]) { const nv = value.slice(0, ls) + value.slice(s); setDraft(nv); schedule(); requestAnimationFrame(() => ta.setSelectionRange(ls, ls)); return; }
      const bullet = m[3] ? `${Number(m[3]) + 1}. ` : m[2].replace(/\[[xX]\]/, "[ ]");
      const ins = "\n" + m[1] + bullet;
      const nv = value.slice(0, s) + ins + value.slice(ta.selectionEnd);
      setDraft(nv); schedule(); requestAnimationFrame(() => ta.setSelectionRange(s + ins.length, s + ins.length));
    }
  };

  const navTo = async (href: string) => {
    if (href.startsWith("#doc:")) { setMList(false); open(href.slice(5)).catch((e) => toast(e.message, { kind: "error" })); return; }
    const title = decodeURIComponent(href.slice(8));
    if (!canEdit) { toast(tr("docsView.die_seite_title_gibt_es", { title })); return; }
    if (await confirmDialog({ title: `Seite „${title}“ anlegen?`, text: tr("docsView.dieser_verweis_zeigt_noch_ins"), confirm: tr("docsView.seite_anlegen") })) create(undefined, { title, content: "" });
  };
  const tree = useMemo(() => buildTree((docs ?? []).filter((d) => !filter || d.title.toLowerCase().includes(filter.toLowerCase()))), [docs, filter]);
  const crumbs = (cur?.title ?? "").split("/").map((s: string) => s.trim()).filter(Boolean);
  // Im Lesemodus doppelte Titelzeile („# Titel“ am Anfang) ausblenden – der Seitentitel steht schon groß darüber
  const body = useMemo(() => {
    const c: string = cur?.content ?? "";
    const m = /^\s*#\s+(.+?)\s*(\n|$)/.exec(c);
    return m && m[1].trim() === (crumbs[crumbs.length - 1] ?? "") ? c.slice(m[0].length).replace(/^\s*\n/, "") : c;
  }, [cur?.content, cur?.title]);
  const content = edit ? draft : body;
  const heads = useMemo(() => headingsOf(content), [content]);
  const words = content.trim() ? content.trim().split(/\s+/).length : 0;

  const notices = useMemo(() => {
    const seen = new Set<string>();
    return collab.peers.filter((p) => p.editing).sort((a, b) => a.name.localeCompare(b.name)).reduce<{ key: string; color: string; text: string }[]>((acc, p) => {
      if (seen.has(p.userId)) return acc; seen.add(p.userId);
      acc.push({ key: p.userId, color: p.color, text: p.section ? tr("collab.editing_section", { name: p.name, section: p.section }) : tr("collab.editing_page", { name: p.name }) });
      return acc;
    }, []);
  }, [collab.peers]);

  return (
    <div className="flex-1 flex min-w-0">
      {/* ---------------- Seitenbaum */}
      <aside className={`w-64 max-md:w-full shrink-0 flex flex-col ${mList && docs?.length !== 0 ? "" : "max-md:hidden"}`} style={{ borderRight: "1px solid var(--separator)" }}>
        <div className="h-14 px-4 flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-[9px] flex items-center justify-center text-info shrink-0" style={{ background: "color-mix(in oklab, var(--info) 16%, transparent)" }}><BookOpen size={16} /></div>
          <span className="font-semibold text-fg-strong truncate flex-1">{channel.name}</span>
          {canEdit && <IconButton label={tr("docsView.aus_vorlage_starten")} size="sm" onClick={() => setTplOpen(true)}><LayoutTemplate size={15} /></IconButton>}
          {canEdit && <IconButton label={tr("docsView.neue_seite")} size="sm" onClick={() => create()}><Plus size={16} /></IconButton>}
        </div>
        <div className="px-3 pb-2 relative">
          <Search size={13} className="absolute left-5.5 top-1/2 -translate-y-[calc(50%+4px)] text-fg-subtle pointer-events-none" style={{ left: 22 }} />
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={tr("docsView.seiten_filtern")} className="field !h-8 !pl-8 text-[13px]" aria-label={tr("docsView.seiten_filtern")} />
        </div>
        <nav className="overflow-y-auto flex-1 px-2 pb-3">
          {docs === null && Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-7 rounded-lg mb-1 mx-1" style={{ width: `${80 - i * 9}%` }} />)}
          {hits && hits.length > 0 && (
            <div className="mb-2"><div className="section-label px-3 pb-1">{tr("docsView.treffer_im_text")}</div>
              {hits.map((h) => <button key={h.id} onClick={() => { setMList(false); open(h.id); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-bg-hover"><div className="text-[13px] text-fg-strong truncate">{h.title.split("/").pop()}</div><div className="text-[11.5px] text-fg-muted line-clamp-2">{h.snippet}</div></button>)}</div>
          )}
          <TreeList nodes={tree} depth={0} curId={cur?.id} collapsed={collapsed} setCollapsed={setCollapsed} onOpen={(id) => { setMList(false); open(id); }} onAddChild={canEdit ? (p) => create(p) : undefined} />
          {docs?.length === 0 && <div className="text-[12.5px] text-fg-subtle px-3 py-2">{tr("docsView.noch_keine_seiten")}</div>}
          {docs && docs.length > 0 && !tree.length && !hits?.length && <div className="text-[12.5px] text-fg-subtle px-3 py-2">{tr("docsView.keine_seite_passt_zu_filter", { filter })}</div>}
        </nav>
      </aside>

      {/* ---------------- Inhalt */}
      <div className={`flex-1 flex flex-col min-w-0 ${mList && docs?.length ? "max-md:hidden" : ""}`}>
        {!cur && docs?.length === 0 && (
          <div className="flex-1 flex items-center justify-center">
            <EmptyState icon={<FileText size={24} />} title={tr("docsView.euer_wiki_ist_noch_leer")} text={tr("docsView.halte_ablaeufe_entscheidungen_und_wissen")}
              action={canEdit ? <div className="flex gap-2"><Button icon={<FilePlus2 size={15} />} onClick={() => create()}>{tr("docsView.erste_seite_anlegen")}</Button><Button kind="secondary" icon={<LayoutTemplate size={15} />} onClick={() => setTplOpen(true)}>{tr("tasksView.aus_vorlage")}</Button></div> : undefined} />
          </div>
        )}
        {!cur && docs === null && <div className="p-10 max-w-3xl w-full mx-auto"><Skeleton className="h-9 w-2/3 rounded-xl mb-6" />{[90, 75, 82, 60].map((w, i) => <Skeleton key={i} className="h-4 rounded mb-3" style={{ width: w + "%" }} />)}</div>}
        {cur && (
          <>
            <header className="h-14 px-3 md:px-5 flex items-center gap-2 md:gap-3 shrink-0">
              <IconButton label={tr("docsView.zur_seitenliste")} size="sm" className="md:!hidden" onClick={async () => { await flush(); setMList(true); }}><ChevronLeft size={18} /></IconButton>
              <div className="flex items-center gap-1 text-[13px] text-fg-muted min-w-0 flex-1">
                {crumbs.map((c: string, i: number) => (
                  <span key={i} className="flex items-center gap-1 min-w-0">{i > 0 && <ChevronRight size={13} className="text-fg-subtle shrink-0" />}<span className={`truncate ${i === crumbs.length - 1 ? "text-fg-strong font-medium" : ""}`}>{c}</span></span>
                ))}
              </div>
              <PresenceBar peers={collab.peers} />
              {edit && <SaveBadge state={save} />}
              {edit && (
                <ModeSwitch value={mode} onChange={setMode} />
              )}
              {canEdit && (edit
                ? <Button size="sm" icon={<Check size={14} />} onClick={finish}>{tr("chatMessageItem.speichern")}</Button>
                : <Button size="sm" kind="secondary" icon={<Pencil size={13} />} onClick={enterEdit}>{tr("chatMessageItem.bearbeiten")}</Button>)}
              <>
                <span className="relative"><IconButton label={tr("docsView.kommentare")} size="sm" onClick={() => setCommentsOpen(true)}><MessageSquare size={15} /></IconButton>
                  {commentCount > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-brand text-brand-fg text-[10px] font-semibold flex items-center justify-center tabular-nums pointer-events-none">{commentCount}</span>}</span>
                <IconButton label={tr("docsView.versionen")} size="sm" onClick={async () => { await flush(); setVersionsOpen(true); }}><History size={15} /></IconButton>
              </>
              {!edit && <>
                <IconButton label={tr("docsView.als_markdown_exportieren")} size="sm" onClick={() => exportMarkdown(cur.title, cur.content)}><Download size={15} /></IconButton>
                <IconButton label={tr("docsView.drucken_oder_als_pdf_speichern")} size="sm" onClick={() => printDoc(cur.title, cur.content, allEmojis)}><Printer size={15} /></IconButton>
                {canEdit && <IconButton label={tr("docsView.als_vorlage_speichern")} size="sm" onClick={() => setSaveTpl(crumbs[crumbs.length - 1] ?? cur.title)}><BookmarkPlus size={15} /></IconButton>}
              </>}
              {canEdit && <IconButton label={tr("docsView.seite_loeschen")} tone="danger" size="sm" onClick={remove}><Trash2 size={15} /></IconButton>}
            </header>
            <EditingNotice items={notices} />
            {!collab.connected && edit && <div className="px-4 md:px-6 pb-1.5 text-[12px] text-warn shrink-0" role="status">{tr("collab.offline")}</div>}

            {edit ? (
              <div className="flex-1 flex flex-col min-h-0">
                <div className="px-4 md:px-8 pt-2 pb-3 shrink-0">
                  <input ref={titleRef} value={title} onChange={(e) => { setTitle(e.target.value); schedule(); }} placeholder={UNTITLED} aria-label={tr("docsView.seitentitel")}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); taRef.current?.focus(); } }}
                    onFocus={() => collab.send({ editing: true, section: tr("collab.section_title"), cursor: null })}
                    className="w-full bg-transparent outline-none text-[28px] font-semibold text-fg-strong tracking-tight placeholder:text-fg-subtle" style={{ fontFamily: "var(--font-display)" }} />
                  <div className="text-[11.5px] text-fg-subtle mt-0.5">{tr("docsView.mit_im_titel_legst_du")}</div>
                </div>
                <div className="px-3 md:px-6 pb-2 shrink-0 overflow-x-auto"><MdToolbar onAction={apply} /></div>
                <div className="flex-1 flex min-h-0 mx-3 md:mx-6 mb-5 rounded-2xl relative" style={{ border: "1px solid var(--separator)" }}>
                  {slash && mode !== "preview" && <SlashMenu query={slash.query} index={slash.index} onPick={pickSlash} onHover={(i) => setSlash({ ...slash, index: i })} style={{ left: 28, top: slash.top }} />}
                  {mode !== "preview" && (
                    <div className="relative flex-1 min-w-0 flex"><textarea ref={taRef} onSelect={(e) => reportCursor(e.currentTarget)} value={draft} onChange={(e) => { setDraft(e.target.value); schedule(); detectSlash(e.target.value, e.target.selectionStart, e.target); }} onKeyDown={onKey} onBlur={() => { flush(); setTimeout(() => setSlash(null), 120); }} onClick={() => setSlash(null)} spellCheck
                      placeholder={"Schreib los … Tippe „/“ für Blöcke, [[Seite]] für Verweise.\n\n# Überschrift\n- Liste\n- [ ] Aufgabe"}
                      className="flex-1 min-w-0 p-6 font-mono text-[13.5px] leading-relaxed outline-none resize-none bg-transparent text-fg placeholder:text-fg-subtle rounded-l-2xl" style={{ background: "var(--glass-subtle)" }} />
                    <RemoteCarets taRef={taRef} text={draft} peers={collab.peers} /></div>
                  )}
                  {mode !== "write" && (
                    <div className={`flex-1 min-w-0 overflow-y-auto px-4 md:px-8 py-6 rounded-r-2xl ${mode === "split" ? "" : "max-w-3xl mx-auto"}`} style={mode === "split" ? { borderLeft: "1px solid var(--separator)" } : undefined}>
                      <Rendered md={draft} emojis={allEmojis} docs={docs ?? []} onNav={navTo} />
                      {!draft.trim() && <div className="text-fg-subtle text-[13.5px]">{tr("docsView.die_vorschau_erscheint_sobald_du")}</div>}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex-1 flex min-h-0">
                <div className="flex-1 overflow-y-auto" id="doc-scroll">
                  <motion.article key={cur.id} className="max-w-3xl mx-auto px-5 md:px-10 pt-6 pb-24" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
                    <h1 className="text-[32px] font-semibold text-fg-strong tracking-tight leading-tight" style={{ fontFamily: "var(--font-display)" }}>{crumbs[crumbs.length - 1] ?? cur.title}</h1>
                    <div className="text-[12.5px] text-fg-muted mt-2 mb-6 flex items-center gap-2 flex-wrap">
                      <span>{tr("docsView.zuletzt_bearbeitet_von")} <b className="text-fg font-medium">{cur.updated_by_name ?? tr("callcalls.unbekannt")}</b> · {fmtTime(cur.updated_at)}</span>
                      {words > 0 && <><span className="text-fg-subtle">·</span><span>{words} Wörter · {Math.max(1, Math.round(words / 200))} Min. Lesezeit</span></>}
                    </div>
                    {body.trim()
                      ? <Rendered md={body} emojis={allEmojis} docs={docs ?? []} onNav={navTo} onToggleTask={canEdit ? async (i) => {
                          let n = -1;
                          const next = cur.content.replace(/^(\s*[-*+]\s+)\[( |x|X)\]/gm, (m: string, p: string, x: string) => (++n === i ? `${p}[${x === " " ? "x" : " "}]` : m));
                          setCur({ ...cur, content: next });
                          if (next.split("[x]").length > cur.content.split("[x]").length) playUi("complete");
                          try { const r = await api(`/docs/${cur.id}/collab`, { method: "PUT", body: { baseRev: cur.rev ?? -1, base: cur.content, content: next } }); setCur((c: any) => c && { ...c, content: r.content, rev: r.rev }); }
                          catch (e: any) { toast(e instanceof ApiError && e.status === 409 ? tr("collab.save_failed_conflict") : e.message, { kind: "error" }); refresh(cur.id); }
                        } : undefined} />
                      : <div className="text-fg-muted text-[14px]">Diese Seite ist noch leer. {canEdit && <button className="text-brand hover:underline" onClick={enterEdit}>{tr("docsView.jetzt_schreiben")}</button>}</div>}
                    <Backlinks docId={cur.id} refreshKey={cur.updated_at} onOpen={(id) => open(id)} />
                  </motion.article>
                </div>
                {heads.length > 1 && <Toc heads={heads} />}
              </div>
            )}
          </>
        )}
      </div>
      {conflict && <DocConflictDialog c={conflict} onMine={() => resolveConflict("mine")} onTheirs={() => resolveConflict("theirs")} onClose={() => setConflict(null)} />}
      {versionsOpen && cur && <VersionsModal doc={edit ? { ...cur, content: draft } : cur} canEdit={canEdit} onClose={() => setVersionsOpen(false)} onRestored={() => { refresh(cur.id); load(); }} />}
      {commentsOpen && cur && <CommentsSheet doc={cur} me={me} canComment={can(channel.permissions, P.SEND_MESSAGES)} onClose={() => setCommentsOpen(false)} onCount={setCommentCount} />}
      {tplOpen && guildId && <TemplateModal guildId={guildId} canManage={canEdit} onClose={() => setTplOpen(false)} onPick={(title, content) => { setTplOpen(false); create(undefined, { title, content }); }} />}
      {saveTpl !== null && cur && guildId && <SaveTemplate name={saveTpl} onClose={() => setSaveTpl(null)} onSave={async (name) => { try { await api(`/guilds/${guildId}/doc-templates`, { body: { name, content: cur.content } }); toast(tr("crmTemplates.vorlage_gespeichert"), { kind: "success" }); setSaveTpl(null); } catch (e: any) { toast(e.message, { kind: "error" }); } }} />}
    </div>
  );
}

// ---------------------------------------------------------------- Bausteine
function TreeList({ nodes, depth, curId, collapsed, setCollapsed, onOpen, onAddChild }: { nodes: TreeNode[]; depth: number; curId?: string; collapsed: Set<string>; setCollapsed: (s: Set<string>) => void; onOpen: (id: string) => void; onAddChild?: (path: string) => void }) {
  return (
    <>
      {nodes.map((n) => {
        const isOpen = !collapsed.has(n.path);
        const active = n.doc && n.doc.id === curId;
        const toggle = () => { const s = new Set(collapsed); if (isOpen) s.add(n.path); else s.delete(n.path); setCollapsed(s); };
        return (
          <div key={n.path}>
            <div className={`group h-8 rounded-lg flex items-center gap-1 pr-1 cursor-pointer text-[13.5px] transition-colors ${active ? "bg-bg-active text-fg-strong font-medium" : "text-fg-muted hover:bg-bg-hover hover:text-fg"}`}
              style={{ paddingLeft: 6 + depth * 14 }} onClick={() => (n.doc ? onOpen(n.doc.id) : toggle())}>
              {n.children.length ? (
                <button aria-label={isOpen ? tr("tasksSheetParts.zuklappen") : tr("tasksSheetParts.aufklappen")} onClick={(e) => { e.stopPropagation(); toggle(); }} className="w-5 h-5 rounded flex items-center justify-center hover:bg-bg-hover shrink-0">
                  <motion.span animate={{ rotate: isOpen ? 90 : 0 }} transition={springSnappy} className="flex"><ChevronRight size={13} /></motion.span>
                </button>
              ) : <span className="w-5 shrink-0 flex justify-center"><FileText size={13} className="text-fg-subtle" /></span>}
              <span className={`truncate flex-1 ${n.doc ? "" : "italic"}`}>{n.name}</span>
              {onAddChild && <button aria-label={tr("docsView.unterseite_anlegen")} title={tr("docsView.unterseite_anlegen")} onClick={(e) => { e.stopPropagation(); onAddChild(n.path); }} className="w-5 h-5 rounded flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-bg-hover text-fg-muted shrink-0"><Plus size={13} /></button>}
            </div>
            <AnimatePresence initial={false}>
              {isOpen && n.children.length > 0 && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={springSnappy} className="overflow-hidden">
                  <TreeList nodes={n.children} depth={depth + 1} curId={curId} collapsed={collapsed} setCollapsed={setCollapsed} onOpen={onOpen} onAddChild={onAddChild} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </>
  );
}

function Rendered({ md, emojis, docs, onNav, onToggleTask }: { md: string; emojis: any[]; docs: Doc[]; onNav: (href: string) => void; onToggleTask?: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const html = useMemo(() => renderMarkdown(linkifyWiki(md, docs), { emojis }), [md, emojis, docs]);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const heads = headingsOf(md);
    el.querySelectorAll("h1,h2,h3").forEach((h, i) => { if (heads[i]) h.id = heads[i].id; });
    el.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach((c) => { c.disabled = !onToggleTask; c.classList.add("doc-task"); c.closest("li")?.classList.add("list-none", "-ml-5"); });
    el.querySelectorAll("a").forEach((a) => { const h = a.getAttribute("href") ?? ""; if (h.startsWith("#doc:") || h.startsWith("#newdoc:")) { a.removeAttribute("target"); a.classList.add("wikilink"); if (h.startsWith("#newdoc:")) a.classList.add("opacity-60"); } else { a.target = "_blank"; a.rel = "noreferrer"; } });
  }, [html, !!onToggleTask]);
  return (
    <div ref={ref} className="md doc-md text-[15px] leading-relaxed text-fg" dangerouslySetInnerHTML={{ __html: html }}
      onClick={(e) => {
        const t = e.target as HTMLElement;
        const a = t.closest("a");
        const href = a?.getAttribute("href") ?? "";
        if (href.startsWith("#doc:") || href.startsWith("#newdoc:")) { e.preventDefault(); onNav(href); return; }
        if (onToggleTask && t instanceof HTMLInputElement && t.type === "checkbox") {
          const all = [...(ref.current?.querySelectorAll('input[type="checkbox"]') ?? [])];
          onToggleTask(all.indexOf(t));
        }
      }} />
  );
}

function Toc({ heads }: { heads: { level: number; text: string; id: string }[] }) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const root = document.getElementById("doc-scroll"); if (!root) return;
    const obs = new IntersectionObserver((es) => { const v = es.filter((x) => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setActive(v.target.id); }, { root, rootMargin: "0px 0px -70% 0px" });
    const t = setTimeout(() => heads.forEach((h) => { const el = document.getElementById(h.id); if (el) obs.observe(el); }), 50);
    return () => { clearTimeout(t); obs.disconnect(); };
  }, [heads.map((h) => h.id).join()]);
  const min = Math.min(...heads.map((h) => h.level));
  return (
    <nav className="w-56 shrink-0 hidden xl:block pt-8 pr-5 overflow-y-auto" aria-label={tr("docsView.inhaltsverzeichnis")}>
      <div className="section-label mb-2 px-2">{tr("docsView.auf_dieser_seite")}</div>
      {heads.map((h) => (
        <button key={h.id} onClick={() => document.getElementById(h.id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
          className={`block w-full text-left text-[12.5px] leading-snug py-1 pr-2 rounded-md truncate transition-colors border-l-2 ${active === h.id ? "text-brand border-brand font-medium" : "text-fg-muted hover:text-fg-strong border-transparent"}`}
          style={{ paddingLeft: 8 + (h.level - min) * 12 }}>{h.text}</button>
      ))}
    </nav>
  );
}

function SaveBadge({ state }: { state: SaveState }) {
  const m: Record<SaveState, [ReactNode, string]> = {
    saved: [<><Check size={12} />{tr("chatChatPanel.gespeichert")}</>, "text-fg-subtle"],
    dirty: [<><span className="w-1.5 h-1.5 rounded-full bg-warn" />{tr("docsView.ungesicherte_aenderungen")}</>, "text-fg-muted"],
    saving: [<><Loader2 size={12} className="animate-spin" />{tr("docsView.sichert")}</>, "text-fg-muted"],
    error: [<>Nicht gesichert</>, "text-danger"],
  };
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span key={state} role="status" className={`text-[12px] flex items-center gap-1.5 whitespace-nowrap ${m[state][1]}`} initial={{ opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -3 }} transition={{ duration: 0.14 }}>{m[state][0]}</motion.span>
    </AnimatePresence>
  );
}

function ModeSwitch({ value, onChange }: { value: Mode; onChange: (m: Mode) => void }) {
  const opts: [Mode, typeof Eye, string][] = [["write", PenLine, "Schreiben"], ["split", Columns2, "Geteilt"], ["preview", Eye, "Vorschau"]];
  return (
    <div className="inline-flex p-0.5 rounded-[10px] bg-bg-3 border border-[var(--separator)]">
      {opts.map(([k, I, l]) => (
        <button key={k} aria-pressed={value === k} title={l} aria-label={l} onClick={() => onChange(k)}
          className={`relative h-7 w-8 flex items-center justify-center transition-colors ${value === k ? "text-fg-strong" : "text-fg-muted hover:text-fg"}`}>
          {value === k && <motion.span layoutId="doc-mode" className="absolute inset-0 rounded-lg shadow-1" style={{ background: "var(--glass-strong)" }} transition={springSnappy} />}
          <I size={14} className="relative" />
        </button>
      ))}
    </div>
  );
}

function MdToolbar({ onAction }: { onAction: (k: string) => void }) {
  const items: [string, typeof Bold, string, string?][] = [
    ["bold", Bold, "Fett", "Strg B"], ["italic", Italic, "Kursiv", "Strg I"], ["h2", Heading2, "Überschrift"], ["list", List, "Liste"],
    ["task", ListChecks, "Aufgabenliste"], ["quote", Quote, "Zitat"], ["code", Code, "Code"], ["link", Link2, "Link", "Strg K"],
  ];
  return (
    <div className="inline-flex items-center gap-0.5 p-1 rounded-xl glass-subtle" style={{ border: "1px solid var(--separator)" }} role="toolbar" aria-label={tr("chatComposer.formatierung")}>
      {items.map(([k, I, l, kb], i) => (
        <span key={k} className="flex items-center">
          {(i === 2 || i === 6) && <span className="w-px h-4 bg-[var(--separator)] mx-1" />}
          <button onMouseDown={(e) => e.preventDefault()} onClick={() => onAction(k)} aria-label={l} title={kb ? `${l} (${kb})` : l}
            className="press w-8 h-8 rounded-lg flex items-center justify-center text-fg-muted hover:text-fg-strong hover:bg-bg-hover"><I size={15} /></button>
        </span>
      ))}
      <span className="ml-2 mr-1 text-[11px] text-fg-subtle hidden lg:inline">Markdown · <Kbd>{tr("settingskit.strg")}</Kbd> <Kbd>S</Kbd> sichert</span>
    </div>
  );
}

function SaveTemplate({ name, onClose, onSave }: { name: string; onClose: () => void; onSave: (n: string) => void }) {
  const [v, setV] = useState(name);
  return (
    <Modal title={tr("docsView.als_vorlage_speichern")} subtitle={tr("docsView.der_aktuelle_inhalt_steht_allen")} size="sm" icon={<BookmarkPlus size={18} />} onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button><Button disabled={!v.trim()} onClick={() => onSave(v.trim())}>{tr("chatMessageItem.speichern")}</Button></>}>
      <Input autoFocus label={tr("tasksExtras.name_der_vorlage")} value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && v.trim()) onSave(v.trim()); }} />
    </Modal>
  );
}
