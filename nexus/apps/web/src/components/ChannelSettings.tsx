import { t } from "../i18n";
import { useEffect, useState } from "react";
import { Copy, Trash2, Hash, Plus, Webhook } from "lucide-react";
import { useStore, P } from "../store";
import { api } from "../api";
import { Modal, Button, IconButton, Input, Textarea, Switch, Tabs, Segmented, toast, confirmDialog } from "./ui";
import { Group, Row } from "../settings/kit";
import { roleColorProps } from "../premium";
import { NotesEditor } from "../settings/AdminPages";
import CodeRepoTab from "../chat/CodeRepoTab";

const OV: [string, number][] = [["Ansehen", P.VIEW_CHANNEL], ["Schreiben", P.SEND_MESSAGES], ["Dateien", P.ATTACH_FILES], ["Verbinden", P.CONNECT], ["Sprechen", P.SPEAK], ["Claude nutzen", P.USE_CLAUDE], ["Daten bearbeiten", P.MANAGE_DATA]];

export default function ChannelSettings({ channel, guild }: { channel: any; guild: any }) {
  const [f, setF] = useState({ name: channel.name, topic: channel.topic ?? "", slowmode: channel.data?.slowmode ?? 0, archived: !!channel.data?.archived });
  const [ovs, setOvs] = useState<{ targetId: string; allow: number; deny: number }[]>([]);
  const [hooks, setHooks] = useState<any[]>([]);
  const [hookName, setHookName] = useState("");
  const [tab, setTab] = useState<"general" | "perms" | "hooks" | "claude" | "repo">("general");
  const [busy, setBusy] = useState(false);
  const hasHooks = ["text", "announcement", "claude"].includes(channel.type);
  useEffect(() => {
    api(`/channels/${channel.id}/overrides`).then(setOvs);
    if (hasHooks) api(`/channels/${channel.id}/webhooks`).then(setHooks).catch(() => {});
  }, []);
  const close = () => useStore.getState().openModal("");
  const save = async () => {
    setBusy(true);
    try { await api(`/channels/${channel.id}`, { method: "PATCH", body: { name: f.name, topic: f.topic, slowmode: Number(f.slowmode), archived: f.archived, overrides: ovs } }); toast(t("chatChatPanel.gespeichert")); close(); }
    catch (e: any) { toast(e.message); } finally { setBusy(false); }
  };
  const remove = async () => { if (await confirmDialog({ title: t("channelSettings.name_loeschen", { name: channel.name }), text: t("channelSettings.alle_nachrichten_und_inhalte_des"), confirm: t("channelSettings.kanal_loeschen"), danger: true })) { await api(`/channels/${channel.id}`, { method: "DELETE" }); close(); } };
  const state = (tid: string, bit: number) => { const o = ovs.find((x) => x.targetId === tid); return o ? (o.allow & bit ? 1 : o.deny & bit ? -1 : 0) : 0; };
  const setBit = (tid: string, bit: number, v: number) => {
    const o = ovs.find((x) => x.targetId === tid) ?? { targetId: tid, allow: 0, deny: 0 };
    const n = { ...o, allow: v === 1 ? o.allow | bit : o.allow & ~bit, deny: v === -1 ? o.deny | bit : o.deny & ~bit };
    setOvs([...ovs.filter((x) => x.targetId !== tid), n]);
  };
  const addHook = async () => { if (!hookName.trim()) return; await api(`/channels/${channel.id}/webhooks`, { body: { name: hookName.trim() } }); setHookName(""); setHooks(await api(`/channels/${channel.id}/webhooks`)); toast(t("channelSettings.webhook_erstellt")); };
  return (
    <Modal title={t("channelSettings.kanal_bearbeiten")} subtitle={`#${channel.name}`} icon={<Hash size={18} />} size="lg"
      footer={<><Button kind="ghost" className="!text-danger mr-auto" icon={<Trash2 size={14} />} onClick={remove}>{t("chatChatPanel.loeschen")}</Button><Button kind="secondary" onClick={close}>{t("chatChatDialogs.abbrechen")}</Button><Button onClick={save} loading={busy}>{t("chatMessageItem.speichern")}</Button></>}>
      <div className="mb-4"><Tabs value={tab} onChange={setTab} tabs={[{ value: "general", label: t("channelSettings.allgemein") }, { value: "perms", label: t("channelSettings.berechtigungen") }, ...(hasHooks ? [{ value: "hooks" as const, label: "Webhooks", count: hooks.length }, { value: "claude" as const, label: "Claude" }] : []), ...(channel.type === "claude" ? [{ value: "repo" as const, label: "Repository" }] : [])]} /></div>
      {tab === "general" && (
        <div>
          <Input label="Name" value={f.name} onChange={(e: any) => setF({ ...f, name: e.target.value })} icon={<Hash size={14} />} />
          <Textarea label={t("channelSettings.thema")} value={f.topic} onChange={(e: any) => setF({ ...f, topic: e.target.value })} placeholder="Worum geht es in diesem Kanal?" />
          <Group title={t("channelSettings.verhalten")} className="!mb-1">
            <Row label="Slowmode" description={t("channelSettings.wartezeit_zwischen_zwei_nachrichten_pro")} stacked>
              <Segmented size="sm" value={String(f.slowmode)} onChange={(v) => setF({ ...f, slowmode: Number(v) })}
                options={[["0", "Aus"], ["5", "5 s"], ["30", "30 s"], ["60", "1 Min"], ["300", "5 Min"], ["3600", "1 Std"]].map(([value, label]) => ({ value, label }))} />
            </Row>
            <Row label={t("channelSettings.archiviert")} description={t("channelSettings.schreibgeschuetzt_bleibt_aber_lesbar")}>
              <Switch checked={f.archived} onChange={(v) => setF({ ...f, archived: v })} label={t("channelSettings.archiviert_schreibgeschuetzt")} />
            </Row>
          </Group>
        </div>
      )}
      {tab === "claude" && <div><p className="text-[13px] text-fg-muted mb-4">{t("channelSettings.anweisungen_und_gedaechtnis_die_nur", { name: channel.name })}</p><NotesEditor guild={guild} channelId={channel.id} canInstruct canRemember /></div>}
      {tab === "repo" && channel.type === "claude" && <CodeRepoTab channel={channel} />}
      {tab === "perms" && (
        <div>
          <div className="flex items-center gap-3 flex-wrap text-[12.5px] text-fg-muted mb-3">
            <span>{t("channelSettings.klicke_ein_feld_an_um")}</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-5 h-5 rounded-md bg-ok text-white text-[11px] font-bold flex items-center justify-center">✓</span>erlauben</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-5 h-5 rounded-md bg-danger text-white text-[11px] font-bold flex items-center justify-center">✕</span>verweigern</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-5 h-5 rounded-md bg-bg-3 text-fg-subtle text-[11px] font-bold flex items-center justify-center">/</span>{t("channelSettings.von_der_rolle")}</span>
          </div>
          <div className="surface overflow-x-auto">
            <table className="text-[13px] w-full">
              <thead><tr className="border-b border-[var(--separator)]"><th className="text-left font-medium text-fg-muted text-[12px] px-3 py-2">{t("channelSettings.rolle")}</th>{OV.map(([l]) => <th key={l} className="text-[11.5px] font-medium text-fg-muted px-1 py-2 whitespace-nowrap">{l}</th>)}</tr></thead>
              <tbody>{[...guild.roles].sort((a: any, b: any) => b.position - a.position).map((r: any) => (
                <tr key={r.id} className="border-b last:border-0 border-[var(--separator)]">
                  <td className="px-3 py-1.5"><span className="inline-flex items-center gap-2 font-medium"><span className="w-2.5 h-2.5 rounded-full" style={{ background: r.is_everyone || r.color === "#99aab5" ? "var(--fg-subtle)" : r.color }} /><span className={r.is_everyone ? "text-fg" : roleColorProps(r).className} style={r.is_everyone ? undefined : roleColorProps(r).style}>{r.is_everyone ? "@everyone" : r.name}</span></span></td>
                  {OV.map(([l, bit]) => { const s = state(r.id, bit); return (
                    <td key={l} className="text-center py-1.5">
                      <button aria-label={`${r.name}: ${l}`} onClick={() => setBit(r.id, bit, s === 0 ? 1 : s === 1 ? -1 : 0)}
                        className={`press w-7 h-7 rounded-lg text-[12px] font-bold transition-colors ${s === 1 ? "bg-ok text-white" : s === -1 ? "bg-danger text-white" : "bg-bg-3 text-fg-subtle hover:bg-bg-active"}`}>{s === 1 ? "✓" : s === -1 ? "✕" : "/"}</button>
                    </td>); })}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      )}
      {tab === "hooks" && hasHooks && (
        <div>
          <p className="text-[12.5px] text-fg-muted mb-3">{t("channelSettings.eingehende_webhooks_posten_nachrichten_von")}</p>
          <div className="flex gap-2 mb-3">
            <Input value={hookName} onChange={(e: any) => setHookName(e.target.value)} placeholder={t("channelSettings.name_z_b_shop_bot")} aria-label={t("channelSettings.webhook_name")} wrapClassName="!mb-0 flex-1" onKeyDown={(e: any) => e.key === "Enter" && addHook()} />
            <Button kind="secondary" icon={<Plus size={14} />} onClick={addHook} disabled={!hookName.trim()}>{t("channelSettings.webhook_erstellen")}</Button>
          </div>
          <div className="surface [&>*+*]:border-t [&>*+*]:border-[var(--separator)]">
            {hooks.map((h) => { const url = `${location.origin}/api/webhooks/${h.id}/${h.token}`; return (
              <div key={h.id} className="flex items-center gap-2 px-3 py-2.5">
                <Webhook size={14} className="text-fg-muted shrink-0" /><b className="text-[13px] text-fg-strong font-medium">{h.name}</b>
                <code className="flex-1 bg-bg-0 rounded-md px-2 py-1 truncate text-[11.5px] font-mono">{url}</code>
                <IconButton label={t("channelSettings.url_kopieren")} size="sm" onClick={() => { navigator.clipboard.writeText(url); toast(t("channelSettings.kopiert")); }}><Copy size={13} /></IconButton>
                <IconButton label={t("channelSettings.webhook_loeschen")} size="sm" tone="danger" onClick={() => api(`/webhooks/${h.id}`, { method: "DELETE" }).then(() => setHooks(hooks.filter((x) => x.id !== h.id)))}><Trash2 size={13} /></IconButton>
              </div>); })}
            {!hooks.length && <div className="px-4 py-6 text-center text-[13px] text-fg-muted">{t("channelSettings.noch_keine_webhooks")}</div>}
          </div>
        </div>
      )}
    </Modal>
  );
}
