import { useEffect, useState } from "react";
import { Copy, Trash2 } from "lucide-react";
import { useStore, P } from "../store";
import { api } from "../api";
import { Modal, Btn, Input, Textarea, Toggle, toast } from "./ui";

const OV: [string, number][] = [["Ansehen", P.VIEW_CHANNEL], ["Schreiben", P.SEND_MESSAGES], ["Dateien", P.ATTACH_FILES], ["Verbinden", P.CONNECT], ["Sprechen", P.SPEAK], ["Claude nutzen", P.USE_CLAUDE], ["Daten bearbeiten", P.MANAGE_DATA]];

export default function ChannelSettings({ channel, guild }: { channel: any; guild: any }) {
  const [f, setF] = useState({ name: channel.name, topic: channel.topic ?? "", slowmode: channel.data?.slowmode ?? 0, archived: !!channel.data?.archived });
  const [ovs, setOvs] = useState<{ targetId: string; allow: number; deny: number }[]>([]);
  const [hooks, setHooks] = useState<any[]>([]);
  useEffect(() => {
    api(`/channels/${channel.id}/overrides`).then(setOvs);
    if (["text", "announcement", "claude"].includes(channel.type)) api(`/channels/${channel.id}/webhooks`).then(setHooks).catch(() => {});
  }, []);
  const save = async () => {
    await api(`/channels/${channel.id}`, { method: "PATCH", body: { name: f.name, topic: f.topic, slowmode: Number(f.slowmode), archived: f.archived, overrides: ovs } }).catch((e) => toast(e.message));
    useStore.getState().openModal("");
  };
  const state = (tid: string, bit: number) => { const o = ovs.find((x) => x.targetId === tid); return o ? (o.allow & bit ? 1 : o.deny & bit ? -1 : 0) : 0; };
  const setBit = (tid: string, bit: number, v: number) => {
    const o = ovs.find((x) => x.targetId === tid) ?? { targetId: tid, allow: 0, deny: 0 };
    const n = { ...o, allow: v === 1 ? o.allow | bit : o.allow & ~bit, deny: v === -1 ? o.deny | bit : o.deny & ~bit };
    setOvs([...ovs.filter((x) => x.targetId !== tid), n]);
  };
  return (
    <Modal title={`Kanal bearbeiten: ${channel.name}`} wide footer={<><Btn kind="danger" onClick={async () => { if (confirm("Kanal löschen?")) { await api(`/channels/${channel.id}`, { method: "DELETE" }); useStore.getState().openModal(""); } }}>Löschen</Btn><div className="flex-1" /><Btn onClick={save}>Speichern</Btn></>}>
      <Input label="Name" value={f.name} onChange={(e: any) => setF({ ...f, name: e.target.value })} />
      <Textarea label="Thema" value={f.topic} onChange={(e: any) => setF({ ...f, topic: e.target.value })} />
      <div className="flex gap-4">
        <label className="flex-1"><div className="text-xs font-bold uppercase text-fg-muted mb-1">Slowmode</div>
          <select value={f.slowmode} onChange={(e) => setF({ ...f, slowmode: Number(e.target.value) })} className="w-full bg-bg-0 rounded px-3 py-2"><option value={0}>Aus</option><option value={5}>5 s</option><option value={30}>30 s</option><option value={60}>1 Min</option><option value={300}>5 Min</option><option value={3600}>1 Std</option></select></label>
        <div className="flex-1"><Toggle checked={f.archived} onChange={(v) => setF({ ...f, archived: v })} label="Archiviert (schreibgeschützt)" /></div>
      </div>
      <div className="text-xs font-bold uppercase text-fg-muted mt-4 mb-1">Berechtigungen (✓ erlauben · ✕ verweigern · / übernehmen)</div>
      <table className="text-sm w-full">
        <thead><tr><th /> {OV.map(([l]) => <th key={l} className="text-xs font-normal text-fg-muted px-1">{l}</th>)}</tr></thead>
        <tbody>{guild.roles.map((r: any) => (
          <tr key={r.id} className="border-b border-bg-3"><td className="py-1" style={{ color: r.color }}>{r.name}</td>
            {OV.map(([l, bit]) => { const s = state(r.id, bit); return <td key={l} className="text-center"><button onClick={() => setBit(r.id, bit, s === 0 ? 1 : s === 1 ? -1 : 0)} className={`w-7 h-7 rounded ${s === 1 ? "bg-ok text-white" : s === -1 ? "bg-danger text-white" : "bg-bg-0 text-fg-muted"}`}>{s === 1 ? "✓" : s === -1 ? "✕" : "/"}</button></td>; })}</tr>
        ))}</tbody>
      </table>
      {["text", "announcement", "claude"].includes(channel.type) && (
        <div className="mt-4">
          <div className="text-xs font-bold uppercase text-fg-muted mb-1">Eingehende Webhooks (Nachrichten von Skripten / anderen Apps)</div>
          {hooks.map((h) => <div key={h.id} className="flex items-center gap-2 text-xs py-1"><b>{h.name}</b><code className="flex-1 bg-bg-0 rounded px-2 py-1 truncate">{location.origin}/api/webhooks/{h.id}/{h.token}</code>
            <button onClick={() => { navigator.clipboard.writeText(`${location.origin}/api/webhooks/${h.id}/${h.token}`); toast("Kopiert"); }}><Copy size={14} /></button>
            <button className="text-danger" onClick={() => api(`/webhooks/${h.id}`, { method: "DELETE" }).then(() => setHooks(hooks.filter((x) => x.id !== h.id)))}><Trash2 size={14} /></button></div>)}
          <Btn kind="secondary" className="mt-1" onClick={async () => { const n = prompt("Webhook-Name", "Bot"); if (n) { await api(`/channels/${channel.id}/webhooks`, { body: { name: n } }); setHooks(await api(`/channels/${channel.id}/webhooks`)); } }}>Webhook erstellen</Btn>
        </div>
      )}
    </Modal>
  );
}
