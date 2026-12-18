// Verfügbarkeit & Buchung: Arbeitszeiten, öffentliche Buchungsseiten (Terminarten) mit Link, Buchungsliste, Räume/Geräte.
import { t as tr, getLocale } from "../../i18n";
import { useEffect, useState } from "react";
import { CalendarClock, Copy, DoorOpen, Link as LinkIcon, Plus, Trash2, Clock } from "lucide-react";
import { Modal, Button, Segmented, Switch, Input, Badge, EmptyState, Skeleton, IconButton, toast, confirmDialog } from "../../components/ui";
import { api } from "../../api";
import { type Resource, TZ, cx } from "./lib";

type Tab = "hours" | "booking" | "resources";
type Hours = Record<string, [string, string][]>;
const DAYS = [{ d: 1, l: tr("calendarPlusDialogs.montag") }, { d: 2, l: tr("calendarPlusDialogs.dienstag") }, { d: 3, l: tr("calendarPlusDialogs.mittwoch") }, { d: 4, l: tr("calendarPlusDialogs.donnerstag") }, { d: 5, l: tr("calendarPlusDialogs.freitag") }, { d: 6, l: tr("calendarPlusDialogs.samstag") }, { d: 0, l: tr("calendarPlusDialogs.sonntag") }];
type BType = { id: string; slug: string; title: string; description: string; duration_min: number; buffer_before_min: number; buffer_after_min: number; min_notice_min: number; max_days_ahead: number; step_min: number; max_per_day: number | null; location: string; video_channel_id: string | null; active: boolean; upcoming?: number };
type Booking = { id: string; type_title: string; guest_name: string; guest_email: string; note: string; start_at: string; end_at: string; status: string };

export function bookingUrl(slug: string) {
  // /api/book/… funktioniert überall (auch hinter dem Vite-Proxy); der Server liefert die Seite zusätzlich unter /book/…
  return `${location.origin}/api/book/${slug}`;
}

export default function PlusDialog({ guild, onClose, initial = "hours" }: { guild: any; onClose: () => void; initial?: Tab }) {
  const [tab, setTab] = useState<Tab>(initial);
  return (
    <Modal title={tr("calendarPlusDialogs.verfuegbarkeit_buchung")} subtitle={tr("calendarPlusDialogs.arbeitszeiten_oeffentliche_buchungsseiten_und_raeume")} icon={<CalendarClock size={18} />} size="lg" onClose={onClose}
      footer={<Button kind="secondary" onClick={onClose}>{tr("callControls.fertig")}</Button>}>
      <div className="mb-4"><Segmented<Tab> value={tab} onChange={setTab} options={[
        { value: "hours", label: tr("calendarPlusDialogs.arbeitszeiten") }, { value: "booking", label: tr("calendarPlusDialogs.buchungsseiten") }, { value: "resources", label: tr("calendarPlusDialogs.raeume_geraete") },
      ]} /></div>
      {tab === "hours" && <HoursTab guild={guild} />}
      {tab === "booking" && <BookingTab guild={guild} />}
      {tab === "resources" && <ResourcesTab guild={guild} />}
    </Modal>
  );
}

function HoursTab({ guild }: { guild: any }) {
  const [hours, setHours] = useState<Hours | null>(null);
  const [tz, setTz] = useState(TZ);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api(`/guilds/${guild.id}/calendar/availability`).then((r) => { setHours(r.hours); setTz(r.custom ? r.tz : TZ); }).catch((e) => toast(e.message, { kind: "error" })); }, []);
  if (!hours) return <div className="flex flex-col gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 rounded-xl" />)}</div>;
  const set = (d: number, wins: [string, string][]) => setHours((h) => { const n = { ...(h ?? {}) }; if (wins.length) n[String(d)] = wins; else delete n[String(d)]; return n; });
  const save = async () => {
    setBusy(true);
    try { await api(`/guilds/${guild.id}/calendar/availability`, { method: "PUT", body: { tz, hours } }); toast(tr("calendarPlusDialogs.arbeitszeiten_gespeichert"), { kind: "success" }); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-col gap-1">
      <div className="text-[12.5px] text-fg-muted mb-2">{tr("calendarPlusDialogs.nur_in_diesen_zeiten_koennen")} <b className="text-fg">{tz}</b></div>
      {DAYS.map(({ d, l }) => {
        const wins = hours[String(d)] ?? [];
        const on = wins.length > 0;
        return (
          <div key={d} className="flex items-center gap-3 min-h-11 py-1 border-t border-[var(--separator)] first:border-t-0">
            <Switch checked={on} onChange={(v) => set(d, v ? [["09:00", "17:00"]] : [])} label={l} />
            <div className="w-24 text-[13.5px] text-fg-strong">{l}</div>
            <div className="flex-1 flex flex-col gap-1.5">
              {!on && <span className="text-[13px] text-fg-muted">{tr("calendarPlusDialogs.nicht_verfuegbar")}</span>}
              {wins.map((w, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input type="time" className="field h-8 w-[104px] tabular-nums" value={w[0]} aria-label={`${l} von`} onChange={(e) => set(d, wins.map((x, j) => (j === i ? [e.target.value, x[1]] : x)) as [string, string][])} />
                  <span className="text-fg-muted">–</span>
                  <input type="time" className="field h-8 w-[104px] tabular-nums" value={w[1]} aria-label={`${l} bis`} onChange={(e) => set(d, wins.map((x, j) => (j === i ? [x[0], e.target.value] : x)) as [string, string][])} />
                  {i === wins.length - 1 && wins.length < 4 && <IconButton size="sm" label={tr("calendarPlusDialogs.zeitfenster_hinzufuegen")} onClick={() => set(d, [...wins, ["13:00", "17:00"]])}><Plus size={14} /></IconButton>}
                  {wins.length > 1 && <IconButton size="sm" tone="danger" label={tr("calendarPlusDialogs.zeitfenster_entfernen")} onClick={() => set(d, wins.filter((_, j) => j !== i))}><Trash2 size={13} /></IconButton>}
                </div>
              ))}
            </div>
          </div>
        );
      })}
      <div className="flex justify-end mt-3"><Button onClick={save} loading={busy} icon={<Clock size={14} />}>{tr("calendarPlusDialogs.arbeitszeiten_speichern")}</Button></div>
    </div>
  );
}

function BookingTab({ guild }: { guild: any }) {
  const [types, setTypes] = useState<BType[] | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [edit, setEdit] = useState<Partial<BType> | null>(null);
  const voice = (guild.channels ?? []).filter((c: any) => c.type === "voice" || c.type === "stage");
  const load = () => Promise.all([api<BType[]>(`/guilds/${guild.id}/calendar/booking-types`), api<Booking[]>(`/guilds/${guild.id}/calendar/bookings`)])
    .then(([t, b]) => { setTypes(t); setBookings(b); }).catch((e) => toast(e.message, { kind: "error" }));
  useEffect(() => { load(); }, []);
  const copy = async (slug: string) => { await navigator.clipboard.writeText(bookingUrl(slug)).catch(() => {}); toast(tr("calendarFeedDialog.link_kopiert")); };
  const del = async (t: BType) => {
    if (!(await confirmDialog({ title: "Buchungsseite löschen?", text: tr("calendarPlusDialogs.der_link_zu_title_funktioniert", { title: t.title }), confirm: tr("chatChatPanel.loeschen"), danger: true }))) return;
    try { await api(`/guilds/${guild.id}/calendar/booking-types/${t.id}`, { method: "DELETE" }); load(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const save = async () => {
    if (!edit) return;
    const body: any = {
      title: edit.title, description: edit.description ?? "", duration_min: edit.duration_min ?? 30, buffer_before_min: edit.buffer_before_min ?? 0, buffer_after_min: edit.buffer_after_min ?? 0,
      min_notice_min: edit.min_notice_min ?? 120, max_days_ahead: edit.max_days_ahead ?? 30, location: edit.location ?? "", video_channel_id: edit.video_channel_id || null, active: edit.active ?? true,
      max_per_day: edit.max_per_day || null,
    };
    if (edit.slug) body.slug = edit.slug;
    try {
      if (edit.id) await api(`/guilds/${guild.id}/calendar/booking-types/${edit.id}`, { method: "PATCH", body });
      else await api(`/guilds/${guild.id}/calendar/booking-types`, { method: "POST", body });
      toast(tr("chatChatPanel.gespeichert"), { kind: "success" }); setEdit(null); load();
    } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const num = (k: keyof BType, label: string, unit: string) => (
    <label className="text-[12.5px] font-medium text-fg-muted">{label}
      <div className="flex items-center gap-2 mt-1.5"><input type="number" min={0} className="field h-9 tabular-nums" value={(edit?.[k] as number | null | undefined) ?? ""} onChange={(e) => setEdit({ ...edit, [k]: e.target.value === "" ? null : Number(e.target.value) })} /><span className="text-fg-muted text-[12.5px] shrink-0">{unit}</span></div>
    </label>
  );
  if (edit) return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }} className="flex flex-col gap-3">
      <Input label={tr("calendarPlusDialogs.titel_der_terminart")} value={edit.title ?? ""} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder={tr("calendarPlusDialogs.z_b_kennenlerngespraech")} autoFocus />
      <Input label={tr("calendarPlusDialogs.beschreibung_oeffentlich_sichtbar")} value={edit.description ?? ""} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {num("duration_min", "Dauer", "min")}{num("buffer_before_min", "Puffer davor", "min")}{num("buffer_after_min", "Puffer danach", "min")}
        {num("min_notice_min", "Mindestvorlauf", "min")}{num("max_days_ahead", "Buchbar bis", tr("calendarPlusDialogs.tage_voraus"))}{num("max_per_day", "Max. pro Tag", "(leer = ∞)")}
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <Input label={tr("calendarPlusDialogs.ort_optional")} value={edit.location ?? ""} onChange={(e) => setEdit({ ...edit, location: e.target.value })} />
        <label className="text-[12.5px] font-medium text-fg-muted">{tr("calendarEventDialog.videocall_in_nexus")}
          <select className="field h-9 mt-1.5" value={edit.video_channel_id ?? ""} onChange={(e) => setEdit({ ...edit, video_channel_id: e.target.value || null })}>
            <option value="">{tr("calendarPlusDialogs.kein_call")}</option>{voice.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      </div>
      <Input label={tr("calendarPlusDialogs.link_name_optional")} value={edit.slug ?? ""} onChange={(e) => setEdit({ ...edit, slug: e.target.value.toLowerCase() })} placeholder={tr("calendarPlusDialogs.z_b_kennenlernen")} hint="Nur a–z, 0–9 und Bindestrich. Leer = zufälliger Link." />
      <div className="flex items-center justify-between"><span className="text-[13.5px] text-fg">{tr("calendarPlusDialogs.aktiv_link_erreichbar")}</span><Switch checked={edit.active ?? true} onChange={(v) => setEdit({ ...edit, active: v })} label={tr("userSettings.aktiv")} /></div>
      <div className="flex justify-end gap-2"><Button kind="secondary" type="button" onClick={() => setEdit(null)}>{tr("chatChatDialogs.abbrechen")}</Button><Button type="submit" disabled={!edit.title?.trim()}>{edit.id ? tr("chatMessageItem.speichern") : tr("calendarPlusDialogs.buchungsseite_erstellen")}</Button></div>
    </form>
  );
  return (
    <div className="flex flex-col gap-4">
      {!types ? <Skeleton className="h-20 rounded-xl" /> : !types.length ? (
        <div className="surface"><EmptyState icon={<LinkIcon size={24} />} title={tr("calendarPlusDialogs.noch_keine_buchungsseite")} text={tr("calendarPlusDialogs.teile_einen_link_ueber_den")}
          action={<Button icon={<Plus size={14} />} onClick={() => setEdit({ title: "", duration_min: 30 })}>{tr("calendarPlusDialogs.buchungsseite_erstellen")}</Button>} /></div>
      ) : (
        <>
          {types.map((t) => (
            <div key={t.id} className="surface p-3.5 flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2"><span className="font-semibold text-fg-strong truncate">{t.title}</span>{!t.active && <Badge tone="warn">inaktiv</Badge>}{!!t.upcoming && <Badge tone="ok">{tr("calendarPlusDialogs.upcoming_anstehend", { upcoming: t.upcoming })}</Badge>}</div>
                <div className="text-[12px] text-fg-muted truncate">{t.duration_min} min · {bookingUrl(t.slug)}</div>
              </div>
              <Button kind="secondary" size="sm" icon={<Copy size={13} />} onClick={() => copy(t.slug)}>{tr("callLobby.link_kopieren")}</Button>
              <Button kind="ghost" size="sm" onClick={() => setEdit(t)}>{tr("chatMessageItem.bearbeiten")}</Button>
              <IconButton size="sm" tone="danger" label={tr("calendarPlusDialogs.buchungsseite_loeschen")} onClick={() => del(t)}><Trash2 size={14} /></IconButton>
            </div>
          ))}
          <div><Button kind="secondary" size="sm" icon={<Plus size={14} />} onClick={() => setEdit({ title: "", duration_min: 30 })}>{tr("calendarPlusDialogs.weitere_terminart")}</Button></div>
        </>
      )}
      {bookings.length > 0 && (
        <div>
          <div className="section-label mb-1.5">{tr("calendarPlusDialogs.gebuchte_termine")}</div>
          <div className="surface overflow-hidden">
            {bookings.map((b) => (
              <div key={b.id} className={cx("flex items-center gap-3 px-4 min-h-11 py-1.5 border-t border-[var(--separator)] first:border-t-0 text-[13px]", b.status === "cancelled" && "opacity-55")}>
                <span className="tabular-nums text-fg-muted w-[132px] shrink-0">{new Date(b.start_at).toLocaleString(getLocale(), { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
                <span className="flex-1 min-w-0 truncate text-fg-strong">{b.guest_name} <span className="text-fg-muted">· {b.type_title}</span></span>
                {b.status === "cancelled" ? <Badge tone="danger">abgesagt</Badge> : <span className="text-fg-muted truncate max-w-[180px]">{b.guest_email}</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ResourcesTab({ guild }: { guild: any }) {
  const [list, setList] = useState<Resource[] | null>(null);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"room" | "device">("room");
  const load = () => api<Resource[]>(`/guilds/${guild.id}/calendar/resources`).then(setList).catch((e) => toast(e.message, { kind: "error" }));
  useEffect(() => { load(); }, []);
  const add = async () => {
    if (!name.trim()) return;
    try { await api(`/guilds/${guild.id}/calendar/resources`, { method: "POST", body: { name: name.trim(), kind } }); setName(""); load(); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  const toggle = async (r: Resource) => { try { await api(`/guilds/${guild.id}/calendar/resources/${r.id}`, { method: "PATCH", body: { active: !r.active } }); load(); } catch (e: any) { toast(e.message, { kind: "error" }); } };
  const del = async (r: Resource) => {
    if (!(await confirmDialog({ title: tr("guildSettings.name_loeschen", { name: r.name }), text: tr("calendarPlusDialogs.die_ressource_wird_aus_allen"), confirm: tr("chatChatPanel.loeschen"), danger: true }))) return;
    try { await api(`/guilds/${guild.id}/calendar/resources/${r.id}`, { method: "DELETE" }); load(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="text-[12.5px] text-fg-muted">{tr("calendarPlusDialogs.raeume_und_geraete_kannst_du")}</div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input className="field h-9 flex-1" placeholder={tr("calendarPlusDialogs.name_z_b_besprechungsraum")} aria-label={tr("calendarPlusDialogs.name_der_ressource")} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        <select className="field h-9 w-[120px]" value={kind} onChange={(e) => setKind(e.target.value as any)} aria-label={tr("calendarPlusDialogs.art")}><option value="room">{tr("calendarPlusDialogs.raum")}</option><option value="device">{tr("calendarPlusDialogs.geraet")}</option></select>
        <Button type="submit" icon={<Plus size={14} />} disabled={!name.trim()}>{tr("guildSettings.hinzufuegen")}</Button>
      </form>
      {!list ? <Skeleton className="h-12 rounded-xl" /> : !list.length ? (
        <div className="surface"><EmptyState icon={<DoorOpen size={24} />} title={tr("calendarPlusDialogs.noch_keine_raeume_oder_geraete")} text={tr("calendarPlusDialogs.lege_z_b_einen_besprechungsraum")} /></div>
      ) : (
        <div className="surface overflow-hidden">
          {list.map((r) => (
            <div key={r.id} className="flex items-center gap-3 px-4 h-11 border-t border-[var(--separator)] first:border-t-0">
              <DoorOpen size={15} className="text-fg-muted" />
              <span className={cx("flex-1 truncate", r.active ? "text-fg-strong" : "text-fg-muted")}>{r.name}</span>
              <Badge>{r.kind === "room" ? tr("calendarPlusDialogs.raum") : tr("calendarPlusDialogs.geraet")}</Badge>
              <Switch checked={r.active} onChange={() => toggle(r)} label={`${r.name} aktiv`} />
              <IconButton size="sm" tone="danger" label={tr("calendarPlusDialogs.name_loeschen", { name: r.name })} onClick={() => del(r)}><Trash2 size={14} /></IconButton>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
