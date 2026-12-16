import { t } from "../i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { HardDrive, Folder, Upload, FolderPlus, Download, Trash2, ChevronRight, Search, History, LayoutGrid, List, Pencil, X, FolderUp, ArrowUp, ArrowDown, Play, UploadCloud, Share2, FolderInput, HardDrive as Drive2 } from "lucide-react";
import { useDeepLink } from "../deeplink";
import { api, fmtBytes, fmtTime, fileUrl, getSocket } from "../api";
import { uploadFile } from "../upload";
import { useStore, can, P, type Channel } from "../store";
import { Modal, Button, IconButton, Input, Segmented, EmptyState, Skeleton, toast, confirmDialog } from "../components/ui";
import { motion, AnimatePresence, spring, springSnappy } from "../design/motion";
import { CheckBox } from "../workspace/dbShared";
import { kindOf, KIND_STYLE, KindTile } from "../workspace/fileKinds";
import { FileLightbox } from "../workspace/FileLightbox";
import { ShareModal, TrashModal, StorageModal, MoveModal } from "../workspace/FilesExtras";

type SortKey = "name" | "size" | "date";

export default function FilesView({ guildId, channel }: { guildId: string; channel: Channel }) {
  const [folder, setFolder] = useState("/");
  const [data, setData] = useState<any>(null);
  const [q, setQ] = useState("");
  const [preview, setPreview] = useState<number | null>(null);
  const [versions, setVersions] = useState<any[] | null>(null);
  const [extraFolders, setExtraFolders] = useState<string[]>([]);
  const [drag, setDrag] = useState(false);
  const [layout, setLayout] = useState<"grid" | "list">(() => (localStorage.getItem("nexus.fileslayout") as any) || "grid");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "name", dir: 1 });
  const [newFolder, setNewFolder] = useState(false);
  const [rename, setRename] = useState<any>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [shareFile, setShareFile] = useState<any>(null);
  const [trashOpen, setTrashOpen] = useState(false);
  const [storageOpen, setStorageOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const dragDepth = useRef(0);
  const guild = useStore((s) => s.guilds.find((g) => g.id === guildId));
  const canManage = can(guild?.permissions, P.MANAGE_DATA);
  const load = async () => setData(await api(`/guilds/${guildId}/files?folder=${encodeURIComponent(folder)}${q ? `&q=${encodeURIComponent(q)}` : ""}`));
  useEffect(() => { const h = setTimeout(() => load().catch((e) => toast(e.message, { kind: "error" })), q ? 220 : 0); return () => clearTimeout(h); }, [folder, guildId, q]);
  useEffect(() => { setSel(new Set()); }, [folder, q]);
  useEffect(() => { localStorage.setItem("nexus.fileslayout", layout); }, [layout]);
  useEffect(() => {
    const s = getSocket(); const h = (e: any) => e.guildId === guildId && load();
    s.on("files:update", h); return () => { s.off("files:update", h); };
  }, [folder, guildId, q]);

  const upload = (files: FileList | File[]) => {
    const list = [...files];
    if (!list.length) return;
    for (const f of list) {
      const rel = (f as any).webkitRelativePath as string | undefined;
      const sub = rel && rel.includes("/") ? rel.split("/").slice(0, -1).join("/") : "";
      uploadFile(f, { guildId, folder: sub ? (folder === "/" ? "" : folder) + "/" + sub : folder })
        .then(() => load())
        .catch((e) => toast(e.message, { kind: "error" }));
    }
  };
  const path = (name: string) => (folder === "/" ? "" : folder) + "/" + name;
  const crumbs = folder.split("/").filter(Boolean);
  const subfolders = [...new Set([...(data?.folders ?? []), ...extraFolders])].sort((a, b) => a.localeCompare(b, "de"));
  const files: any[] = useMemo(() => {
    const fs = [...(data?.files ?? [])];
    const k = sort.key;
    fs.sort((a, b) => (k === "name" ? a.name.localeCompare(b.name, "de", { numeric: true }) : k === "size" ? a.size - b.size : +new Date(a.created_at) - +new Date(b.created_at)) * sort.dir);
    return fs;
  }, [data, sort]);
  // Treffer → Ordner öffnen und die Datei in der Vorschau zeigen
  const wantFile = useRef<string | null>(null);
  useDeepLink({ channelId: channel.id }, (d) => {
    if (d.kind !== "file") return;
    wantFile.current = d.id; setQ(""); setFolder(d.folder && d.folder !== "" ? d.folder : "/");
    setTimeout(() => { wantFile.current = null; }, 8000);
  });
  useEffect(() => {
    if (!wantFile.current || !data) return;
    const i = files.findIndex((f) => f.id === wantFile.current);
    if (i >= 0) { wantFile.current = null; setPreview(i); }
  }, [data, files]);
  const usage = data?.usage;
  const selected = files.filter((f) => sel.has(f.id));
  const toggle = (id: string, v: boolean) => { const n = new Set(sel); if (v) n.add(id); else n.delete(id); setSel(n); };

  const del = async (list: any[]) => {
    if (!list.length) return;
    const ok = await confirmDialog({ title: list.length === 1 ? t("filesView.v_loeschen", { v: list[0].name }) : t("filesView.length_dateien_loeschen", { length: list.length }), text: t("filesView.die_dateien_landen_im_papierkorb"), confirm: t("chatChatPanel.loeschen"), danger: true });
    if (!ok) return;
    await Promise.all(list.map((f) => api(`/files/${f.id}?allVersions=1`, { method: "DELETE" }).catch((e) => toast(e.message, { kind: "error" }))));
    setSel(new Set()); toast(list.length === 1 ? t("filesView.datei_in_den_papierkorb_verschoben") : t("filesView.length_dateien_in_den_papierkorb", { length: list.length }), { kind: "success" }); load();
  };
  const downloadAll = (list: any[]) => list.forEach((f, i) => setTimeout(() => { const a = document.createElement("a"); a.href = fileUrl(f.id, f.name) + "?download=1"; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); }, i * 250));
  const moveTo = async (fileId: string, target: string) => {
    try { await api(`/files/${fileId}`, { method: "PATCH", body: { folder: target } }); toast(t("filesView.verschoben_nach") + (target === "/" ? t("modals.datentraeger") : target.split("/").pop()), { kind: "success" }); load(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const isFileDrag = (e: React.DragEvent) => e.dataTransfer.types.includes("Files");
  const empty = data && !files.length && !subfolders.length;

  return (
    <div className="flex-1 flex flex-col min-w-0 relative"
      onDragEnter={(e) => { if (!isFileDrag(e)) return; e.preventDefault(); dragDepth.current++; setDrag(true); }}
      onDragOver={(e) => { if (isFileDrag(e)) e.preventDefault(); }}
      onDragLeave={(e) => { if (!isFileDrag(e)) return; dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDrag(false); }}
      onDrop={(e) => { if (!isFileDrag(e)) return; e.preventDefault(); dragDepth.current = 0; setDrag(false); upload(e.dataTransfer.files); }}>
      <header className="min-h-14 px-4 md:px-5 py-1.5 flex items-center gap-x-2 sm:gap-x-3 gap-y-1 flex-wrap shrink-0">
        <div className="w-8 h-8 rounded-[9px] flex items-center justify-center shrink-0" style={{ background: "color-mix(in oklab, var(--warn) 16%, transparent)", color: "var(--warn)" }}><HardDrive size={17} /></div>
        <div className="min-w-0 max-sm:flex-1">
          <div className="font-semibold text-fg-strong tracking-tight truncate leading-tight">{channel.name}</div>
          {usage && <div className="text-[12px] text-fg-muted leading-tight tabular-nums">{usage.count} Dateien · {fmtBytes(usage.bytes)}</div>}
        </div>
        <div className="flex-1 max-sm:hidden" />
        <div className="relative w-56 hidden md:block">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("filesView.dateien_suchen")} aria-label={t("filesView.dateien_suchen")} className="field !h-8 !pl-8 text-[13px]" />
          {q && <button aria-label={t("chatChatPanel.suche_leeren")} onClick={() => setQ("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-fg-subtle hover:text-fg"><X size={13} /></button>}
        </div>
        <span className="max-sm:order-3"><Segmented size="sm" value={layout} onChange={setLayout} options={[{ value: "grid", label: <span className="flex items-center gap-1"><LayoutGrid size={13} />{t("callControls.raster")}</span> }, { value: "list", label: <span className="flex items-center gap-1"><List size={13} />{t("calendarView.liste")}</span> }]} /></span>
        <IconButton label={t("filesView.speicher")} onClick={() => setStorageOpen(true)}><Drive2 size={17} /></IconButton>
        <IconButton label={usage?.trashCount ? `Papierkorb (${usage.trashCount})` : t("filesView.papierkorb")} onClick={() => setTrashOpen(true)}><Trash2 size={17} /></IconButton>
        <IconButton label={t("filesView.neuer_ordner")} onClick={() => setNewFolder(true)}><FolderPlus size={17} /></IconButton>
        <label className="press h-9 w-9 max-sm:hidden rounded-[10px] flex items-center justify-center text-fg-muted hover:text-fg-strong hover:bg-bg-hover cursor-pointer" title={t("filesView.ganzen_ordner_hochladen")} aria-label={t("filesView.ganzen_ordner_hochladen")}>
          <FolderUp size={17} /><input type="file" hidden {...({ webkitdirectory: "" } as any)} onChange={(e) => { e.target.files && upload(e.target.files); e.target.value = ""; }} />
        </label>
        <label className="press h-9 pointer-coarse:h-11 px-3.5 rounded-[10px] text-[13.5px] font-medium flex items-center gap-2 cursor-pointer text-brand-fg max-sm:order-2 hover:brightness-110 shadow-1"
          style={{ background: "linear-gradient(180deg,color-mix(in oklab,var(--brand) 88%,white),var(--brand))" }}>
          <Upload size={15} />{t("guildSettings.hochladen")}<input type="file" multiple hidden onChange={(e) => { e.target.files && upload(e.target.files); e.target.value = ""; }} />
        </label>
      </header>

      <div className="px-4 md:px-5 pb-3 flex items-center gap-3 shrink-0">
        <nav className="flex items-center gap-0.5 text-[13.5px] min-w-0" aria-label={t("filesView.pfad")}>
          <Crumb label={t("modals.datentraeger")} active={!crumbs.length} onClick={() => setFolder("/")} onDropFile={(id) => moveTo(id, "/")} />
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-0.5 min-w-0"><ChevronRight size={14} className="text-fg-subtle shrink-0" />
              <Crumb label={c} active={i === crumbs.length - 1} onClick={() => setFolder("/" + crumbs.slice(0, i + 1).join("/"))} onDropFile={(id) => moveTo(id, "/" + crumbs.slice(0, i + 1).join("/"))} />
            </span>
          ))}
          {q && <span className="ml-2 text-fg-muted text-[12.5px]">{t("filesView.suchergebnisse_fuer_q", { q })}</span>}
        </nav>
        <div className="flex-1" />
        {usage && usage.diskTotal > 0 && (
          <div className="hidden lg:flex items-center gap-2 text-[12px] text-fg-muted tabular-nums" title={t("filesView.v_frei_von_v2", { v: fmtBytes(usage.diskFree), v2: fmtBytes(usage.diskTotal) })}>
            <div className="w-28 h-1.5 rounded-full bg-bg-3 overflow-hidden"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, ((usage.diskTotal - usage.diskFree) / usage.diskTotal) * 100)}%` }} /></div>
            {fmtBytes(usage.diskFree)} frei
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 md:px-5 pb-6">
        {!data && <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(168px, 1fr))" }}>{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-40 rounded-[14px]" />)}</div>}
        {empty && (q
          ? <EmptyState icon={<Search size={22} />} title={t("chatChatDialogs.nichts_gefunden")} text={t("filesView.keine_datei_heisst_wie_q", { q })} action={<Button kind="secondary" onClick={() => setQ("")}>{t("chatChatPanel.suche_leeren")}</Button>} />
          : <div className="mt-4 rounded-3xl border-2 border-dashed border-[var(--field-border-hover)] bg-[var(--glass-subtle)] py-10 transition-[border-color,box-shadow] duration-300 hover:border-[color-mix(in_oklab,var(--brand)_55%,transparent)] hover:shadow-[0_0_40px_-12px_color-mix(in_oklab,var(--brand)_60%,transparent)] animate-fade-in"><EmptyState icon={<UploadCloud size={26} />} title={folder === "/" ? t("filesView.euer_datentraeger_ist_leer") : t("filesView.dieser_ordner_ist_leer")} text={t("filesView.zieh_dateien_oder_ganze_ordner")} /></div>)}

        {data && !empty && layout === "grid" && (
          <>
            {!q && subfolders.length > 0 && (
              <>
                <div className="section-label mb-2">{t("filesView.ordner")}</div>
                <div className="grid gap-3 mb-6" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))" }}>
                  {subfolders.map((f) => (
                    <FolderTile key={f} name={f} hot={dropTarget === f} onOpen={() => setFolder(path(f))}
                      onDragState={(v) => setDropTarget(v ? f : null)} onDropFile={(id) => { setDropTarget(null); moveTo(id, path(f)); }} />
                  ))}
                </div>
              </>
            )}
            {files.length > 0 && <div className="section-label mb-2">{t("chatCodeCards.dateien")}</div>}
            <motion.div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(168px, 1fr))" }} initial="h" animate="s" variants={{ h: {}, s: { transition: { staggerChildren: 0.02 } } }}>
              {files.map((f, i) => (
                <FileCard key={f.id} f={f} selected={sel.has(f.id)} anySelected={sel.size > 0} canManage={canManage}
                  onSelect={(v) => toggle(f.id, v)} onOpen={() => setPreview(i)} onDelete={() => del([f])} onRename={() => setRename(f)}
                  onShare={() => setShareFile(f)} onVersions={async () => setVersions(await api(`/files/${f.id}/versions`))} />
              ))}
            </motion.div>
          </>
        )}

        {data && !empty && layout === "list" && (
          <div className="rounded-2xl border border-[var(--separator)] overflow-hidden" style={{ background: "var(--glass-subtle)" }}>
            <table className="w-full text-[13.5px] border-separate border-spacing-0">
              <thead>
                <tr className="text-left text-[12.5px] text-fg-muted">
                  <th className="w-11 h-10 border-b border-[var(--separator)]"><div className="flex justify-center"><CheckBox label={t("tasksView.alle_auswaehlen")} checked={files.length > 0 && selected.length === files.length} indeterminate={selected.length > 0 && selected.length < files.length} onChange={(v) => setSel(v ? new Set(files.map((f) => f.id)) : new Set())} /></div></th>
                  {([["name", "Name"], ["size", t("filesView.groesse")], ["date", "Hochgeladen"]] as [SortKey, string][]).map(([k, l]) => (
                    <th key={k} className={`h-10 font-medium border-b border-[var(--separator)] ${k === "size" ? "w-28 text-right pr-4" : k === "date" ? "w-64" : ""}`}>
                      <button className={`inline-flex items-center gap-1 hover:text-fg-strong ${sort.key === k ? "text-fg-strong" : ""}`} onClick={() => setSort(sort.key === k ? { key: k, dir: (sort.dir * -1) as 1 | -1 } : { key: k, dir: 1 })}>
                        {l}{sort.key === k && (sort.dir === 1 ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                      </button>
                    </th>
                  ))}
                  <th className="w-32 border-b border-[var(--separator)]" />
                </tr>
              </thead>
              <tbody>
                {!q && subfolders.map((f) => (
                  <tr key={"d" + f} className={`cursor-pointer transition-colors ${dropTarget === f ? "bg-brand/12" : "hover:bg-bg-hover"}`} onClick={() => setFolder(path(f))}
                    onDragOver={(e) => { if (e.dataTransfer.types.includes("text/file-id")) { e.preventDefault(); setDropTarget(f); } }} onDragLeave={() => setDropTarget(null)}
                    onDrop={(e) => { const id = e.dataTransfer.getData("text/file-id"); if (id) { e.preventDefault(); e.stopPropagation(); setDropTarget(null); moveTo(id, path(f)); } }}>
                    <td className="h-11 border-b border-[var(--separator)]" />
                    <td className="border-b border-[var(--separator)]"><span className="flex items-center gap-2.5 font-medium text-fg-strong"><Folder size={18} className="text-warn" fill="currentColor" fillOpacity={0.25} />{f}</span></td>
                    <td className="border-b border-[var(--separator)] text-right pr-4 text-fg-subtle">–</td>
                    <td className="border-b border-[var(--separator)]" /><td className="border-b border-[var(--separator)]" />
                  </tr>
                ))}
                {files.map((f, i) => {
                  const k = kindOf(f);
                  return (
                    <tr key={f.id} draggable onDragStart={(e) => { e.dataTransfer.setData("text/file-id", f.id); e.dataTransfer.effectAllowed = "move"; }}
                      className={`group transition-colors ${sel.has(f.id) ? "bg-brand/10" : "hover:bg-bg-hover"}`}>
                      <td className="h-11 border-b border-[var(--separator)]"><div className={`flex justify-center ${sel.has(f.id) ? "" : "opacity-0 group-hover:opacity-100"}`}><CheckBox label={t("filesView.datei_auswaehlen")} checked={sel.has(f.id)} onChange={(v) => toggle(f.id, v)} /></div></td>
                      <td className="border-b border-[var(--separator)] max-w-0">
                        <button onClick={() => setPreview(i)} className="flex items-center gap-2.5 text-left min-w-0 w-full">
                          {k === "image" ? <img src={fileUrl(f.id, f.name)} alt="" loading="lazy" className="w-7 h-7 rounded-md object-cover shrink-0" /> : <KindTile kind={k} size={28} />}
                          <span className="min-w-0"><span className="block truncate text-fg-strong hover:underline">{f.name}</span>{f.match && <span className="block truncate text-[11.5px] text-fg-muted">…{f.match}…</span>}</span>
                          {f.versions > 1 && <span className="text-[11px] text-fg-subtle shrink-0">v{f.version}</span>}
                        </button>
                      </td>
                      <td className="border-b border-[var(--separator)] text-right pr-4 text-fg-muted tabular-nums">{fmtBytes(f.size)}</td>
                      <td className="border-b border-[var(--separator)] text-fg-muted truncate">{f.uploader_name} · {fmtTime(f.created_at)}</td>
                      <td className="border-b border-[var(--separator)] pr-2">
                        <div className="flex justify-end gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <FileActions f={f} canManage={canManage} onDelete={() => del([f])} onRename={() => setRename(f)} onShare={() => setShareFile(f)} onVersions={async () => setVersions(await api(`/files/${f.id}/versions`))} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Drop-Zone */}
      <AnimatePresence>
        {drag && (
          <motion.div className="absolute inset-3 z-30 rounded-[22px] flex items-center justify-center pointer-events-none"
            style={{ background: "color-mix(in oklab, var(--brand) 10%, var(--glass-strong))", border: "2px dashed color-mix(in oklab, var(--brand) 70%, transparent)", backdropFilter: "blur(10px)" }}
            initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.985 }} transition={springSnappy}>
            <div className="flex flex-col items-center gap-3 text-center">
              <motion.div className="w-16 h-16 rounded-2xl flex items-center justify-center bg-brand text-brand-fg shadow-2" animate={{ y: [0, -6, 0] }} transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}><UploadCloud size={30} /></motion.div>
              <div className="text-[17px] font-semibold text-fg-strong">{t("settingskit.loslassen_zum_hochladen")}</div>
              <div className="text-[13px] text-fg-muted">nach {folder === "/" ? t("modals.datentraeger") : crumbs.join(" / ")}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Auswahl-Leiste */}
      <AnimatePresence>
        {selected.length > 0 && (
          <motion.div className="absolute bottom-5 left-1/2 -translate-x-1/2 glass-strong shadow-3 rounded-full pl-4 pr-1.5 h-11 flex items-center gap-1.5 z-20"
            initial={{ opacity: 0, y: 20, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.97 }} transition={spring}>
            <span className="text-[13px] font-medium text-fg-strong tabular-nums mr-2">{selected.length} ausgewählt · {fmtBytes(selected.reduce((s, f) => s + f.size, 0))}</span>
            <Button kind="ghost" size="sm" icon={<Download size={13} />} onClick={() => downloadAll(selected)}>{t("chatLightbox.herunterladen")}</Button>
            {canManage && <Button kind="ghost" size="sm" icon={<FolderInput size={13} />} onClick={() => setMoveOpen(true)}>{t("filesView.verschieben")}</Button>}
            {canManage && <Button kind="ghost" size="sm" icon={<Trash2 size={13} />} className="!text-danger" onClick={() => del(selected)}>{t("chatChatPanel.loeschen")}</Button>}
            <IconButton label={t("tasksBulkBar.auswahl_aufheben")} size="sm" onClick={() => setSel(new Set())}><X size={15} /></IconButton>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{preview != null && files[preview] && <FileLightbox files={files} index={preview} onIndex={setPreview} onClose={() => setPreview(null)} />}</AnimatePresence>
      {versions && (
        <Modal title={t("docsView.versionen")} subtitle={versions[0] ? t("filesView.alle_staende_dieser_datei") : undefined} icon={<History size={18} />} onClose={() => setVersions(null)}>
          <div className="flex flex-col">
            {versions.map((v, i) => (
              <div key={v.id} className="flex items-center gap-3 py-2.5" style={{ borderBottom: "1px solid var(--separator)" }}>
                <span className={`h-6 px-2 rounded-md text-[12px] font-semibold flex items-center tabular-nums ${i === 0 ? "bg-brand/15 text-brand" : "bg-bg-3 text-fg-muted"}`}>v{v.version}</span>
                <div className="flex-1 min-w-0 text-[13px]"><div className="text-fg">{v.uploader_name}</div><div className="text-fg-subtle text-[12px]">{fmtTime(v.created_at)} · {fmtBytes(Number(v.size))}</div></div>
                <a className="press h-8 px-3 rounded-lg text-[12.5px] font-medium text-fg-strong hover:bg-bg-hover flex items-center gap-1.5" href={fileUrl(v.id) + "?download=1"}><Download size={13} />{t("filesView.laden")}</a>
              </div>
            ))}
          </div>
        </Modal>
      )}
      {shareFile && <ShareModal file={shareFile} onClose={() => setShareFile(null)} />}
      {trashOpen && <TrashModal guildId={guildId} canManage={canManage} onClose={() => setTrashOpen(false)} onChanged={load} />}
      {storageOpen && <StorageModal guildId={guildId} onClose={() => setStorageOpen(false)} onTrash={() => { setStorageOpen(false); setTrashOpen(true); }} />}
      {moveOpen && <MoveModal count={selected.length} folders={subfolders.map(path)} current={folder} onClose={() => setMoveOpen(false)} onMove={async (to) => {
        setMoveOpen(false);
        try { await api(`/guilds/${guildId}/files/bulk`, { body: { action: "move", ids: selected.map((f) => f.id), folder: to } }); setSel(new Set()); toast(t("filesView.verschoben"), { kind: "success" }); load(); } catch (e: any) { toast(e.message, { kind: "error" }); }
      }} />}
      {newFolder && <NameDialog title={t("filesView.neuer_ordner")} label={t("filesView.name_des_ordners")} confirm="Anlegen" initial="" icon={<FolderPlus size={18} />}
        hint={t("filesView.der_ordner_bleibt_bestehen_sobald")}
        onClose={() => setNewFolder(false)} onSubmit={(n) => { const name = n.replace(/\//g, "-").trim(); if (name) { const full = path(name); api(`/guilds/${guildId}/folders`, { body: { path: full } }).then(() => load()).catch(() => {}); setExtraFolders([...extraFolders, name]); setFolder(full); } setNewFolder(false); }} />}
      {rename && <NameDialog title={t("tasksExtras.umbenennen")} label={t("filesView.dateiname")} confirm="Umbenennen" initial={rename.name} icon={<Pencil size={18} />}
        onClose={() => setRename(null)} onSubmit={async (n) => {
          const name = n.trim(); const f = rename; setRename(null);
          if (!name || name === f.name) return;
          try { await api(`/files/${f.id}`, { method: "PATCH", body: { name } }); toast(t("filesView.umbenannt"), { kind: "success" }); load(); } catch (e: any) { toast(e.message, { kind: "error" }); }
        }} />}
    </div>
  );
}

function Crumb({ label, active, onClick, onDropFile }: { label: string; active: boolean; onClick: () => void; onDropFile: (id: string) => void }) {
  const [hot, setHot] = useState(false);
  return (
    <button onClick={onClick} className={`h-7 px-2 rounded-lg truncate max-w-48 transition-colors ${active ? "text-fg-strong font-semibold" : "text-fg-muted hover:text-fg-strong hover:bg-bg-hover"} ${hot ? "bg-brand/15 text-brand" : ""}`}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("text/file-id")) { e.preventDefault(); setHot(true); } }} onDragLeave={() => setHot(false)}
      onDrop={(e) => { const id = e.dataTransfer.getData("text/file-id"); setHot(false); if (id) { e.preventDefault(); e.stopPropagation(); onDropFile(id); } }}>{label}</button>
  );
}

function FolderTile({ name, hot, onOpen, onDragState, onDropFile }: { name: string; hot: boolean; onOpen: () => void; onDragState: (v: boolean) => void; onDropFile: (id: string) => void }) {
  return (
    <motion.button onClick={onOpen} layout className={`surface lift rounded-[14px] h-14 px-3 flex items-center gap-3 text-left transition-colors ${hot ? "!border-brand" : ""}`}
      style={hot ? { background: "color-mix(in oklab, var(--brand) 12%, var(--glass-subtle))" } : undefined}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("text/file-id")) { e.preventDefault(); onDragState(true); } }} onDragLeave={() => onDragState(false)}
      onDrop={(e) => { const id = e.dataTransfer.getData("text/file-id"); if (id) { e.preventDefault(); e.stopPropagation(); onDropFile(id); } }}>
      <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: "color-mix(in oklab, var(--warn) 16%, transparent)", color: "var(--warn)" }}><Folder size={19} fill="currentColor" fillOpacity={0.3} /></div>
      <span className="font-medium text-[13.5px] text-fg-strong truncate">{name}</span>
    </motion.button>
  );
}

function FileActions({ f, canManage, onDelete, onRename, onVersions, onShare, dark }: { f: any; canManage: boolean; onDelete: () => void; onRename: () => void; onVersions: () => void; onShare?: () => void; dark?: boolean }) {
  const cls = dark ? "!text-white/90 hover:!bg-black/40" : "";
  return (
    <>
      {f.versions > 1 && <IconButton label={`${f.versions} Versionen`} size="sm" className={cls} onClick={(e) => { e.stopPropagation(); onVersions(); }}><History size={14} /></IconButton>}
      <a href={fileUrl(f.id, f.name) + "?download=1"} onClick={(e) => e.stopPropagation()} aria-label={t("chatLightbox.herunterladen")} title={t("chatLightbox.herunterladen")}
        className={`press w-7 h-7 rounded-lg inline-flex items-center justify-center text-fg-muted hover:text-fg-strong hover:bg-bg-hover ${cls}`}><Download size={14} /></a>
      {canManage && onShare && <IconButton label={t("filesView.teilen")} size="sm" className={cls} onClick={(e) => { e.stopPropagation(); onShare(); }}><Share2 size={14} /></IconButton>}
      {canManage && <IconButton label={t("tasksExtras.umbenennen")} size="sm" className={cls} onClick={(e) => { e.stopPropagation(); onRename(); }}><Pencil size={13} /></IconButton>}
      {canManage && <IconButton label={t("chatChatPanel.loeschen")} size="sm" tone="danger" className={dark ? "!text-white/90 hover:!bg-danger/70" : ""} onClick={(e) => { e.stopPropagation(); onDelete(); }}><Trash2 size={14} /></IconButton>}
    </>
  );
}

function FileCard({ f, selected, anySelected, canManage, onSelect, onOpen, onDelete, onRename, onVersions, onShare }: {
  onShare?: () => void; f: any; selected: boolean; anySelected: boolean; canManage: boolean; onSelect: (v: boolean) => void; onOpen: () => void; onDelete: () => void; onRename: () => void; onVersions: () => void;
}) {
  const k = kindOf(f);
  const st = KIND_STYLE[k];
  const url = fileUrl(f.id, f.name);
  const ext = (f.name.split(".").pop() ?? "").slice(0, 4).toUpperCase();
  return (
    <motion.div variants={{ h: { opacity: 0, y: 8 }, s: { opacity: 1, y: 0 } }} transition={spring} className="flex">
    <div draggable onDragStart={(e) => { e.dataTransfer.setData("text/file-id", f.id); e.dataTransfer.effectAllowed = "move"; }}
      onClick={(e) => { if (anySelected || e.metaKey || e.ctrlKey || e.shiftKey) onSelect(!selected); else onOpen(); }}
      className={`group surface lift flex-1 min-w-0 rounded-[14px] overflow-hidden cursor-pointer flex flex-col shadow-1 hover:shadow-2 transition-shadow ${selected ? "!border-brand" : ""}`}
      style={selected ? { boxShadow: "0 0 0 2px var(--brand)" } : undefined}>
      <div className="relative aspect-[4/3] w-full overflow-hidden flex items-center justify-center" style={{ background: `linear-gradient(160deg, color-mix(in oklab, ${st.color} 14%, var(--bg-2)), var(--bg-2))` }}>
        {k === "image" ? <img src={url} alt="" loading="lazy" draggable={false} className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
          : k === "video" ? (
            <>
              <video src={url + "#t=0.5"} preload="metadata" muted className="absolute inset-0 w-full h-full object-cover" />
              <span className="relative w-11 h-11 rounded-full flex items-center justify-center text-white" style={{ background: "rgb(0 0 0 / .45)", backdropFilter: "blur(8px)" }}><Play size={18} fill="currentColor" /></span>
            </>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <KindTile kind={k} size={52} />
              {ext && <span className="text-[10.5px] font-bold tracking-wide" style={{ color: st.color }}>{ext}</span>}
            </div>
          )}
        <div className={`absolute top-2 left-2 transition-opacity ${selected || anySelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
          <span className="flex rounded-[7px] p-[3px]" style={{ background: "var(--glass-strong)" }}><CheckBox label={t("filesView.datei_auswaehlen")} checked={selected} onChange={onSelect} /></span>
        </div>
        <div className="absolute top-1.5 right-1.5 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg p-0.5" style={{ background: "var(--glass-strong)" }} onClick={(e) => e.stopPropagation()}>
          <FileActions f={f} canManage={canManage} onDelete={onDelete} onRename={onRename} onVersions={onVersions} onShare={onShare} />
        </div>
      </div>
      <div className="px-3 py-2.5 min-w-0">
        <div className="text-[13px] font-medium text-fg-strong truncate">{f.name}</div>
        {f.match && <div className="text-[11.5px] text-fg-muted truncate">…{f.match}…</div>}
        <div className="text-[11.5px] text-fg-subtle truncate tabular-nums">{fmtBytes(f.size)} · {fmtTime(f.created_at)}{f.versions > 1 ? ` · v${f.version}` : ""}</div>
      </div>
    </div>
    </motion.div>
  );
}

function NameDialog({ title, label, confirm, initial, hint, icon, onClose, onSubmit }: { title: string; label: string; confirm: string; initial: string; hint?: string; icon?: React.ReactNode; onClose: () => void; onSubmit: (v: string) => void }) {
  const [v, setV] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { const el = ref.current; if (!el) return; el.focus(); const dot = initial.lastIndexOf("."); el.setSelectionRange(0, dot > 0 ? dot : initial.length); }, []);
  return (
    <Modal title={title} icon={icon} size="sm" onClose={onClose} footer={<><Button kind="secondary" onClick={onClose}>{t("chatChatDialogs.abbrechen")}</Button><Button disabled={!v.trim()} onClick={() => onSubmit(v)}>{confirm}</Button></>}>
      <Input ref={ref} label={label} value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && v.trim()) onSubmit(v); }} hint={undefined} />
      {hint && <p className="text-[12px] text-fg-subtle -mt-1">{hint}</p>}
    </Modal>
  );
}
