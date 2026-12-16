// Hashtag-Sets: gespeicherte Gruppen von Hashtags per Klick in den Text einfügen, neue aus dem aktuellen Text anlegen, verwalten.
import { t as tr } from "../../i18n";
import { useCallback, useEffect, useState } from "react";
import { Hash, Plus, Trash2, Pencil, Layers } from "lucide-react";
import { api, getSocket } from "../../api";
import { Button, Input, Modal, Textarea, toast, confirmDialog, IconButton, Spinner } from "../../components/ui";
import { playUi } from "../../design/sounds";

export type TagSet = { id: string; name: string; tags: string[] };

export function useTagSets(gid: string) {
  const [sets, setSets] = useState<TagSet[] | null>(null);
  const load = useCallback(() => api<TagSet[]>(`/guilds/${gid}/social/hashtag-sets`).then(setSets).catch(() => setSets([])), [gid]);
  useEffect(() => {
    load();
    const s = getSocket();
    const h = (e: any) => { if (e?.guildId === gid && e?.module === "social") load(); };
    s.on("hub:update", h);
    return () => { s.off("hub:update", h); };
  }, [gid, load]);
  return { sets, load };
}

export const parseTags = (s: string) => [...new Set(s.split(/[\s,;]+/).map((t) => t.replace(/^#+/, "").trim()).filter(Boolean))];

/** Kleine Leiste im Editor. */
export function HashtagSetBar({ gid, text, onInsert }: { gid: string; text: string; onInsert: (tags: string[]) => void }) {
  const { sets, load } = useTagSets(gid);
  const [dlg, setDlg] = useState<{ set?: TagSet; seed?: string } | null>(null);
  const inText = [...text.matchAll(/(^|[^\p{L}\p{N}_&])#([\p{L}\p{N}_]{2,60})/gu)].map((m) => m[2]);
  return (
    <div className="mb-4" data-testid="hashtag-sets">
      <div className="text-[12px] text-fg-muted mb-1.5 flex items-center gap-1"><Layers size={12} />{tr("socialHashtagSets.hashtag_sets")}</div>
      <div className="flex flex-wrap gap-1 items-center">
        {sets === null ? <Spinner size={13} /> : sets.map((s) => (
          <button key={s.id} onClick={() => { onInsert(s.tags); playUi("tap"); }} title={s.tags.map((t) => `#${t}`).join(" ")} data-testid="tagset-chip"
            className="press h-6 px-2 rounded-md text-[12px] bg-bg-3 text-fg hover:bg-bg-active border border-[var(--separator)]">{s.name}<span className="text-fg-muted ml-1 tabular-nums">{s.tags.length}</span></button>
        ))}
        <button onClick={() => setDlg({ seed: inText.join(" ") })} className="press h-6 px-2 rounded-md text-[12px] text-brand hover:bg-bg-hover inline-flex items-center gap-1" data-testid="tagset-new"><Plus size={12} />{inText.length ? tr("socialHashtagSets.aus_text_speichern") : tr("socialHashtagSets.neues_set")}</button>
        {sets && sets.length > 0 && <button onClick={() => setDlg({})} className="press h-6 px-2 rounded-md text-[12px] text-fg-muted hover:text-fg hover:bg-bg-hover" data-testid="tagset-manage">{tr("socialHashtagSets.verwalten")}</button>}
      </div>
      {dlg && <SetDialog gid={gid} sets={sets ?? []} seed={dlg.seed} onClose={() => { setDlg(null); load(); }} />}
    </div>
  );
}

function SetDialog({ gid, sets, seed, onClose }: { gid: string; sets: TagSet[]; seed?: string; onClose: () => void }) {
  const [name, setName] = useState(""); const [tags, setTags] = useState(seed ?? "");
  const [editing, setEditing] = useState<TagSet | null>(null);
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState(sets);
  const reload = () => api<TagSet[]>(`/guilds/${gid}/social/hashtag-sets`).then(setList).catch(() => {});
  const save = async () => {
    setBusy(true);
    try {
      if (editing) await api(`/social/hashtag-sets/${editing.id}`, { method: "PATCH", body: { name, tags: parseTags(tags) } });
      else await api(`/guilds/${gid}/social/hashtag-sets`, { body: { name, tags: parseTags(tags) } });
      playUi("success"); toast(editing ? tr("socialHashtagSets.set_gespeichert") : tr("socialHashtagSets.set_angelegt"), { kind: "success" });
      const wasNew = !editing;
      setEditing(null); setName(""); setTags(""); reload();
      if (wasNew && seed !== undefined) onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const del = async (s: TagSet) => {
    if (!(await confirmDialog({ title: tr("socialHashtagSets.set_name_loeschen_2", { name: s.name }), confirm: tr("chatChatPanel.loeschen"), danger: true }))) return;
    await api(`/social/hashtag-sets/${s.id}`, { method: "DELETE" }); reload();
  };
  return (
    <Modal title={tr("socialHashtagSets.hashtag_sets")} icon={<Hash size={18} />} onClose={onClose} size="md">
      {list.length > 0 && (
        <ul className="grid gap-1.5 mb-4">
          {list.map((s) => (
            <li key={s.id} className="surface p-2.5 flex items-start gap-2">
              <div className="min-w-0 flex-1"><div className="text-[13px] font-medium text-fg-strong">{s.name}</div><div className="text-[12px] text-fg-muted break-words">{s.tags.map((t) => `#${t}`).join(" ")}</div></div>
              <IconButton size="sm" label={`Set ${s.name} bearbeiten`} onClick={() => { setEditing(s); setName(s.name); setTags(s.tags.join(" ")); }}><Pencil size={13} /></IconButton>
              <IconButton size="sm" tone="danger" label={tr("socialHashtagSets.set_name_loeschen", { name: s.name })} onClick={() => del(s)}><Trash2 size={13} /></IconButton>
            </li>
          ))}
        </ul>
      )}
      <div className="surface p-3.5">
        <div className="text-[12.5px] font-medium text-fg-strong mb-2">{editing ? `„${editing.name}“ bearbeiten` : tr("socialHashtagSets.neues_set")}</div>
        <Input label="Name" placeholder={tr("socialHashtagSets.z_b_produktlaunch")} value={name} onChange={(e) => setName(e.target.value)} data-testid="tagset-name" />
        <Textarea label="Hashtags" placeholder="#sommer #launch #nexus" value={tags} onChange={(e: any) => setTags(e.target.value)} className="min-h-[70px]" data-testid="tagset-tags" />
        <div className="flex justify-end gap-2">
          {editing && <Button kind="ghost" onClick={() => { setEditing(null); setName(""); setTags(""); }}>{tr("chatChatDialogs.abbrechen")}</Button>}
          <Button onClick={save} loading={busy} disabled={!name.trim() || !parseTags(tags).length} data-testid="tagset-save">{editing ? tr("chatMessageItem.speichern") : tr("socialHashtagSets.set_anlegen")}</Button>
        </div>
      </div>
    </Modal>
  );
}
