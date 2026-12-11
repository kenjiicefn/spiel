import { useEffect, useRef, useState } from "react";
import { FileText, Plus, Trash2, Eye, Pencil } from "lucide-react";
import { api, getSocket, fmtTime } from "../api";
import { renderMarkdown } from "../markdown";
import { useStore, can, P, type Channel } from "../store";
import { toast } from "../components/ui";

export default function DocsView({ channel }: { channel: Channel }) {
  const [docs, setDocs] = useState<any[]>([]);
  const [cur, setCur] = useState<any>(null);
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState("");
  const { allEmojis } = useStore();
  const canEdit = can(channel.permissions, P.MANAGE_DATA);
  const load = async () => setDocs(await api(`/channels/${channel.id}/docs`));
  const busy = useRef(false);
  const open = async (id: string, startEdit = false) => { const d = await api(`/docs/${id}`); setCur(d); setDraft(d.content); setEdit(startEdit); };
  const refresh = async (id: string) => { const d = await api(`/docs/${id}`); setCur(d); };
  useEffect(() => { load().then(() => {}); setCur(null); }, [channel.id]);
  useEffect(() => { if (!cur && docs[0] && !busy.current) open(docs[0].id); }, [docs]);
  useEffect(() => {
    const s = getSocket();
    const h = (e: any) => { if (e.channelId === channel.id) { load(); if (e.docId === cur?.id && !edit) refresh(cur.id); } };
    s.on("docs:update", h); return () => { s.off("docs:update", h); };
  }, [channel.id, cur?.id, edit]);
  const create = async () => {
    const t = prompt("Titel der neuen Seite"); if (!t) return;
    busy.current = true;
    try { const r = await api(`/channels/${channel.id}/docs`, { body: { title: t, content: `# ${t}\n\n` } }); await open(r.id, true); }
    catch (e: any) { toast(e.message); }
    finally { busy.current = false; }
    load();
  };
  const save = async () => { await api(`/docs/${cur.id}`, { method: "PATCH", body: { content: draft } }).catch((e) => toast(e.message)); setEdit(false); open(cur.id); };
  return (
    <div className="flex-1 flex min-w-0 chat-bg">
      <aside className="w-60 bg-bg-1/50 border-r border-bg-0 flex flex-col">
        <div className="h-12 px-3 flex items-center gap-2 font-semibold"><FileText size={18} />{channel.name}<div className="flex-1" />{canEdit && <button title="Neue Seite" onClick={create}><Plus size={18} /></button>}</div>
        <div className="overflow-y-auto flex-1 px-2">
          {docs.map((d) => <div key={d.id} onClick={() => open(d.id)} className={`px-2 py-1.5 rounded cursor-pointer truncate ${cur?.id === d.id ? "bg-bg-active text-fg-strong" : "text-fg-muted hover:bg-bg-hover"}`}>{d.title}</div>)}
          {!docs.length && <div className="text-sm text-fg-muted p-2">Noch keine Seiten.</div>}
        </div>
      </aside>
      <div className="flex-1 flex flex-col min-w-0">
        {cur && (
          <>
            <header className="h-12 px-6 flex items-center gap-3 shadow-[0_1px_0_rgba(0,0,0,.25)]">
              <span className="font-semibold text-fg-strong">{cur.title}</span>
              <span className="text-xs text-fg-muted">zuletzt von {cur.updated_by_name} · {fmtTime(cur.updated_at)}</span>
              <div className="flex-1" />
              {canEdit && (edit ? <><button onClick={() => setEdit(false)} className="text-sm flex items-center gap-1"><Eye size={16} />Vorschau</button><button onClick={save} className="bg-brand text-white px-3 py-1 rounded text-sm">Speichern</button></>
                : <button onClick={() => setEdit(true)} className="text-sm flex items-center gap-1"><Pencil size={16} />Bearbeiten</button>)}
              {canEdit && <button className="text-danger" onClick={async () => { if (confirm("Seite löschen?")) { await api(`/docs/${cur.id}`, { method: "DELETE" }); setCur(null); load(); } }}><Trash2 size={16} /></button>}
            </header>
            {edit ? (
              <div className="flex-1 flex min-h-0">
                <textarea value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); save(); } }}
                  className="flex-1 bg-bg-0/40 p-6 font-mono text-sm outline-none resize-none" />
                <div className="flex-1 overflow-y-auto p-6 md doc-md border-l border-bg-0" dangerouslySetInnerHTML={{ __html: renderMarkdown(draft, { emojis: allEmojis }) }} />
              </div>
            ) : <div className="flex-1 overflow-y-auto px-10 py-6 md doc-md max-w-4xl" dangerouslySetInnerHTML={{ __html: renderMarkdown(cur.content, { emojis: allEmojis }) }} />}
          </>
        )}
      </div>
    </div>
  );
}
