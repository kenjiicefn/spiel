// Einstellungen → „Zentrale & Push“: Push auf diesem Gerät, Geräteliste, Fokus, Ruhezeiten, Tageszusammenfassung, Einstellungen je Typ, PWA-Installation.
import { t as tr, getLocale } from "../i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { BellRing, Download, Moon, Smartphone, Trash2, Send, Info } from "lucide-react";
import { api } from "../api";
import { Badge, Button, IconButton, Skeleton, Switch, toast } from "../components/ui";
import { Group, PageHeader, Row, type SettingsItem } from "./kit";
import { TYPES, type Prefs } from "../notifications/types";
import { useNotifications, setFocus, focusActive, refreshCount } from "../notifications/store";
import {
  pushSupport, permissionState, currentSubscription, enablePush, disablePush, isInstalled, canPromptInstall, promptInstall, installHelp, onInstallChange,
} from "../notifications/pwa";
import { playUi } from "../design/sounds";

type Sub = { id: string; label: string; userAgent: string; host: string; createdAt: string; lastUsedAt: string | null };
const DAYS = [{ d: 1, l: tr("calendarEventDialog.mo") }, { d: 2, l: tr("calendarEventDialog.di") }, { d: 3, l: tr("calendarEventDialog.mi") }, { d: 4, l: tr("calendarEventDialog.do") }, { d: 5, l: tr("calendarEventDialog.fr") }, { d: 6, l: tr("calendarEventDialog.sa") }, { d: 0, l: tr("calendarEventDialog.so") }];
const browserTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin"; } catch { return "Europe/Berlin"; } };
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString(getLocale(), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "noch nie");

export default function NotificationCenterPage({ item }: { item: SettingsItem }) {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const idle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const focusUntil = useNotifications((s) => s.focusUntil);
  const focus = focusActive(focusUntil);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await api<{ prefs: Prefs }>("/notifications/prefs");
      // Zeitzone aus dem Browser übernehmen, damit Ruhezeiten und Zusammenfassung zur Ortszeit passen
      const tz = browserTz();
      r.prefs.tz = tz; // wird mit der nächsten Änderung gespeichert (kein eigener Schreibzugriff beim Öffnen → keine Konkurrenz zu Eingaben)
      setPrefs(r.prefs);
    } catch (e: any) { setError(e.message ?? tr("todayView.konnte_nicht_geladen_werden")); }
  }, []);
  useEffect(() => { void load(); void refreshCount(); return () => { clearTimeout(timer.current); clearTimeout(idle.current); }; }, [load]);

  const update = (fn: (p: Prefs) => Prefs) => {
    if (!prefs) return;
    const next = fn(structuredClone(prefs));
    setPrefs(next); setSaved("saving");
    clearTimeout(timer.current); clearTimeout(idle.current);
    timer.current = setTimeout(async () => {
      try { await api("/notifications/prefs", { method: "PUT", body: { prefs: next } }); setSaved("saved"); idle.current = setTimeout(() => setSaved("idle"), 2200); }
      catch (e: any) { setSaved("idle"); toast(e.message ?? tr("calendarEventDialog.speichern_fehlgeschlagen"), { kind: "error" }); }
    }, 350);
  };

  return (
    <div>
      <PageHeader item={item} title={tr("settingsNotificationCenterPage.benachrichtigungs_zentrale")} description={tr("settingsNotificationCenterPage.alles_was_dich_betrifft_an")}
        actions={<span className="text-[12.5px] text-fg-muted min-w-[84px] text-right" role="status" aria-live="polite">{saved === "saving" ? tr("settingsNotificationCenterPage.speichert") : saved === "saved" ? tr("settingsNotificationCenterPage.gespeichert") : ""}</span>} />
      <PushGroup />
      <InstallGroup />
      {error && <Group><Row label={tr("settingsNotificationCenterPage.einstellungen_konnten_nicht_geladen_werden")} description={error}><Button size="sm" kind="secondary" onClick={load}>{tr("commandPalette.erneut_versuchen")}</Button></Row></Group>}
      {!prefs && !error && <Group><div className="p-4 space-y-3"><Skeleton className="h-5 w-1/2" /><Skeleton className="h-5 w-2/3" /><Skeleton className="h-5 w-1/3" /></div></Group>}
      {prefs && (
        <>
          <Group title={tr("settingsNotificationCenterPage.fokus_modus")} description={tr("settingsNotificationCenterPage.pausiert_ton_und_push_bis")}>
            <Row label={tr("settingsNotificationCenterPage.fokus")} description={focus ? `Aktiv bis ${new Date(focusUntil!).toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" })}` : tr("settingsAdminPages.aus")} icon={<span className="w-8 h-8 rounded-full flex items-center justify-center bg-brand/15 text-brand"><Moon size={15} /></span>}>
              {focus ? <Button size="sm" kind="secondary" onClick={() => setFocus(null)}>{tr("chatMessageItem.beenden")}</Button> : (
                <div className="flex gap-1.5 flex-wrap justify-end">{[30, 60, 120].map((m) => <Button key={m} size="sm" kind="secondary" onClick={() => setFocus(m)}>{m < 60 ? `${m} Min.` : `${m / 60} Std.`}</Button>)}</div>
              )}
            </Row>
            <Row label={tr("settingsNotificationCenterPage.erwaehnungen_im_fokus_durchlassen")} description={tr("settingsNotificationCenterPage.direkte_erwaehnungen_klingeln_auch_im")}><Switch checked={prefs.focus.allowMentions} onChange={(v) => update((p) => { p.focus.allowMentions = v; return p; })} label={tr("settingsNotificationCenterPage.erwaehnungen_im_fokus_durchlassen")} /></Row>
          </Group>

          <Group title={tr("settingsNotificationCenterPage.ruhezeiten")} description={tr("settingsNotificationCenterPage.zeiten_in_denen_weder_ton", { tz: prefs.tz })}>
            <Row label={tr("settingsNotificationCenterPage.ruhezeiten_nutzen")} description={tr("settingsNotificationCenterPage.z_b_nachts_und_am")}><Switch checked={prefs.dnd.enabled} onChange={(v) => update((p) => { p.dnd.enabled = v; return p; })} label={tr("settingsNotificationCenterPage.ruhezeiten_nutzen")} /></Row>
            {prefs.dnd.enabled && (
              <>
                <Row label={tr("settingsNotificationCenterPage.von_bis")} description={prefs.dnd.from === prefs.dnd.to ? tr("calendarEventDialog.ganztaegig") : prefs.dnd.from > prefs.dnd.to ? tr("settingsNotificationCenterPage.ueber_mitternacht") : undefined}>
                  <div className="flex items-center gap-2">
                    <input type="time" aria-label={tr("settingsNotificationCenterPage.ruhezeit_von")} className="field !w-[110px]" value={prefs.dnd.from} onChange={(e) => e.target.value && update((p) => { p.dnd.from = e.target.value; return p; })} />
                    <span className="text-fg-muted">–</span>
                    <input type="time" aria-label={tr("settingsNotificationCenterPage.ruhezeit_bis")} className="field !w-[110px]" value={prefs.dnd.to} onChange={(e) => e.target.value && update((p) => { p.dnd.to = e.target.value; return p; })} />
                  </div>
                </Row>
                <Row label={tr("calendarEventDialog.wochentage")} description={prefs.dnd.days.length ? undefined : tr("settingsNotificationCenterPage.jeden_tag")} stacked>
                  <div className="flex gap-1.5 flex-wrap" role="group" aria-label={tr("calendarEventDialog.wochentage")}>
                    {DAYS.map(({ d, l }) => {
                      const on = prefs.dnd.days.includes(d);
                      return <button key={d} type="button" aria-pressed={on} onClick={() => update((p) => { p.dnd.days = on ? p.dnd.days.filter((x) => x !== d) : [...p.dnd.days, d].sort(); return p; })}
                        className={`press w-10 h-9 rounded-[10px] text-[13px] font-medium border transition-colors ${on ? "bg-brand text-brand-fg border-transparent" : "bg-bg-2 text-fg-muted border-[var(--separator)] hover:bg-bg-3"}`}>{l}</button>;
                    })}
                  </div>
                </Row>
              </>
            )}
          </Group>

          <Group title={tr("notificationstypes.tageszusammenfassung")} description={tr("settingsNotificationCenterPage.eine_nachricht_am_morgen_was")}>
            <Row label={tr("settingsNotificationCenterPage.tageszusammenfassung_senden")}><Switch checked={prefs.digest.enabled} onChange={(v) => update((p) => { p.digest.enabled = v; return p; })} label={tr("settingsNotificationCenterPage.tageszusammenfassung_senden")} /></Row>
            {prefs.digest.enabled && <Row label={tr("settingsAdminPages.uhrzeit")}><input type="time" aria-label={tr("settingsNotificationCenterPage.uhrzeit_der_zusammenfassung")} className="field !w-[110px]" value={prefs.digest.time} onChange={(e) => e.target.value && update((p) => { p.digest.time = e.target.value; return p; })} /></Row>}
          </Group>

          <Group title={tr("settingsNotificationCenterPage.was_du_erhaeltst")} flush>
            <div className="hidden sm:grid grid-cols-[1fr_64px_64px_64px] gap-2 px-4 py-2 text-[12px] text-fg-subtle" aria-hidden><span /><span className="text-center">In Nexus</span><span className="text-center">Push</span><span className="text-center">{tr("settingsNotificationCenterPage.ton")}</span></div>
            {TYPES.map((t, i) => {
              const v = prefs.types[t.id] ?? { inApp: true, push: true, sound: true };
              const set = (k: "inApp" | "push" | "sound", val: boolean) => update((p) => { p.types[t.id] = { ...v, [k]: val }; if (k === "inApp" && !val) { p.types[t.id].push = false; p.types[t.id].sound = false; } return p; });
              return (
                <div key={t.id} className={`grid grid-cols-1 sm:grid-cols-[1fr_64px_64px_64px] gap-x-2 gap-y-2 items-center px-4 py-3 ${i ? "border-t border-[var(--separator)]" : "sm:border-t border-[var(--separator)]"}`}>
                  <div className="min-w-0"><div className="text-[13.5px] font-medium text-fg-strong">{t.label}</div><div className="text-[12.5px] text-fg-muted leading-snug">{t.hint}</div></div>
                  {([["inApp", "In Nexus", v.inApp], ["push", "Push", v.push], ["sound", "Ton", v.sound]] as const).map(([k, l, val]) => (
                    <div key={k} className="flex sm:justify-center items-center gap-2 max-sm:justify-between">
                      <span className="sm:hidden text-[12.5px] text-fg-muted">{l}</span>
                      <Switch checked={val} disabled={k !== "inApp" && !v.inApp} onChange={(x) => set(k, x)} label={`${t.label}: ${l}`} />
                    </div>
                  ))}
                </div>
              );
            })}
          </Group>

          <Group title={tr("settingsNotificationCenterPage.ausprobieren")}>
            <Row label={tr("settingsNotificationCenterPage.testbenachrichtigung")} description={tr("settingsNotificationCenterPage.schickt_dir_eine_meldung_in")}>
              <Button size="sm" kind="secondary" icon={<Send size={13} />} onClick={async () => { try { await api("/notifications/test", { body: {} }); } catch (e: any) { toast(e.message, { kind: "error" }); } }}>{tr("settingsNotificationCenterPage.test_senden")}</Button>
            </Row>
          </Group>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Push auf diesem Gerät + Geräteliste
function PushGroup() {
  const support = pushSupport();
  const [sub, setSub] = useState<PushSubscription | null | undefined>(undefined);
  const [perm, setPerm] = useState(permissionState());
  const [devices, setDevices] = useState<Sub[] | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    setPerm(permissionState());
    setSub(support.ok ? await currentSubscription().catch(() => null) : null);
    try { setDevices(await api<Sub[]>("/notifications/push/subscriptions")); } catch { setDevices([]); }
  }, [support.ok]);
  useEffect(() => { void refresh(); }, [refresh]);

  const toggle = async () => {
    setBusy(true);
    try { if (sub) { await disablePush(); toast(tr("settingsNotificationCenterPage.push_auf_diesem_geraet_ausgeschaltet")); } else { await enablePush(); toast(tr("notificationsNotificationPanel.push_ist_auf_diesem_geraet"), { kind: "success" }); } }
    catch (e: any) { toast(e.message ?? tr("chatCodePanel.das_hat_nicht_geklappt"), { kind: "error" }); }
    setBusy(false); void refresh();
  };
  const remove = async (id: string) => { try { await api(`/notifications/push/subscriptions/${id}`, { method: "DELETE" }); toast(tr("settingsNotificationCenterPage.geraet_entfernt")); } catch (e: any) { toast(e.message, { kind: "error" }); } void refresh(); };
  const test = async () => {
    setBusy(true);
    try {
      const r = await api<{ sent: number; removed: number; failed: number }>("/notifications/push/test", { body: {} });
      toast(r.sent ? tr("settingsNotificationCenterPage.test_gesendet_an_sent_geraet", { sent: r.sent, v: r.sent === 1 ? "" : "e" }) : r.failed ? tr("settingsNotificationCenterPage.der_push_dienst_hat_den") : tr("settingsNotificationCenterPage.kein_geraet_mit_push_angemeldet"), { kind: r.sent ? "success" : "warn" });
    } catch (e: any) { toast(e.message, { kind: "error" }); }
    setBusy(false); void refresh();
  };

  return (
    <Group title={tr("settingsNotificationCenterPage.push_auf_diesem_geraet")} description={tr("settingsNotificationCenterPage.push_erreicht_dich_auch_bei")}>
      <Row label={tr("settingsNotificationCenterPage.push_benachrichtigungen")} icon={<span className="w-8 h-8 rounded-full flex items-center justify-center bg-brand/15 text-brand"><BellRing size={15} /></span>}
        description={!support.ok ? support.reason : perm === "denied" ? tr("settingsNotificationCenterPage.im_browser_blockiert_erlaube_benachrichtigungen") : sub ? tr("settingsNotificationCenterPage.aktiv_auf_diesem_geraet") : tr("settingsNotificationCenterPage.noch_nicht_aktiviert")}>
        {support.ok
          ? (perm === "denied" ? <Badge tone="danger">{tr("userSettings.blockiert")}</Badge>
            : sub === undefined ? <Skeleton className="h-8 w-24" />
            : <Button size="sm" kind={sub ? "secondary" : "primary"} loading={busy} onClick={toggle}>{sub ? tr("settingsNotificationCenterPage.ausschalten") : tr("notificationsNotificationPanel.aktivieren")}</Button>)
          : <Badge tone="warn">{tr("calendarPlusDialogs.nicht_verfuegbar")}</Badge>}
      </Row>
      {!support.ok && support.hint && (
        <div className="px-4 py-3 flex gap-2.5 text-[12.5px] text-fg-muted leading-snug"><Info size={15} className="shrink-0 mt-0.5 text-info" /><span>{tr("settingsNotificationCenterPage.hint_deine_benachrichtigungen_findest_du", { hint: support.hint })}</span></div>
      )}
      {devices && devices.length > 0 && (
        <div>
          {devices.map((d) => (
            <div key={d.id} className="flex items-center gap-3 px-4 py-3 border-t border-[var(--separator)]">
              <Smartphone size={16} className="text-fg-muted shrink-0" />
              <div className="min-w-0 flex-1"><div className="text-[13.5px] text-fg-strong font-medium truncate">{d.label || tr("calendarPlusDialogs.geraet")}</div><div className="text-[12px] text-fg-muted truncate">Angemeldet {fmt(d.createdAt)} · zuletzt genutzt {fmt(d.lastUsedAt)}</div></div>
              <IconButton label={`${d.label || tr("calendarPlusDialogs.geraet")} entfernen`} size="sm" tone="danger" onClick={() => remove(d.id)}><Trash2 size={14} /></IconButton>
            </div>
          ))}
          <div className="px-4 py-3 border-t border-[var(--separator)] flex justify-end"><Button size="sm" kind="secondary" loading={busy} onClick={test} icon={<Send size={13} />}>{tr("settingsNotificationCenterPage.test_push_an_alle_geraete")}</Button></div>
        </div>
      )}
    </Group>
  );
}

// ---------------------------------------------------------------- Installieren
function InstallGroup() {
  const [, force] = useState(0);
  useEffect(() => onInstallChange(() => force((x) => x + 1)), []);
  const installed = isInstalled();
  if ((window as any).nexusDesktop) return null;
  return (
    <Group title={tr("settingsNotificationCenterPage.als_app_installieren")} description={tr("settingsNotificationCenterPage.nexus_laeuft_wie_eine_app")}>
      <Row label={tr("settingsNotificationCenterPage.nexus_installieren")} description={installed ? tr("settingsNotificationCenterPage.du_nutzt_nexus_bereits_als") : canPromptInstall() ? tr("settingsNotificationCenterPage.dein_browser_kann_nexus_jetzt") : installHelp()}
        icon={<span className="w-8 h-8 rounded-full flex items-center justify-center bg-ok/15 text-ok"><Download size={15} /></span>}>
        {installed ? <Badge tone="ok">{tr("settingsNotificationCenterPage.installiert")}</Badge> : canPromptInstall() ? <Button size="sm" onClick={async () => { const ok = await promptInstall(); if (ok) { playUi("success"); toast(tr("settingsNotificationCenterPage.nexus_wurde_installiert"), { kind: "success" }); } }}>{tr("settingsNotificationCenterPage.installieren")}</Button> : null}
      </Row>
    </Group>
  );
}
