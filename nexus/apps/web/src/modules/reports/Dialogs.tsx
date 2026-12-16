// Dialoge der Berichte: Kachel bearbeiten, Dashboard anlegen, Teilen (Rollen), Geplanter Versand.
import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Hash, Play, Trash2, Bell, Send } from "lucide-react";
import { t, fmtDateTime } from "../../i18n";
import { api } from "../../api";
import { Badge, Button, IconButton, Input, Modal, Segmented, Select, Switch, Toggle, confirmDialog, toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { TileCard } from "./Tile";
import { TEMPLATES, WEEKDAYS, kindLabel, metricHint, metricLabel, presetLabel, weekdayName, type Cell, type Dashboard, type Kind, type MetricInfo, type RangeInfo, type Schedule, type Template, type Tile } from "./shared";

// ------------------------------------------------------------------ Kachel
export function TileDialog({ gid, metrics, tile, preset, custom, onSave, onClose }: {
  gid: string; metrics: MetricInfo[]; tile: Tile | null; preset: string; custom: { from?: string; to?: string }; onSave: (t: Tile) => void; onClose: () => void;
}) {
  const [metric, setMetric] = useState(tile?.metric ?? metrics[0]?.id ?? "revenue");
  const info = metrics.find((m) => m.id === metric);
  const kinds = info?.kinds ?? (["number"] as Kind[]);
  const [kind, setKind] = useState<Kind>(tile?.kind ?? "number");
  const [title, setTitle] = useState(tile?.title ?? "");
  const [w, setW] = useState<1 | 2 | 3>(tile?.w ?? 1);
  const [pv, setPv] = useState<{ cell?: Cell; range: RangeInfo | null }>({ range: null });
  const groups = useMemo(() => { const g = new Map<string, MetricInfo[]>(); for (const m of metrics) g.set(m.groupLabel, [...(g.get(m.groupLabel) ?? []), m]); return [...g]; }, [metrics]);
  const k = kinds.includes(kind) ? kind : kinds.includes("bar") ? "bar" : kinds[0];
  useEffect(() => {
    let off = false; setPv((p) => ({ ...p, cell: undefined }));
    api(`/guilds/${gid}/reports/query`, { body: { metrics: [metric], preset, ...custom } }).then((r: any) => { if (!off) setPv({ cell: r.results[metric], range: r.range }); }).catch(() => {});
    return () => { off = true; };
  }, [metric, gid, preset, custom.from, custom.to]);
  const save = () => { playUi("success"); onSave({ id: tile?.id ?? `t${Date.now().toString(36)}`, metric, kind: k, w: k === "number" ? w : w === 1 ? 2 : w, ...(title.trim() ? { title: title.trim() } : {}) }); };
  return (
    <Modal title={tile ? t("reports.kachel_bearbeiten") : t("reports.kachel_hinzufuegen")} size="lg" onClose={onClose}
      footer={<><Button kind="ghost" onClick={onClose}>{t("reports.abbrechen")}</Button><Button onClick={save}>{tile ? t("reports.uebernehmen") : t("reports.hinzufuegen")}</Button></>}>
      <div className="grid md:grid-cols-2 gap-5">
        <div className="min-w-0">
          <Select label={t("reports.kennzahl")} value={metric} onChange={(e: any) => setMetric(e.target.value)} hint={metricHint(metric)}>
            {groups.map(([g, ms]) => <optgroup key={g} label={g}>{ms.map((m) => <option key={m.id} value={m.id}>{metricLabel(m.id)}</option>)}</optgroup>)}
          </Select>
          <div className="mb-3">
            <div className="text-[12.5px] font-medium text-fg mb-1.5">{t("reports.darstellung")}</div>
            <Segmented<Kind> value={k} onChange={setKind} options={kinds.map((x) => ({ value: x, label: kindLabel(x) }))} />
          </div>
          <Input label={t("reports.eigener_titel")} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={metricLabel(metric)} maxLength={80} />
          {k !== "number" && (
            <div className="mb-1">
              <div className="text-[12.5px] font-medium text-fg mb-1.5">{t("reports.breite")}</div>
              <Segmented<"2" | "3"> value={String(w === 1 ? 2 : w) as "2" | "3"} onChange={(v) => setW(Number(v) as 2 | 3)} options={[{ value: "2", label: t("reports.breite_2") }, { value: "3", label: t("reports.breite_3") }]} />
            </div>
          )}
          {k === "number" && (
            <div className="mb-1">
              <div className="text-[12.5px] font-medium text-fg mb-1.5">{t("reports.breite")}</div>
              <Segmented<"1" | "2" | "3"> value={String(w) as "1" | "2" | "3"} onChange={(v) => setW(Number(v) as 1 | 2 | 3)} options={[{ value: "1", label: t("reports.breite_1") }, { value: "2", label: t("reports.breite_2") }, { value: "3", label: t("reports.breite_3") }]} />
            </div>
          )}
        </div>
        <div className="min-w-0">
          <div className="text-[12.5px] font-medium text-fg mb-1.5">{t("reports.vorschau")}</div>
          <div className="rp-viz pointer-events-none select-none" aria-hidden>
            <TileCard tile={{ id: "pv", metric, kind: k, title: title || undefined, w: 1 }} info={info} cell={pv.cell} loading={!pv.cell} range={pv.range} gid={gid} preset={preset} custom={custom} editing bare />
          </div>
        </div>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ Neues Dashboard
export function NewDashboardDialog({ onCreate, onClose, initial }: { onCreate: (name: string, tpl: Template | null) => Promise<void>; onClose: () => void; initial?: string }) {
  const [name, setName] = useState("");
  const [tpl, setTpl] = useState<string>(initial ?? "business");
  const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); try { await onCreate(name.trim() || (TEMPLATES.find((x) => x.id === tpl)?.name ?? t("reports.neues_dashboard")), TEMPLATES.find((x) => x.id === tpl) ?? null); } finally { setBusy(false); } };
  return (
    <Modal title={t("reports.neues_dashboard")} subtitle={t("reports.neues_dashboard_sub")} onClose={onClose}
      footer={<><Button kind="ghost" onClick={onClose}>{t("reports.abbrechen")}</Button><Button loading={busy} onClick={go}>{t("reports.dashboard_anlegen")}</Button></>}>
      <Input label={t("reports.name")} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus placeholder={TEMPLATES.find((x) => x.id === tpl)?.name ?? ""} onKeyDown={(e) => e.key === "Enter" && go()} />
      <div className="text-[12.5px] font-medium text-fg mb-1.5">{t("reports.vorlage")}</div>
      <div className="grid sm:grid-cols-2 gap-2" role="radiogroup" aria-label={t("reports.vorlage")}>
        {[...TEMPLATES, { id: "empty", name: t("reports.tpl_empty"), description: t("reports.tpl_empty_d") } as any].map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={tpl === x.id} onClick={() => setTpl(x.id)}
            className={`text-left rounded-xl p-3 border min-h-[64px] transition-colors ${tpl === x.id ? "border-[var(--brand)] bg-bg-hover" : "border-[var(--separator)] hover:bg-bg-hover"}`}>
            <div className="text-[13.5px] font-semibold text-fg-strong">{x.name}</div>
            <div className="text-[12px] text-fg-muted mt-0.5 leading-snug">{x.description}</div>
          </button>
        ))}
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ Teilen
export function ShareDialog({ dash, roles, onSave, onClose }: { dash: Dashboard; roles: { id: string; name: string; is_everyone?: boolean; color?: string }[]; onSave: (v: { visibility: "private" | "shared"; shared_role_ids: string[] }) => Promise<void>; onClose: () => void }) {
  const [vis, setVis] = useState(dash.visibility);
  const [ids, setIds] = useState<string[]>(dash.shared_role_ids);
  const [busy, setBusy] = useState(false);
  const list = roles.filter((r) => !r.is_everyone);
  const save = async () => { setBusy(true); try { await onSave({ visibility: vis, shared_role_ids: vis === "shared" ? ids : [] }); } finally { setBusy(false); } };
  return (
    <Modal title={t("reports.teilen")} subtitle={dash.name} onClose={onClose} footer={<><Button kind="ghost" onClick={onClose}>{t("reports.abbrechen")}</Button><Button loading={busy} onClick={save}>{t("reports.speichern")}</Button></>}>
      <Segmented<"private" | "shared"> value={vis} onChange={setVis} options={[{ value: "private", label: t("reports.nur_ich") }, { value: "shared", label: t("reports.geteilt") }]} />
      <p className="text-[12.5px] text-fg-muted mt-3 mb-3 leading-snug">{vis === "private" ? t("reports.privat_info") : ids.length ? t("reports.rollen_info") : t("reports.alle_info")}</p>
      {vis === "shared" && (
        <div className="space-y-1" role="group" aria-label={t("reports.rollen")}>
          {list.length === 0 && <div className="text-[12.5px] text-fg-muted">{t("reports.keine_rollen")}</div>}
          {list.map((r) => <Toggle key={r.id} checked={ids.includes(r.id)} onChange={(v: boolean) => setIds(v ? [...ids, r.id] : ids.filter((x) => x !== r.id))} label={r.name} />)}
        </div>
      )}
      <p className="text-[12px] text-fg-subtle mt-4 leading-snug">{t("reports.teilen_hinweis")}</p>
    </Modal>
  );
}

// ------------------------------------------------------------------ Geplanter Versand
export function ScheduleDialog({ gid, dash, channels, canChannel, meId, onClose }: { gid: string; dash: Dashboard; channels: { id: string; name: string; type: string }[]; canChannel: boolean; meId: string; onClose: () => void }) {
  const [list, setList] = useState<Schedule[] | null>(null);
  const [freq, setFreq] = useState<"weekly" | "monthly">("weekly");
  const [weekday, setWeekday] = useState(1);
  const [dom, setDom] = useState(1);
  const [hour, setHour] = useState(8);
  const [target, setTarget] = useState<"notification" | "channel">("notification");
  const textChannels = channels.filter((c) => c.type === "text");
  const [channel, setChannel] = useState(textChannels[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const load = () => api<Schedule[]>(`/guilds/${gid}/reports/schedules`).then((r) => setList(r.filter((s) => s.dashboard_id === dash.id))).catch(() => setList([]));
  useEffect(() => { load(); }, []);
  const add = async () => {
    setBusy(true);
    try {
      await api(`/guilds/${gid}/reports/schedules`, { body: { dashboard_id: dash.id, frequency: freq, weekday, day_of_month: dom, hour, target, ...(target === "channel" ? { channel_id: channel } : {}) } });
      playUi("success"); toast(t("reports.versand_angelegt")); await load();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const flip = async (s: Schedule, active: boolean) => { try { await api(`/guilds/${gid}/reports/schedules/${s.id}`, { method: "PATCH", body: { active } }); await load(); } catch (e: any) { toast(e.message, { kind: "error" }); } };
  const del = async (s: Schedule) => { if (!(await confirmDialog({ title: t("reports.versand_loeschen"), danger: true, confirm: t("reports.loeschen") }))) return; await api(`/guilds/${gid}/reports/schedules/${s.id}`, { method: "DELETE" }); await load(); };
  const now = async (s: Schedule) => { try { await api(`/guilds/${gid}/reports/schedules/${s.id}/run`, { method: "POST", body: {} }); toast(t("reports.versand_ok")); await load(); } catch (e: any) { toast(e.message, { kind: "error" }); await load(); } };
  const describe = (s: Schedule) => (s.frequency === "weekly" ? t("reports.jede_woche", { day: weekdayName(s.weekday), hour: s.hour }) : t("reports.jeden_monat", { day: s.day_of_month, hour: s.hour }));
  return (
    <Modal title={t("reports.geplanter_versand")} subtitle={dash.name} size="lg" onClose={onClose} footer={<Button kind="ghost" onClick={onClose}>{t("reports.schliessen")}</Button>}>
      <div className="space-y-2 mb-5" aria-live="polite">
        {list == null ? <div className="text-[13px] text-fg-muted">{t("reports.laedt")}</div> : list.length === 0 ? <div className="text-[13px] text-fg-muted rounded-xl border border-dashed border-[var(--separator)] p-4 text-center">{t("reports.kein_versand")}</div> :
          list.map((s) => (
            <div key={s.id} className="surface p-3 flex items-center gap-3 flex-wrap" data-schedule>
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] text-fg-strong font-medium flex items-center gap-2 flex-wrap">{describe(s)}<Badge tone="neutral">{presetLabel(s.range_preset)}</Badge>{s.created_by !== meId && <Badge tone="info">{t("reports.von_anderen")}</Badge>}</div>
                <div className="text-[12px] text-fg-muted flex items-center gap-1 mt-0.5 flex-wrap">
                  {s.target === "channel" ? <><Hash size={12} />{s.channel_name}</> : <><Bell size={12} />{t("reports.als_benachrichtigung")}</>}
                  <span>· {t("reports.naechster_versand")}: {fmtDateTime(s.next_run_at)}</span>
                  {s.last_error && <span className="text-danger">· {s.last_error}</span>}
                </div>
              </div>
              <Switch checked={s.active} onChange={(v) => flip(s, v)} label={t("reports.aktiv")} />
              {s.created_by === meId && <IconButton label={t("reports.jetzt_senden")} onClick={() => now(s)}><Play size={15} /></IconButton>}
              <IconButton label={t("reports.loeschen")} onClick={() => del(s)}><Trash2 size={15} /></IconButton>
            </div>
          ))}
      </div>
      <div className="text-[12.5px] font-medium text-fg mb-2 flex items-center gap-1.5"><CalendarClock size={14} />{t("reports.neuer_versand")}</div>
      <div className="grid sm:grid-cols-2 gap-x-4">
        <div className="mb-3 sm:col-span-2"><Segmented<"weekly" | "monthly"> value={freq} onChange={setFreq} options={[{ value: "weekly", label: t("reports.woechentlich") }, { value: "monthly", label: t("reports.monatlich") }]} /></div>
        {freq === "weekly"
          ? <Select label={t("reports.wochentag")} value={weekday} onChange={(e: any) => setWeekday(Number(e.target.value))}>{WEEKDAYS.map((d) => <option key={d} value={d}>{weekdayName(d)}</option>)}</Select>
          : <Select label={t("reports.tag_im_monat")} value={dom} onChange={(e: any) => setDom(Number(e.target.value))}>{Array.from({ length: 28 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}.</option>)}</Select>}
        <Select label={t("reports.uhrzeit")} value={hour} onChange={(e: any) => setHour(Number(e.target.value))}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}</Select>
        <div className="mb-3 sm:col-span-2">
          <div className="text-[12.5px] font-medium text-fg mb-1.5">{t("reports.senden_an")}</div>
          <Segmented<"notification" | "channel"> value={target} onChange={setTarget} options={[{ value: "notification", label: t("reports.an_mich") }, ...(canChannel && textChannels.length ? [{ value: "channel" as const, label: t("reports.in_kanal") }] : [])]} />
        </div>
        {target === "channel" && <Select label={t("reports.kanal")} value={channel} onChange={(e: any) => setChannel(e.target.value)} hint={t("reports.kanal_hinweis")}>{textChannels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}</Select>}
      </div>
      <p className="text-[12px] text-fg-subtle mb-3 leading-snug">{t("reports.versand_info", { zeitraum: presetLabel(freq === "weekly" ? "last_week" : "last_month") })}</p>
      <Button icon={<Send size={15} />} loading={busy} onClick={add}>{t("reports.versand_anlegen")}</Button>
    </Modal>
  );
}
