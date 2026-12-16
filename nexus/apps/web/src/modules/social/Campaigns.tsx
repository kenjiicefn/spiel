// Kampagnenübersicht: Zeitraum, Ziel, Fortschritt (veröffentlicht/geplant/offen), Plattformen; Kampagnen anlegen, bearbeiten, löschen.
import { t, getLocale } from "../../i18n";
import { useCallback, useEffect, useState } from "react";
import { Flag, Plus, Pencil, Trash2, ArrowRight, CalendarRange } from "lucide-react";
import { api, getSocket } from "../../api";
import { Button, Input, Modal, Textarea, toast, confirmDialog, IconButton, Skeleton } from "../../components/ui";
import { HubEmpty, rise } from "../tasks/hubkit";
import { playUi } from "../../design/sounds";
import { PlatformDot, cx, type PlatformId } from "./shared";

export type Campaign = { id: string; name: string; color: string; starts_on: string | null; ends_on: string | null; goal: string; notes: string; total: number; published: number; planned: number; open: number; next_at: string | null; platforms: PlatformId[] };
const COLORS = ["#bf5af2", "#0a84ff", "#30d158", "#ff9f0a", "#ff453a", "#64d2ff", "#ff375f", "#8e8e93"];
const fmt = (d: string | null) => d ? new Date(d + "T12:00:00").toLocaleDateString(getLocale(), { day: "2-digit", month: "short", year: "numeric" }) : null;

export default function Campaigns({ gid, onOpen }: { gid: string; onOpen: (name: string) => void }) {
  const [list, setList] = useState<Campaign[] | null>(null);
  const [dlg, setDlg] = useState<Partial<Campaign> | null>(null);
  const load = useCallback(() => api<Campaign[]>(`/guilds/${gid}/social/campaigns`).then(setList).catch(() => setList([])), [gid]);
  useEffect(() => {
    load();
    const s = getSocket();
    const h = (e: any) => { if (e?.guildId === gid && e?.module === "social") load(); };
    s.on("hub:update", h);
    return () => { s.off("hub:update", h); };
  }, [gid, load]);
  const del = async (c: Campaign) => {
    if (!(await confirmDialog({ title: t("socialCampaigns.kampagne_name_loeschen_2", { name: c.name }), text: t("socialCampaigns.die_beitraege_bleiben_erhalten_behalten"), confirm: t("chatChatPanel.loeschen"), danger: true }))) return;
    await api(`/social/campaigns/${c.id}`, { method: "DELETE" }); toast(t("socialCampaigns.kampagne_geloescht")); load();
  };
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-5" data-testid="campaigns-view">
      <div className="flex items-center mb-4">
        <div className="text-[13px] text-fg-muted flex-1">{t("socialCampaigns.buendele_beitraege_zu_aktionen_zeitraum")}</div>
        <Button icon={<Plus size={15} />} onClick={() => setDlg({})} data-testid="campaign-new">{t("socialCampaigns.neue_kampagne")}</Button>
      </div>
      {!list ? <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-36 !rounded-2xl" />)}</div>
        : !list.length ? <HubEmpty icon={<Flag size={28} />} color="#bf5af2" title={t("socialCampaigns.noch_keine_kampagnen")} text={t("socialCampaigns.lege_eine_kampagne_an_und")} actions={<Button icon={<Plus size={15} />} onClick={() => setDlg({})}>{t("socialCampaigns.erste_kampagne_anlegen")}</Button>} />
        : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {list.map((c, i) => {
              const pct = c.total ? Math.round((c.published / c.total) * 100) : 0;
              const live = c.starts_on && c.ends_on && c.starts_on <= today && today <= c.ends_on;
              const over = c.ends_on && c.ends_on < today;
              return (
                <div key={c.id || c.name} {...rise(i)} className="surface p-4 flex flex-col gap-3" data-testid="campaign-card" style={{ boxShadow: `inset 3px 0 0 ${c.color}` }}>
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-[15px] font-semibold text-fg-strong truncate">{c.name}</div>
                      <div className="text-[12px] text-fg-muted flex items-center gap-1.5 mt-0.5"><CalendarRange size={12} />{c.starts_on || c.ends_on ? `${fmt(c.starts_on) ?? "…"} – ${fmt(c.ends_on) ?? "offen"}` : t("socialCampaigns.ohne_zeitraum")}{live && <span className="text-ok font-medium">{t("socialCampaigns.laeuft")}</span>}{over && <span>{t("socialCampaigns.beendet")}</span>}</div>
                    </div>
                    {c.id && <><IconButton size="sm" label={`Kampagne ${c.name} bearbeiten`} onClick={() => setDlg(c)}><Pencil size={13} /></IconButton><IconButton size="sm" tone="danger" label={t("socialCampaigns.kampagne_name_loeschen", { name: c.name })} onClick={() => del(c)}><Trash2 size={13} /></IconButton></>}
                  </div>
                  {c.goal && <div className="text-[12.5px] text-fg line-clamp-2">{c.goal}</div>}
                  <div>
                    <div className="h-2 rounded-full bg-bg-3 overflow-hidden flex" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("socialCampaigns.fortschritt")}>
                      <div style={{ width: `${c.total ? (c.published / c.total) * 100 : 0}%`, background: "var(--ok)" }} />
                      <div style={{ width: `${c.total ? (c.planned / c.total) * 100 : 0}%`, background: c.color }} />
                    </div>
                    <div className="flex gap-3 mt-1.5 text-[11.5px] text-fg-muted tabular-nums"><span><b className="text-fg-strong">{c.published}</b> {t("socialCampaigns.veroeffentlicht")}</span><span><b className="text-fg-strong">{c.planned}</b> geplant</span><span><b className="text-fg-strong">{c.open}</b> offen</span></div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="flex gap-1">{(c.platforms ?? []).map((p) => <PlatformDot key={p} id={p} size={16} />)}</div>
                    {c.next_at && <span className="text-[11.5px] text-fg-muted ml-1">nächster: {new Date(c.next_at).toLocaleString(getLocale(), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>}
                    <Button size="sm" kind="ghost" className="ml-auto" icon={<ArrowRight size={13} />} onClick={() => onOpen(c.name)}>{t("socialCampaigns.beitraege")}</Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      {dlg && <CampaignDialog gid={gid} c={dlg} onClose={() => { setDlg(null); load(); }} />}
    </div>
  );
}

function CampaignDialog({ gid, c, onClose }: { gid: string; c: Partial<Campaign>; onClose: () => void }) {
  const [f, setF] = useState({ name: c.name ?? "", color: c.color ?? COLORS[0], starts_on: c.starts_on ?? "", ends_on: c.ends_on ?? "", goal: c.goal ?? "", notes: c.notes ?? "" });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const body = { ...f, starts_on: f.starts_on || null, ends_on: f.ends_on || null };
      if (c.id) await api(`/social/campaigns/${c.id}`, { method: "PATCH", body }); else await api(`/guilds/${gid}/social/campaigns`, { body });
      playUi("success"); toast(c.id ? t("chatChatPanel.gespeichert") : t("socialCampaigns.kampagne_angelegt"), { kind: "success" }); onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <Modal title={c.id ? t("socialCampaigns.kampagne_bearbeiten") : t("socialCampaigns.neue_kampagne")} icon={<Flag size={18} />} onClose={onClose} size="md"
      footer={<><Button kind="secondary" onClick={onClose}>{t("chatChatDialogs.abbrechen")}</Button><Button onClick={save} loading={busy} disabled={!f.name.trim()} data-testid="campaign-save">{c.id ? t("chatMessageItem.speichern") : t("connectorsProviderSheet.anlegen")}</Button></>}>
      <Input label="Name" placeholder={t("socialCampaigns.z_b_sommer_2027")} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus data-testid="campaign-name" />
      <div className="grid grid-cols-2 gap-x-3">
        <Input label="Start" type="date" value={f.starts_on} onChange={(e) => setF({ ...f, starts_on: e.target.value })} />
        <Input label={t("socialCampaigns.ende")} type="date" value={f.ends_on} onChange={(e) => setF({ ...f, ends_on: e.target.value })} />
      </div>
      <Input label={t("socialCampaigns.ziel")} placeholder={t("socialCampaigns.z_b_200_anmeldungen_zum")} value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })} />
      <div className="text-[12.5px] font-medium text-fg-muted mb-1.5">{t("socialCampaigns.farbe")}</div>
      <div className="flex gap-2 mb-3" role="group" aria-label={t("socialCampaigns.farbe")}>{COLORS.map((col) => <button key={col} aria-label={col} aria-pressed={f.color === col} onClick={() => setF({ ...f, color: col })} className={cx("w-7 h-7 rounded-full press", f.color === col && "ring-2 ring-offset-2 ring-offset-[var(--bg-2)] ring-brand")} style={{ background: col }} />)}</div>
      <Textarea label={t("crmDetail.notizen")} value={f.notes} onChange={(e: any) => setF({ ...f, notes: e.target.value })} className="min-h-[70px]" />
    </Modal>
  );
}
