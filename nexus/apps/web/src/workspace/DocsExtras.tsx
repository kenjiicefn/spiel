// Wiki Plus: Versionen, Kommentare, Vorlagen, Rückverweise, Slash-Menü, Export.
import { useEffect, useMemo, useRef, useState } from "react";
import { History, MessageSquare, FileText, Check, Trash2, RotateCcw, Link2, LayoutTemplate, Send, CornerDownRight, Heading1, Heading2, Heading3, List, ListChecks, Quote, Code, Minus, Table2, CalendarDays, Info, ListOrdered } from "lucide-react";
import { api, fmtTime } from "../api";
import { Modal, Sheet, Button, IconButton, EmptyState, Spinner, Avatar, Badge, toast, confirmDialog } from "../components/ui";
import { renderMarkdown } from "../markdown";
import { playUi } from "../design/sounds";

// ---------------------------------------------------------------- Zeilen-Diff (LCS) für den Versionsvergleich
export function lineDiff(a: string, b: string): { t: "same" | "add" | "del"; s: string }[] {
  const x = a.split("\n"), y = b.split("\n");
  if (x.length * y.length > 4_000_000) return [{ t: "del", s: "(zu groß für den Vergleich)" }];
  const m = x.length, n = y.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = x[i] === y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: { t: "same" | "add" | "del"; s: string }[] = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (x[i] === y[j]) { out.push({ t: "same", s: x[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ t: "del", s: x[i++] }); else out.push({ t: "add", s: y[j++] });
  }
  while (i < m) out.push({ t: "del", s: x[i++] });
  while (j < n) out.push({ t: "add", s: y[j++] });
  return out;
}

export function VersionsModal({ doc, canEdit, onClose, onRestored }: { doc: any; canEdit: boolean; onClose: () => void; onRestored: () => void }) {
  const [list, setList] = useState<any[] | null>(null);
  const [sel, setSel] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api(`/docs/${doc.id}/versions`).then((l) => { setList(l); if (l[0]) pick(l[0].id); }).catch((e) => toast(e.message, { kind: "error" })); }, [doc.id]);
  const pick = (id: string) => api(`/docs/${doc.id}/versions/${id}`).then(setSel).catch((e) => toast(e.message, { kind: "error" }));
  const diff = useMemo(() => (sel ? lineDiff(sel.content, doc.content) : []), [sel, doc.content]);
  const changes = diff.filter((d) => d.t !== "same").length;
  const restore = async () => {
    if (!(await confirmDialog({ title: "Diese Version wiederherstellen?", text: "Der aktuelle Stand bleibt als Version erhalten – du kannst jederzeit zurück.", confirm: "Wiederherstellen" }))) return;
    setBusy(true);
    try { await api(`/docs/${doc.id}/versions/${sel.id}/restore`, { body: {} }); playUi("success"); toast("Version wiederhergestellt", { kind: "success" }); onRestored(); onClose(); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Modal title="Versionen" subtitle={`„${doc.title.split("/").pop()}“ – frühere Stände ansehen und wiederherstellen`} icon={<History size={18} />} size="xl" onClose={onClose}
      footer={<><Button kind="secondary" onClick={onClose}>Schließen</Button>{canEdit && <Button icon={<RotateCcw size={14} />} loading={busy} disabled={!sel || sel.content === doc.content} onClick={restore}>Diese Version wiederherstellen</Button>}</>}>
      {!list ? <div className="p-8 flex justify-center"><Spinner /></div> : !list.length ? <EmptyState icon={<History size={22} />} title="Noch keine Versionen" text="Ab der nächsten Änderung werden Stände gespeichert." /> : (
        <div className="grid grid-cols-[220px_1fr] gap-4 max-md:grid-cols-1 min-h-72">
          <div className="flex flex-col gap-1 max-h-[55vh] overflow-y-auto" role="listbox" aria-label="Versionen">
            {list.map((v, i) => (
              <button key={v.id} role="option" aria-selected={sel?.id === v.id} onClick={() => pick(v.id)} className={`text-left rounded-xl px-3 py-2 transition-colors ${sel?.id === v.id ? "bg-bg-active" : "hover:bg-bg-hover"}`}>
                <div className="text-[13px] text-fg-strong font-medium flex items-center gap-1.5">{fmtTime(v.at)}{i === 0 && sel?.id === v.id && sel.content === doc.content && <Badge tone="brand">aktuell</Badge>}</div>
                <div className="text-[12px] text-fg-muted truncate">{v.label || v.by_name || "Unbekannt"} · {Math.round(v.size / 100) / 10} KB</div>
              </button>
            ))}
          </div>
          <div className="min-w-0">
            {!sel ? <div className="p-8 flex justify-center"><Spinner /></div> : (
              <>
                <div className="text-[12.5px] text-fg-muted mb-2">{changes ? `${changes} Zeilen unterscheiden sich vom aktuellen Stand` : "Identisch mit dem aktuellen Stand"} · <span className="text-danger">rot = in dieser Version, jetzt entfernt</span> · <span className="text-ok">grün = seitdem neu</span></div>
                <pre className="rounded-xl border border-[var(--separator)] p-3 max-h-[50vh] overflow-auto text-[12.5px] leading-relaxed font-mono whitespace-pre-wrap bg-bg-3/40" aria-label="Vergleich">
                  {diff.map((d, i) => <div key={i} className={d.t === "add" ? "bg-ok/12 text-ok" : d.t === "del" ? "bg-danger/12 text-danger line-through decoration-danger/40" : "text-fg-muted"}>{d.t === "add" ? "+ " : d.t === "del" ? "− " : "  "}{d.s || " "}</div>)}
                </pre>
              </>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------- Kommentare
export function CommentsSheet({ doc, me, canComment, onClose, onCount }: { doc: any; me: any; canComment: boolean; onClose: () => void; onCount: (n: number) => void }) {
  const [list, setList] = useState<any[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => api(`/docs/${doc.id}/comments`).then((l) => { setList(l); onCount(l.filter((c: any) => !c.resolved).length); }).catch((e) => toast(e.message, { kind: "error" }));
  useEffect(() => { load(); }, [doc.id]);
  const send = async () => {
    if (!text.trim()) return; setBusy(true);
    try { await api(`/docs/${doc.id}/comments`, { body: { body: text.trim() } }); setText(""); playUi("send"); await load(); } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Sheet title="Kommentare" width={400} onClose={onClose}
      footer={canComment ? (
        <div className="flex gap-2 w-full items-end">
          <textarea aria-label="Kommentar schreiben" value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder="Kommentar schreiben …" className="field !h-auto py-2 flex-1 resize-none text-[13.5px]"
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } }} />
          <Button icon={<Send size={14} />} loading={busy} disabled={!text.trim()} onClick={send}>Senden</Button>
        </div>
      ) : undefined}>
      {!list ? <div className="p-6 flex justify-center"><Spinner /></div> : !list.length ? <EmptyState icon={<MessageSquare size={22} />} title="Noch keine Kommentare" text="Stell Fragen oder gib Feedback zu dieser Seite." /> : (
        <div className="flex flex-col gap-3">
          {list.map((c) => (
            <div key={c.id} className={`rounded-xl p-3 surface ${c.resolved ? "opacity-60" : ""}`}>
              <div className="flex items-center gap-2 mb-1"><Avatar user={{ id: c.user_id, display_name: c.display_name }} size={22} /><b className={`text-[13px] ${c.is_bot ? "text-claude" : "text-fg-strong"}`}>{c.display_name ?? "Unbekannt"}</b><span className="text-[11.5px] text-fg-subtle">{fmtTime(c.created_at)}</span><div className="flex-1" />
                {canComment && <IconButton label={c.resolved ? "Wieder öffnen" : "Als erledigt markieren"} size="sm" onClick={async () => { await api(`/doc-comments/${c.id}`, { method: "PATCH", body: { resolved: !c.resolved } }); load(); }}><Check size={14} className={c.resolved ? "text-ok" : ""} /></IconButton>}
                {(c.user_id === me?.id || canComment) && <IconButton label="Kommentar löschen" size="sm" tone="danger" onClick={async () => { await api(`/doc-comments/${c.id}`, { method: "DELETE" }).catch((e) => toast(e.message, { kind: "error" })); load(); }}><Trash2 size={13} /></IconButton>}</div>
              <div className="text-[13.5px] text-fg whitespace-pre-wrap break-words">{c.body}</div>
              {c.resolved && <div className="text-[11.5px] text-ok mt-1">Erledigt</div>}
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------- Rückverweise
export function Backlinks({ docId, refreshKey, onOpen }: { docId: string; refreshKey?: any; onOpen: (id: string) => void }) {
  const [list, setList] = useState<any[]>([]);
  useEffect(() => { let on = true; api(`/docs/${docId}/backlinks`).then((l) => on && setList(l)).catch(() => {}); return () => { on = false; }; }, [docId, refreshKey]);
  if (!list.length) return null;
  return (
    <section className="mt-12 pt-5" style={{ borderTop: "1px solid var(--separator)" }} aria-label="Rückverweise">
      <div className="section-label mb-2 flex items-center gap-1.5"><Link2 size={13} />Verweise auf diese Seite ({list.length})</div>
      <div className="flex flex-col gap-1.5">
        {list.map((b) => (
          <button key={b.id} onClick={() => onOpen(b.id)} className="text-left surface lift rounded-xl px-3 py-2"><div className="text-[13.5px] font-medium text-fg-strong flex items-center gap-1.5"><FileText size={13} className="text-fg-subtle" />{b.title}</div><div className="text-[12px] text-fg-muted truncate">{b.snippet}</div></button>
        ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- Vorlagen
const today = () => new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
export const BUILTIN_TEMPLATES: { name: string; description: string; content: () => string }[] = [
  { name: "Meeting-Notiz", description: "Teilnehmer, Agenda, Beschlüsse, Aufgaben", content: () => `# Meeting – ${today()}\n\n**Teilnehmer:** \n\n## Agenda\n1. \n\n## Notizen\n\n## Beschlüsse\n- \n\n## Aufgaben\n- [ ] \n` },
  { name: "Projektplan", description: "Ziel, Meilensteine, Risiken", content: () => `# Projektplan\n\n## Ziel\n\n## Meilensteine\n- [ ] Start\n- [ ] Ergebnis\n\n## Verantwortliche\n\n## Risiken\n| Risiko | Wahrscheinlichkeit | Gegenmaßnahme |\n| --- | --- | --- |\n|  |  |  |\n` },
  { name: "Anleitung", description: "Schritt-für-Schritt mit Voraussetzungen", content: () => `# Anleitung\n\n## Wofür ist das?\n\n## Voraussetzungen\n- \n\n## Schritte\n1. \n2. \n3. \n\n## Häufige Probleme\n` },
  { name: "Entscheidungslog", description: "Entscheidung, Optionen, Begründung", content: () => `# Entscheidung\n\n**Datum:** ${today()}\n\n## Frage\n\n## Optionen\n- A: \n- B: \n\n## Entscheidung\n\n## Begründung\n` },
  { name: "Wochenreview", description: "Erfolge, Probleme, Fokus nächste Woche", content: () => `# Wochenreview – ${today()}\n\n## Erfolge\n- \n\n## Probleme\n- \n\n## Fokus nächste Woche\n- [ ] \n` },
];
export function TemplateModal({ guildId, canManage, onPick, onClose }: { guildId: string; canManage: boolean; onPick: (title: string, content: string) => void; onClose: () => void }) {
  const [custom, setCustom] = useState<any[] | null>(null);
  const load = () => api(`/guilds/${guildId}/doc-templates`).then(setCustom).catch(() => setCustom([]));
  useEffect(() => { load(); }, [guildId]);
  const card = "text-left surface lift rounded-xl p-3 flex flex-col gap-0.5";
  return (
    <Modal title="Aus Vorlage starten" subtitle="Starte mit einem fertigen Gerüst." icon={<LayoutTemplate size={18} />} size="lg" onClose={onClose}>
      <div className="grid grid-cols-2 gap-2 max-sm:grid-cols-1">
        <button className={card} onClick={() => onPick("", "")}><b className="text-[13.5px] text-fg-strong">Leere Seite</b><span className="text-[12px] text-fg-muted">Ohne Vorlage beginnen</span></button>
        {BUILTIN_TEMPLATES.map((t) => <button key={t.name} className={card} onClick={() => onPick(t.name, t.content())}><b className="text-[13.5px] text-fg-strong">{t.name}</b><span className="text-[12px] text-fg-muted">{t.description}</span></button>)}
      </div>
      {!!custom?.length && <><div className="section-label mt-4 mb-2">Eigene Vorlagen</div>
        <div className="grid grid-cols-2 gap-2 max-sm:grid-cols-1">{custom.map((t) => (
          <div key={t.id} className={`${card} relative group`}><button className="text-left" onClick={() => onPick(t.name, t.content)}><b className="text-[13.5px] text-fg-strong block">{t.name}</b><span className="text-[12px] text-fg-muted">{t.description || `${t.content.length} Zeichen`}</span></button>
            {canManage && <IconButton label={`Vorlage ${t.name} löschen`} size="sm" tone="danger" className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100" onClick={async () => { await api(`/doc-templates/${t.id}`, { method: "DELETE" }); load(); }}><Trash2 size={13} /></IconButton>}</div>
        ))}</div></>}
    </Modal>
  );
}

// ---------------------------------------------------------------- Slash-Menü
export type SlashItem = { id: string; label: string; hint: string; icon: typeof List; insert: string; cursor?: number };
export const SLASH_ITEMS: SlashItem[] = [
  { id: "h1", label: "Überschrift 1", hint: "Großer Abschnitt", icon: Heading1, insert: "# " },
  { id: "h2", label: "Überschrift 2", hint: "Mittlerer Abschnitt", icon: Heading2, insert: "## " },
  { id: "h3", label: "Überschrift 3", hint: "Kleiner Abschnitt", icon: Heading3, insert: "### " },
  { id: "list", label: "Liste", hint: "Aufzählung", icon: List, insert: "- " },
  { id: "num", label: "Nummerierte Liste", hint: "1. 2. 3.", icon: ListOrdered, insert: "1. " },
  { id: "task", label: "Aufgabenliste", hint: "Abhakbare Punkte", icon: ListChecks, insert: "- [ ] " },
  { id: "quote", label: "Zitat", hint: "Hervorgehobener Text", icon: Quote, insert: "> " },
  { id: "code", label: "Code-Block", hint: "Monospace", icon: Code, insert: "```\n\n```", cursor: 4 },
  { id: "table", label: "Tabelle", hint: "3 × 2 Raster", icon: Table2, insert: "| Spalte 1 | Spalte 2 | Spalte 3 |\n| --- | --- | --- |\n|  |  |  |\n" },
  { id: "hr", label: "Trennlinie", hint: "Horizontale Linie", icon: Minus, insert: "\n---\n" },
  { id: "link", label: "Seitenverweis", hint: "[[Seite]] verlinken", icon: Link2, insert: "[[]]", cursor: 2 },
  { id: "date", label: "Heutiges Datum", hint: today(), icon: CalendarDays, insert: today() },
  { id: "note", label: "Hinweis", hint: "Hervorgehobener Kasten", icon: Info, insert: "> **Hinweis:** " },
];
export function SlashMenu({ query, index, onPick, onHover, style }: { query: string; index: number; onPick: (i: SlashItem) => void; onHover: (i: number) => void; style: React.CSSProperties }) {
  const items = slashFilter(query);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); }, [index]);
  if (!items.length) return null;
  return (
    <div ref={ref} role="listbox" aria-label="Blöcke einfügen" className="absolute z-30 w-64 max-h-64 overflow-y-auto glass-strong shadow-3 rounded-xl p-1.5 animate-pop" style={style} onMouseDown={(e) => e.preventDefault()}>
      <div className="section-label px-2 py-1">Einfügen</div>
      {items.map((it, i) => { const I = it.icon; return (
        <button key={it.id} role="option" aria-selected={i === index} onMouseEnter={() => onHover(i)} onClick={() => onPick(it)} className={`w-full flex items-center gap-2.5 px-2 h-9 rounded-lg text-left ${i === index ? "bg-bg-active" : ""}`}>
          <span className="w-6 h-6 rounded-md bg-bg-3 flex items-center justify-center text-fg-muted shrink-0"><I size={14} /></span>
          <span className="min-w-0"><span className="block text-[13px] text-fg-strong leading-tight">{it.label}</span><span className="block text-[11px] text-fg-subtle leading-tight truncate">{it.hint}</span></span>
        </button>
      ); })}
    </div>
  );
}
export const slashFilter = (q: string) => { const l = q.toLowerCase(); return SLASH_ITEMS.filter((i) => !l || i.label.toLowerCase().includes(l) || i.id.includes(l)); };

// ---------------------------------------------------------------- Export
const safeName = (t: string) => (t.split("/").pop() ?? t).replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "seite";
export function exportMarkdown(title: string, md: string) {
  const blob = new Blob([md.endsWith("\n") ? md : md + "\n"], { type: "text/markdown;charset=utf-8" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = safeName(title) + ".md";
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
/** Öffnet eine druckfertige Ansicht (Browser-Druckdialog → „Als PDF speichern“). */
export function printDoc(title: string, md: string, emojis: any[]) {
  const html = renderMarkdown(md, { emojis });
  const w = window.open("", "_blank");
  if (!w) { toast("Das Druckfenster wurde blockiert – erlaube Pop-ups für diese Seite.", { kind: "error" }); return; }
  w.document.write(`<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${esc(safeName(title))}</title><style>
    body{font:12pt/1.6 -apple-system,"Segoe UI",Helvetica,Arial,sans-serif;color:#111;max-width:760px;margin:32px auto;padding:0 24px}
    h1{font-size:24pt;margin:0 0 .4em}h2{font-size:17pt;margin:1.4em 0 .4em}h3{font-size:13.5pt}pre,code{font-family:ui-monospace,Menlo,monospace;background:#f3f3f6;border-radius:4px}
    pre{padding:10px;overflow:auto;white-space:pre-wrap}code{padding:1px 4px}blockquote{border-left:3px solid #bbb;margin-left:0;padding-left:12px;color:#444}
    table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px}img{max-width:100%}a{color:#4338ca}hr{border:0;border-top:1px solid #ccc}
    @media print{body{margin:0;padding:0}}</style></head><body><h1>${esc(title.split("/").pop() ?? title)}</h1>${html}</body></html>`);
  w.document.close(); w.focus();
  setTimeout(() => w.print(), 350);
}

/** [[Seite]] / [[Seite|Text]] → Markdown-Link auf #doc:ID (fehlende Seiten: #newdoc:Titel). */
export function linkifyWiki(md: string, docs: { id: string; title: string }[]): string {
  let fence = false;
  return md.split("\n").map((line) => {
    if (/^\s*```/.test(line)) { fence = !fence; return line; }
    if (fence) return line;
    return line.replace(/\[\[([^\]\n|]{1,200})(?:\|([^\]\n]*))?\]\]/g, (_m, t: string, label?: string) => {
      const title = t.trim(); const l = title.toLowerCase();
      const d = docs.find((x) => x.title.toLowerCase() === l) ?? docs.find((x) => (x.title.split("/").pop() ?? "").trim().toLowerCase() === l);
      const text = (label?.trim() || title).replace(/[\[\]]/g, "");
      return d ? `[${text}](#doc:${d.id})` : `[${text} ＋](#newdoc:${encodeURIComponent(title)})`;
    });
  }).join("\n");
}
