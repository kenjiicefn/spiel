// Einstellungen → „Zentrale & Push“: Push auf diesem Gerät, Geräteliste, Fokus, Ruhezeiten, Tageszusammenfassung, Einstellungen je Typ, PWA-Installation.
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
const DAYS = [{ d: 1, l: "Mo" }, { d: 2, l: "Di" }, { d: 3, l: "Mi" }, { d: 4, l: "Do" }, { d: 5, l: "Fr" }, { d: 6, l: "Sa" }, { d: 0, l: "So" }];
const browserTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin"; } catch { return "Europe/Berlin"; } };
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "noch nie");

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
    } catch (e: any) { setError(e.message ?? "Konnte nicht geladen werden"); }
  }, []);
  useEffect(() => { void load(); void refreshCount(); return () => { clearTimeout(timer.current); clearTimeout(idle.current); }; }, [load]);

  const update = (fn: (p: Prefs) => Prefs) => {
    if (!prefs) return;
    const next = fn(structuredClone(prefs));
    setPrefs(next); setSaved("saving");
    clearTimeout(timer.current); clearTimeout(idle.current);
    timer.current = setTimeout(async () => {
      try { await api("/notifications/prefs", { method: "PUT", body: { prefs: next } }); setSaved("saved"); idle.current = setTimeout(() => setSaved("idle"), 2200); }
      catch (e: any) { setSaved("idle"); toast(e.message ?? "Speichern fehlgeschlagen", { kind: "error" }); }
    }, 350);
  };

  return (
    <div>
      <PageHeader item={item} title="Benachrichtigungs-Zentrale" description="Alles, was dich betrifft, an einem Ort: Erwähnungen, Zuweisungen, Fälligkeiten, Zusagen und Freigaben. Lege fest, was wie bei dir ankommt."
        actions={<span className="text-[12.5px] text-fg-muted min-w-[84px] text-right" role="status" aria-live="polite">{saved === "saving" ? "Speichert …" : saved === "saved" ? "Gespeichert ✓" : ""}</span>} />
      <PushGroup />
      <InstallGroup />
      {error && <Group><Row label="Einstellungen konnten nicht geladen werden" description={error}><Button size="sm" kind="secondary" onClick={load}>Erneut versuchen</Button></Row></Group>}
      {!prefs && !error && <Group><div className="p-4 space-y-3"><Skeleton className="h-5 w-1/2" /><Skeleton className="h-5 w-2/3" /><Skeleton className="h-5 w-1/3" /></div></Group>}
      {prefs && (
        <>
          <Group title="Fokus-Modus" description="Pausiert Ton und Push, bis die Zeit abgelaufen ist. Alles landet trotzdem in der Zentrale, nichts geht verloren.">
            <Row label="Fokus" description={focus ? `Aktiv bis ${new Date(focusUntil!).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}` : "Aus"} icon={<span className="w-8 h-8 rounded-full flex items-center justify-center bg-brand/15 text-brand"><Moon size={15} /></span>}>
              {focus ? <Button size="sm" kind="secondary" onClick={() => setFocus(null)}>Beenden</Button> : (
                <div className="flex gap-1.5 flex-wrap justify-end">{[30, 60, 120].map((m) => <Button key={m} size="sm" kind="secondary" onClick={() => setFocus(m)}>{m < 60 ? `${m} Min.` : `${m / 60} Std.`}</Button>)}</div>
              )}
            </Row>
            <Row label="Erwähnungen im Fokus durchlassen" description="Direkte Erwähnungen klingeln auch im Fokus-Modus."><Switch checked={prefs.focus.allowMentions} onChange={(v) => update((p) => { p.focus.allowMentions = v; return p; })} label="Erwähnungen im Fokus durchlassen" /></Row>
          </Group>

          <Group title="Ruhezeiten" description={`Zeiten, in denen weder Ton noch Push kommen (Zeitzone: ${prefs.tz}).`}>
            <Row label="Ruhezeiten nutzen" description="z. B. nachts und am Wochenende"><Switch checked={prefs.dnd.enabled} onChange={(v) => update((p) => { p.dnd.enabled = v; return p; })} label="Ruhezeiten nutzen" /></Row>
            {prefs.dnd.enabled && (
              <>
                <Row label="Von – bis" description={prefs.dnd.from === prefs.dnd.to ? "Ganztägig" : prefs.dnd.from > prefs.dnd.to ? "Über Mitternacht" : undefined}>
                  <div className="flex items-center gap-2">
                    <input type="time" aria-label="Ruhezeit von" className="field !w-[110px]" value={prefs.dnd.from} onChange={(e) => e.target.value && update((p) => { p.dnd.from = e.target.value; return p; })} />
                    <span className="text-fg-muted">–</span>
                    <input type="time" aria-label="Ruhezeit bis" className="field !w-[110px]" value={prefs.dnd.to} onChange={(e) => e.target.value && update((p) => { p.dnd.to = e.target.value; return p; })} />
                  </div>
                </Row>
                <Row label="Wochentage" description={prefs.dnd.days.length ? undefined : "Jeden Tag"} stacked>
                  <div className="flex gap-1.5 flex-wrap" role="group" aria-label="Wochentage">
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

          <Group title="Tageszusammenfassung" description="Eine Nachricht am Morgen: was heute fällig ist und was du noch nicht gelesen hast.">
            <Row label="Tageszusammenfassung senden"><Switch checked={prefs.digest.enabled} onChange={(v) => update((p) => { p.digest.enabled = v; return p; })} label="Tageszusammenfassung senden" /></Row>
            {prefs.digest.enabled && <Row label="Uhrzeit"><input type="time" aria-label="Uhrzeit der Zusammenfassung" className="field !w-[110px]" value={prefs.digest.time} onChange={(e) => e.target.value && update((p) => { p.digest.time = e.target.value; return p; })} /></Row>}
          </Group>

          <Group title="Was du erhältst" flush>
            <div className="hidden sm:grid grid-cols-[1fr_64px_64px_64px] gap-2 px-4 py-2 text-[12px] text-fg-subtle" aria-hidden><span /><span className="text-center">In Nexus</span><span className="text-center">Push</span><span className="text-center">Ton</span></div>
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

          <Group title="Ausprobieren">
            <Row label="Testbenachrichtigung" description="Schickt dir eine Meldung in die Zentrale – mit Ton und Hinweis, soweit deine Einstellungen es erlauben.">
              <Button size="sm" kind="secondary" icon={<Send size={13} />} onClick={async () => { try { await api("/notifications/test", { body: {} }); } catch (e: any) { toast(e.message, { kind: "error" }); } }}>Test senden</Button>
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
    try { if (sub) { await disablePush(); toast("Push auf diesem Gerät ausgeschaltet"); } else { await enablePush(); toast("Push ist auf diesem Gerät aktiv", { kind: "success" }); } }
    catch (e: any) { toast(e.message ?? "Das hat nicht geklappt", { kind: "error" }); }
    setBusy(false); void refresh();
  };
  const remove = async (id: string) => { try { await api(`/notifications/push/subscriptions/${id}`, { method: "DELETE" }); toast("Gerät entfernt"); } catch (e: any) { toast(e.message, { kind: "error" }); } void refresh(); };
  const test = async () => {
    setBusy(true);
    try {
      const r = await api<{ sent: number; removed: number; failed: number }>("/notifications/push/test", { body: {} });
      toast(r.sent ? `Test gesendet an ${r.sent} Gerät${r.sent === 1 ? "" : "e"}` : r.failed ? "Der Push-Dienst hat den Test abgelehnt" : "Kein Gerät mit Push angemeldet", { kind: r.sent ? "success" : "warn" });
    } catch (e: any) { toast(e.message, { kind: "error" }); }
    setBusy(false); void refresh();
  };

  return (
    <Group title="Push auf diesem Gerät" description="Push erreicht dich auch bei geschlossenem Tab. Die Meldung enthält nur den Titel – keine Inhalte. Nexus sendet Push nur, wenn du gerade nicht in der App bist.">
      <Row label="Push-Benachrichtigungen" icon={<span className="w-8 h-8 rounded-full flex items-center justify-center bg-brand/15 text-brand"><BellRing size={15} /></span>}
        description={!support.ok ? support.reason : perm === "denied" ? "Im Browser blockiert. Erlaube Benachrichtigungen in den Website-Einstellungen und lade die Seite neu." : sub ? "Aktiv auf diesem Gerät" : "Noch nicht aktiviert"}>
        {support.ok
          ? (perm === "denied" ? <Badge tone="danger">Blockiert</Badge>
            : sub === undefined ? <Skeleton className="h-8 w-24" />
            : <Button size="sm" kind={sub ? "secondary" : "primary"} loading={busy} onClick={toggle}>{sub ? "Ausschalten" : "Aktivieren"}</Button>)
          : <Badge tone="warn">Nicht verfügbar</Badge>}
      </Row>
      {!support.ok && support.hint && (
        <div className="px-4 py-3 flex gap-2.5 text-[12.5px] text-fg-muted leading-snug"><Info size={15} className="shrink-0 mt-0.5 text-info" /><span>{support.hint} Deine Benachrichtigungen findest du weiterhin in der Glocke.</span></div>
      )}
      {devices && devices.length > 0 && (
        <div>
          {devices.map((d) => (
            <div key={d.id} className="flex items-center gap-3 px-4 py-3 border-t border-[var(--separator)]">
              <Smartphone size={16} className="text-fg-muted shrink-0" />
              <div className="min-w-0 flex-1"><div className="text-[13.5px] text-fg-strong font-medium truncate">{d.label || "Gerät"}</div><div className="text-[12px] text-fg-muted truncate">Angemeldet {fmt(d.createdAt)} · zuletzt genutzt {fmt(d.lastUsedAt)}</div></div>
              <IconButton label={`${d.label || "Gerät"} entfernen`} size="sm" tone="danger" onClick={() => remove(d.id)}><Trash2 size={14} /></IconButton>
            </div>
          ))}
          <div className="px-4 py-3 border-t border-[var(--separator)] flex justify-end"><Button size="sm" kind="secondary" loading={busy} onClick={test} icon={<Send size={13} />}>Test-Push an alle Geräte</Button></div>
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
    <Group title="Als App installieren" description="Nexus läuft wie eine App: eigenes Fenster, Symbol auf dem Home-Bildschirm oder Desktop, Offline-Hinweis bei fehlender Verbindung.">
      <Row label="Nexus installieren" description={installed ? "Du nutzt Nexus bereits als installierte App." : canPromptInstall() ? "Dein Browser kann Nexus jetzt installieren." : installHelp()}
        icon={<span className="w-8 h-8 rounded-full flex items-center justify-center bg-ok/15 text-ok"><Download size={15} /></span>}>
        {installed ? <Badge tone="ok">Installiert</Badge> : canPromptInstall() ? <Button size="sm" onClick={async () => { const ok = await promptInstall(); if (ok) { playUi("success"); toast("Nexus wurde installiert", { kind: "success" }); } }}>Installieren</Button> : null}
      </Row>
    </Group>
  );
}
