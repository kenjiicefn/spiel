import { useState } from "react";
import { Users, MessageCircle, Check, X, UserX } from "lucide-react";
import { useStore, STATUS_LABEL } from "../store";
import { api } from "../api";
import { Avatar, Btn } from "../components/ui";

export default function FriendsView() {
  const { relationships, presence, select, loadDms } = useStore();
  const [tab, setTab] = useState<"online" | "all" | "pending" | "blocked" | "add">("online");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const st = (r: any) => presence[r.id] ?? r.status ?? "offline";
  const list = relationships.filter((r) =>
    tab === "online" ? r.state === "friend" && st(r) !== "offline" : tab === "all" ? r.state === "friend" : tab === "pending" ? r.state === "incoming" || r.state === "outgoing" : tab === "blocked" ? r.state === "blocked" : false);
  const openDm = async (id: string) => { const r = await api("/dms", { body: { userIds: [id] } }); await loadDms(); select(null, r.id); };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api("/relationships", { body: { username: name } }); setMsg(`✓ Anfrage an ${name} gesendet`); setName(""); } catch (er: any) { setMsg(er.message); }
  };
  const pendingCount = relationships.filter((r) => r.state === "incoming").length;
  return (
    <div className="flex-1 flex flex-col chat-bg">
      <header className="h-12 px-4 flex items-center gap-4 shadow-[0_1px_0_rgba(0,0,0,.25)]">
        <span className="flex items-center gap-2 font-semibold text-fg-strong"><Users size={20} />Freunde</span>
        <div className="w-px h-6 bg-bg-active" />
        {(["online", "all", "pending", "blocked"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-2 py-0.5 rounded ${tab === t ? "bg-bg-active text-fg-strong" : "text-fg-muted hover:bg-bg-hover"}`}>
            {{ online: "Online", all: "Alle", pending: "Ausstehend", blocked: "Blockiert" }[t]}{t === "pending" && pendingCount > 0 && <span className="ml-1 bg-danger text-white text-xs rounded-full px-1.5">{pendingCount}</span>}
          </button>
        ))}
        <button onClick={() => setTab("add")} className={`px-2 py-0.5 rounded ${tab === "add" ? "text-ok" : "bg-ok text-white"}`}>Freund hinzufügen</button>
      </header>
      <div className="flex-1 overflow-y-auto p-6">
        {tab === "add" ? (
          <form onSubmit={add}>
            <h2 className="font-bold text-fg-strong mb-1">FREUND HINZUFÜGEN</h2>
            <p className="text-sm text-fg-muted mb-3">Du kannst Freunde über ihren Benutzernamen hinzufügen.</p>
            <div className="flex bg-bg-0 rounded-lg p-2"><input value={name} onChange={(e) => setName(e.target.value)} className="flex-1 bg-transparent outline-none px-2" placeholder="Benutzername" /><Btn disabled={!name}>Freundschaftsanfrage senden</Btn></div>
            {msg && <div className="text-sm mt-2">{msg}</div>}
          </form>
        ) : (
          <>
            <div className="text-xs font-semibold uppercase text-fg-muted mb-2">{tab} — {list.length}</div>
            {list.map((r) => (
              <div key={r.id} className="flex items-center gap-3 py-2.5 px-2 border-t border-bg-active/50 hover:bg-bg-hover rounded group">
                <Avatar user={r} size={36} status={st(r)} />
                <div className="flex-1 min-w-0"><div className="font-semibold text-fg-strong">{r.display_name} <span className="text-fg-muted font-normal text-sm opacity-0 group-hover:opacity-100">{r.username}</span></div>
                  <div className="text-xs text-fg-muted">{r.state === "incoming" ? "Eingehende Anfrage" : r.state === "outgoing" ? "Ausgehende Anfrage" : r.custom_status || STATUS_LABEL[st(r)]}</div></div>
                {r.state === "friend" && <IconBtn onClick={() => openDm(r.id)} title="Nachricht"><MessageCircle size={20} /></IconBtn>}
                {r.state === "incoming" && <IconBtn onClick={() => api("/relationships", { body: { userId: r.id } })} title="Annehmen"><Check size={20} className="text-ok" /></IconBtn>}
                {r.state !== "blocked" && <IconBtn onClick={() => api(`/relationships/${r.id}`, { method: "DELETE" })} title="Entfernen"><X size={20} className="text-danger" /></IconBtn>}
                {r.state === "blocked" ? <IconBtn onClick={() => api(`/relationships/${r.id}`, { method: "DELETE" })} title="Entblocken"><UserX size={20} /></IconBtn>
                  : <IconBtn onClick={() => api("/relationships", { body: { userId: r.id, block: true } })} title="Blockieren"><UserX size={20} /></IconBtn>}
              </div>
            ))}
            {!list.length && <div className="text-center text-fg-muted mt-20">Hier ist gerade niemand.</div>}
          </>
        )}
      </div>
    </div>
  );
}
const IconBtn = ({ children, ...p }: any) => <button {...p} className="w-9 h-9 rounded-full bg-bg-1 flex items-center justify-center text-fg-muted hover:text-fg">{children}</button>;
