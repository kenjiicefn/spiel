import { useEffect, useState } from "react";
import { HardDrive, Folder, FileIcon, Upload, FolderPlus, Download, Trash2, ChevronRight, Search, History, Image as ImageIcon, Film, FileText } from "lucide-react";
import { api, fmtBytes, fmtTime, fileUrl, getSocket } from "../api";
import { uploadFile } from "../upload";
import { useStore, can, P, type Channel } from "../store";
import { Modal, toast } from "../components/ui";

export default function FilesView({ guildId, channel }: { guildId: string; channel: Channel }) {
  const [folder, setFolder] = useState("/");
  const [data, setData] = useState<any>(null);
  const [q, setQ] = useState("");
  const [preview, setPreview] = useState<any>(null);
  const [versions, setVersions] = useState<any[] | null>(null);
  const [extraFolders, setExtraFolders] = useState<string[]>([]);
  const [drag, setDrag] = useState(false);
  const guild = useStore((s) => s.guilds.find((g) => g.id === guildId));
  const canManage = can(guild?.permissions, P.MANAGE_DATA);
  const load = async () => setData(await api(`/guilds/${guildId}/files?folder=${encodeURIComponent(folder)}${q ? `&q=${encodeURIComponent(q)}` : ""}`));
  useEffect(() => { load(); }, [folder, guildId, q]);
  useEffect(() => {
    const s = getSocket(); const h = (e: any) => e.guildId === guildId && load();
    s.on("files:update", h); return () => { s.off("files:update", h); };
  }, [folder, guildId, q]);
  const upload = (files: FileList | File[]) => {
    for (const f of files) {
      const rel = (f as any).webkitRelativePath as string | undefined;
      const sub = rel && rel.includes("/") ? rel.split("/").slice(0, -1).join("/") : "";
      uploadFile(f, { guildId, folder: sub ? (folder === "/" ? "" : folder) + "/" + sub : folder }).then(load).catch((e) => toast(e.message));
    }
  };
  const crumbs = folder.split("/").filter(Boolean);
  const subfolders = [...new Set([...(data?.folders ?? []), ...extraFolders])];
  const icon = (m: string) => m.startsWith("image/") ? ImageIcon : m.startsWith("video/") ? Film : m.startsWith("text/") || m.includes("json") ? FileText : FileIcon;
  const usage = data?.usage;
  return (
    <div className={`flex-1 flex flex-col chat-bg min-w-0 ${drag ? "ring-4 ring-brand ring-inset" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}>
      <header className="h-12 px-4 flex items-center gap-2 shadow-[0_1px_0_rgba(0,0,0,.25)] shrink-0">
        <HardDrive size={20} className="text-fg-muted" /><span className="font-semibold text-fg-strong">{channel.name}</span>
        <div className="flex-1" />
        <div className="relative"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Dateien suchen" className="bg-bg-0 rounded px-2 py-1 text-sm w-48 outline-none" /><Search size={14} className="absolute right-2 top-2 text-fg-muted" /></div>
        <button onClick={() => { const n = prompt("Ordnername"); if (n) setExtraFolders([...extraFolders, n.replace(/\//g, "-")]); }} className="flex items-center gap-1 bg-bg-active px-3 py-1.5 rounded text-sm"><FolderPlus size={16} />Ordner</button>
        <label className="flex items-center gap-1 bg-brand text-white px-3 py-1.5 rounded text-sm cursor-pointer"><Upload size={16} />Hochladen<input type="file" multiple hidden onChange={(e) => e.target.files && upload(e.target.files)} /></label>
        <label className="flex items-center gap-1 bg-bg-active px-3 py-1.5 rounded text-sm cursor-pointer" title="Ganzen Ordner hochladen"><Folder size={16} />Ordner hochladen<input type="file" hidden {...({ webkitdirectory: "" } as any)} onChange={(e) => e.target.files && upload(e.target.files)} /></label>
      </header>
      <div className="px-4 py-2 flex items-center gap-1 text-sm">
        <button onClick={() => setFolder("/")} className="hover:underline text-fg-strong">Datenträger</button>
        {crumbs.map((c, i) => <span key={i} className="flex items-center gap-1"><ChevronRight size={14} /><button className="hover:underline" onClick={() => setFolder("/" + crumbs.slice(0, i + 1).join("/"))}>{c}</button></span>)}
        <div className="flex-1" />
        {usage && <span className="text-xs text-fg-muted">{usage.count} Dateien · {fmtBytes(usage.bytes)} belegt · {fmtBytes(usage.diskFree)} frei von {fmtBytes(usage.diskTotal)}</span>}
      </div>
      {usage && <div className="mx-4 h-1.5 bg-bg-3 rounded overflow-hidden"><div className="h-full bg-brand" style={{ width: `${Math.min(100, ((usage.diskTotal - usage.diskFree) / usage.diskTotal) * 100)}%` }} /></div>}
      <div className="flex-1 overflow-y-auto p-4">
        <table className="w-full text-sm">
          <thead className="text-xs uppercase text-fg-muted text-left"><tr><th className="pb-2">Name</th><th>Größe</th><th>Version</th><th>Hochgeladen</th><th></th></tr></thead>
          <tbody>
            {!q && subfolders.map((f) => (
              <tr key={f} className="hover:bg-bg-hover cursor-pointer" onClick={() => setFolder((folder === "/" ? "" : folder) + "/" + f)}>
                <td className="py-2 flex items-center gap-2"><Folder size={20} className="text-warn" />{f}</td><td /><td /><td /><td />
              </tr>
            ))}
            {data?.files.map((f: any) => {
              const I = icon(f.mime);
              return (
                <tr key={f.id} className="hover:bg-bg-hover group">
                  <td className="py-2"><button onClick={() => setPreview(f)} className="flex items-center gap-2 text-left hover:underline"><I size={20} className="text-brand" />{f.name}</button></td>
                  <td className="text-fg-muted">{fmtBytes(f.size)}</td>
                  <td className="text-fg-muted">v{f.version}{f.versions > 1 && <button title="Versionen" onClick={async () => setVersions(await api(`/files/${f.id}/versions`))} className="ml-1 align-middle"><History size={14} /></button>}</td>
                  <td className="text-fg-muted">{f.uploader_name} · {fmtTime(f.created_at)}</td>
                  <td className="text-right opacity-0 group-hover:opacity-100 whitespace-nowrap">
                    <a href={fileUrl(f.id, f.name) + "?download=1"} className="inline-block p-1 hover:text-fg-strong"><Download size={16} /></a>
                    {canManage && <button className="p-1 text-danger" onClick={async () => { if (confirm(`${f.name} (alle Versionen) löschen?`)) { await api(`/files/${f.id}?allVersions=1`, { method: "DELETE" }); load(); } }}><Trash2 size={16} /></button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {data && !data.files.length && !subfolders.length && <div className="text-center text-fg-muted mt-16"><HardDrive size={48} className="mx-auto mb-2" />Ziehe Dateien hierher – bis zu 50 GB pro Datei. Abgebrochene Uploads laufen beim erneuten Auswählen weiter.</div>}
      </div>
      {preview && <Preview f={preview} onClose={() => setPreview(null)} />}
      {versions && (
        <Modal title="Versionen" onClose={() => setVersions(null)}>
          {versions.map((v) => <div key={v.id} className="flex justify-between py-1.5 border-b border-bg-3"><span>v{v.version} · {fmtBytes(Number(v.size))} · {v.uploader_name}</span><a className="text-[#00a8fc]" href={fileUrl(v.id) + "?download=1"}>Download</a></div>)}
        </Modal>
      )}
    </div>
  );
}

function Preview({ f, onClose }: { f: any; onClose: () => void }) {
  const url = fileUrl(f.id, f.name);
  const [text, setText] = useState<string | null>(null);
  const isText = f.mime.startsWith("text/") || /json|xml|javascript|csv|markdown/.test(f.mime) || /\.(md|txt|ts|js|py|json|csv|yaml|yml|sh)$/.test(f.name);
  useEffect(() => { if (isText && f.size < 2e6) fetch(url, { credentials: "include" }).then((r) => r.text()).then(setText); }, [f.id]);
  return (
    <Modal title={f.name} onClose={onClose} wide footer={<a href={url + "?download=1"} className="bg-brand text-white px-4 py-2 rounded text-sm">Herunterladen ({fmtBytes(f.size)})</a>}>
      {f.mime.startsWith("image/") ? <img src={url} className="max-h-[70vh] mx-auto" />
        : f.mime.startsWith("video/") ? <video src={url} controls autoPlay className="max-h-[70vh] w-full" />
        : f.mime.startsWith("audio/") ? <audio src={url} controls autoPlay className="w-full" />
        : f.mime === "application/pdf" ? <iframe src={url} className="w-full h-[70vh] rounded bg-white" />
        : isText ? <pre className="text-xs bg-bg-0 rounded p-3 max-h-[65vh] overflow-auto whitespace-pre-wrap">{text ?? "Lade …"}</pre>
        : <div className="text-fg-muted">Keine Vorschau für diesen Dateityp.</div>}
    </Modal>
  );
}
