import { useEffect, useState } from "react";
import { MessagesSquare, Plus } from "lucide-react";
import { api, getSocket, fmtTime } from "../api";
import { type Channel } from "../store";
import { Modal, Btn, Input, Textarea } from "../components/ui";

export default function ForumView({ channel, openThread }: { channel: Channel; openThread: (c: any) => void }) {
  const [posts, setPosts] = useState<any[]>([]);
  const [create, setCreate] = useState(false);
  const [f, setF] = useState({ name: "", content: "", tags: "" });
  const load = async () => setPosts(await api(`/channels/${channel.id}/threads`));
  useEffect(() => { load(); }, [channel.id]);
  useEffect(() => { const s = getSocket(); const h = (e: any) => e.channelId === channel.id && load(); s.on("threads:update", h); return () => { s.off("threads:update", h); }; }, [channel.id]);
  const submit = async () => {
    const r = await api(`/channels/${channel.id}/threads`, { body: { name: f.name, content: f.content, tags: f.tags.split(",").map((t) => t.trim()).filter(Boolean) } });
    setCreate(false); setF({ name: "", content: "", tags: "" });
    openThread({ id: r.id, name: f.name, type: "thread", guild_id: channel.guild_id, parent_id: channel.id, data: {}, permissions: channel.permissions });
  };
  return (
    <div className="flex-1 flex flex-col chat-bg">
      <header className="h-12 px-4 flex items-center gap-2 shadow-[0_1px_0_rgba(0,0,0,.25)]"><MessagesSquare size={20} className="text-fg-muted" /><span className="font-semibold text-fg-strong">{channel.name}</span>
        {channel.topic && <span className="text-sm text-fg-muted ml-2">{channel.topic}</span>}<div className="flex-1" />
        <Btn onClick={() => setCreate(true)} className="!py-1.5 flex items-center gap-1"><Plus size={16} />Neuer Beitrag</Btn></header>
      <div className="flex-1 overflow-y-auto p-4 space-y-2 max-w-4xl w-full mx-auto">
        {posts.map((p) => (
          <div key={p.id} onClick={() => openThread({ ...p, permissions: channel.permissions })} className="bg-bg-1 rounded-lg p-4 cursor-pointer hover:bg-bg-hover">
            <div className="flex gap-1 mb-1">{(p.data?.tags ?? []).map((t: string) => <span key={t} className="text-xs bg-bg-active rounded-full px-2">{t}</span>)}</div>
            <div className="font-semibold text-fg-strong text-lg">{p.name}</div>
            <div className="text-sm text-fg-muted line-clamp-2">{p.owner_name}: {p.first_message}</div>
            <div className="text-xs text-fg-muted mt-2 flex gap-3"><span>💬 {p.message_count}</span><span>{fmtTime(p.created_at)}</span></div>
          </div>
        ))}
        {!posts.length && <div className="text-center text-fg-muted mt-20">Noch keine Beiträge. Starte die erste Diskussion!</div>}
      </div>
      {create && (
        <Modal title="Neuer Beitrag" onClose={() => setCreate(false)} footer={<Btn onClick={submit} disabled={!f.name || !f.content}>Posten</Btn>}>
          <Input label="Titel" value={f.name} onChange={(e: any) => setF({ ...f, name: e.target.value })} autoFocus />
          <Textarea label="Nachricht" rows={6} value={f.content} onChange={(e: any) => setF({ ...f, content: e.target.value })} />
          <Input label="Tags (durch Komma getrennt)" value={f.tags} onChange={(e: any) => setF({ ...f, tags: e.target.value })} />
        </Modal>
      )}
    </div>
  );
}
