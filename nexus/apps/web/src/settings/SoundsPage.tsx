// Einstellungen → Töne: UI-Töne an/aus, Lautstärke, Klangthema, alle Töne zum Probehören, Klingelton.
import { t as tr } from "../i18n";
import { useEffect, useRef, useState } from "react";
import { Play, Square, PhoneIncoming, PhoneOutgoing, Bell, Check } from "lucide-react";
import { Button, IconButton, Switch } from "../components/ui";
import { motion, AnimatePresence, springBouncy } from "../design/motion";
import { UI_SOUNDS, UI_SOUND_THEMES, playUi, startRing, setUiSoundPrefs, useUiSoundPrefs, type UiSound, type UiSoundTheme } from "../design/sounds";
import { NOTIFY_SOUNDS, normalizeNotifySound, playNotifySound } from "../premium";
import { useStore } from "../store";
import { api } from "../api";
import { Group, Row, Slider, ChoiceCard, PageHeader, type SettingsItem } from "./kit";

const CATS: { title: string; ids: UiSound[] }[] = [
  { title: tr("insights.nachrichten"), ids: ["send", "receive", "mention", "notify"] },
  { title: tr("designMobileNav.anrufe"), ids: ["join", "leave", "mute", "unmute", "callConnect", "hangup", "screenShare", "ringIn", "ringOut"] },
  { title: tr("settingsSoundsPage.oberflaeche"), ids: ["toggleOn", "toggleOff", "open", "close", "tap", "success", "error"] },
  { title: "Business", ids: ["complete", "cash"] },
];
// Wellenformen als Wiedererkennung je Thema (rein dekorativ)
const WAVES: Record<UiSoundTheme, number[]> = {
  signature: [0.35, 0.6, 0.95, 0.7, 0.45, 0.8, 1, 0.65, 0.4, 0.55],
  soft: [0.3, 0.42, 0.55, 0.62, 0.66, 0.62, 0.55, 0.45, 0.36, 0.3],
  arcade: [0.9, 0.3, 0.9, 0.3, 0.65, 0.65, 1, 0.3, 1, 0.45],
};
const THEME_TINT: Record<UiSoundTheme, string> = { signature: "#6c8cff", soft: "#e8a87c", arcade: "#3ddc97" };

export default function SoundsPage({ item, onOpenNotify }: { item: SettingsItem; onOpenNotify: () => void }) {
  const p = useUiSoundPrefs();
  const [vol, setVol] = useState(p.volume);
  const [playing, setPlaying] = useState<string | null>(null);
  const [ring, setRing] = useState<"in" | "out" | null>(null);
  const stopRef = useRef<null | (() => void)>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => setVol(p.volume), [p.volume]);
  useEffect(() => () => { stopRef.current?.(); timers.current.forEach(clearTimeout); }, []);

  const flash = (id: string, ms = 700) => { setPlaying(id); const t = window.setTimeout(() => setPlaying((x) => (x === id ? null : x)), ms); timers.current.push(t); };
  const preview = (id: UiSound) => { playUi(id, { force: true }); flash(id); };
  const pickTheme = (theme: UiSoundTheme) => { setUiSoundPrefs({ theme }); playUi("callConnect", { force: true, theme }); flash("theme:" + theme, 900); };
  const ringFor = (kind: "in" | "out") => {
    stopRef.current?.();
    if (ring === kind) { setRing(null); stopRef.current = null; return; }
    const stop = startRing(kind);
    stopRef.current = stop; setRing(kind);
    const t = window.setTimeout(() => { stop(); if (stopRef.current === stop) { stopRef.current = null; setRing(null); } }, 3000);
    timers.current.push(t);
  };

  return (
    <div>
      <PageHeader item={item} title={tr("onboarding.toene")} description={tr("settingsSoundsPage.dezente_klaenge_fuer_ergebnisse_gesendet")} />

      <Group>
        <Row label={tr("settingsSoundsPage.oberflaechen_toene")} description={tr("settingsSoundsPage.kurze_klaenge_beim_senden_bei")}>
          <Switch checked={p.enabled} onChange={(v) => setUiSoundPrefs({ enabled: v })} label={tr("settingsSoundsPage.oberflaechen_toene")} />
        </Row>
        <Row label={tr("callTile.lautstaerke")} description={p.enabled ? tr("settingsSoundsPage.gilt_fuer_alle_oberflaechen_toene") : tr("settingsSoundsPage.toene_sind_ausgeschaltet")}>
          <div className={p.enabled ? "" : "opacity-50"}>
            <Slider label={tr("settingsSoundsPage.lautstaerke_der_toene")} value={vol} min={0} max={100} step={5} width={240} format={(v) => `${v} %`}
              onChange={setVol} onCommit={(v) => { setUiSoundPrefs({ volume: v }); playUi("tap", { force: true, volume: v }); }} />
          </div>
        </Row>
      </Group>

      <Group title={tr("settingsSoundsPage.klangthema")} description={tr("settingsSoundsPage.beim_waehlen_hoerst_du_eine")} flush>
        <div className="grid grid-cols-1 @md:grid-cols-3 gap-2 p-2.5">
          {UI_SOUND_THEMES.map((t) => {
            const sel = p.theme === t.id;
            return (
              <ChoiceCard key={t.id} selected={sel} onClick={() => pickTheme(t.id)} layoutGroup="sound-theme" label={t.label}>
                <div className="rounded-[10px] h-[76px] flex items-center justify-center relative overflow-hidden"
                  style={{ background: `linear-gradient(140deg, color-mix(in oklab, ${THEME_TINT[t.id]} 34%, transparent), color-mix(in oklab, ${THEME_TINT[t.id]} 8%, transparent))` }}>
                  <div className="nx-wave flex items-center gap-[3px] h-10" data-playing={playing === "theme:" + t.id ? "1" : "0"} aria-hidden>
                    {WAVES[t.id].map((h, i) => (
                      <span key={i} className={t.id === "arcade" ? "w-[5px] rounded-[1px]" : "w-[4px] rounded-full"} style={{ height: `${h * 100}%`, background: THEME_TINT[t.id], ["--i" as any]: i }} />
                    ))}
                  </div>
                  <AnimatePresence>
                    {sel && (
                      <motion.span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-brand text-brand-fg flex items-center justify-center"
                        initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={springBouncy}>
                        <Check size={12} strokeWidth={3} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <div className="px-1.5 pt-2 pb-1">
                  <div className="text-[13.5px] font-semibold text-fg-strong">{t.label}</div>
                  <div className="text-[12px] text-fg-muted leading-snug mt-0.5">{t.desc}</div>
                </div>
              </ChoiceCard>
            );
          })}
        </div>
      </Group>

      <Group title={tr("settingsSoundsPage.klingelton")}>
        <Row label={tr("callIncomingCall.eingehender_anruf")} description={tr("settingsSoundsPage.so_klingelt_es_wenn_dich")}
          icon={<span className="w-8 h-8 rounded-full flex items-center justify-center bg-ok/15 text-ok"><PhoneIncoming size={15} /></span>}>
          <RingButton active={ring === "in"} onClick={() => ringFor("in")} />
        </Row>
        <Row label={tr("designsounds.ausgehender_anruf")} description={tr("settingsSoundsPage.freizeichen_waehrend_du_wartest")}
          icon={<span className="w-8 h-8 rounded-full flex items-center justify-center bg-info/15 text-info"><PhoneOutgoing size={15} /></span>}>
          <RingButton active={ring === "out"} onClick={() => ringFor("out")} />
        </Row>
      </Group>

      <h2 className="section-label text-[12.5px] px-1 mb-2">{tr("settingsSoundsPage.alle_toene")}</h2>
      <div className="grid md:grid-cols-2 gap-x-4">
        {CATS.map((c) => (
          <Group key={c.title} title={c.title} className="!mb-5">
            {c.ids.map((id) => {
              const s = UI_SOUNDS.find((x) => x.id === id);
              if (!s) return null;
              const on = playing === id;
              return (
                <div key={id} className="flex items-center gap-3 pl-4 pr-2 h-11">
                  <span className="flex-1 text-[13px] text-fg truncate">{s.label}</span>
                  <IconButton label={tr("sounds.listenTo", { name: s.label })} size="sm" onClick={() => preview(id)} className={on ? "!text-brand" : ""}>
                    <motion.span animate={on ? { scale: [1, 1.25, 1] } : { scale: 1 }} transition={{ duration: 0.35 }} className="flex"><Play size={13} fill="currentColor" /></motion.span>
                  </IconButton>
                </div>
              );
            })}
          </Group>
        ))}
      </div>

      <NotifyPicker onOpenNotify={onOpenNotify} />
    </div>
  );
}

function RingButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <Button kind={active ? "primary" : "secondary"} size="sm" sound={false} onClick={onClick} icon={active ? <Square size={11} fill="currentColor" /> : <Play size={11} fill="currentColor" />}>
      <span className="relative">
        {active ? tr("settingsSoundsPage.stopp") : tr("settingsSoundsPage.probehoeren")}
        {active && <motion.span className="absolute -bottom-1 left-0 h-[2px] rounded-full bg-current opacity-70" initial={{ width: "0%" }} animate={{ width: "100%" }} transition={{ duration: 3, ease: "linear" }} />}
      </span>
    </Button>
  );
}

/** Auswahl des Benachrichtigungstons (Erwähnungen, Direktnachrichten): Karte wählt + spielt, ▶ hört nur vor. */
function NotifyPicker({ onOpenNotify }: { onOpenNotify: () => void }) {
  const prefs = useStore((s) => s.me?.prefs) ?? {};
  const stored = normalizeNotifySound(prefs.notifySound);
  const [sel, setSel] = useState(stored);
  const [hot, setHot] = useState<string | null>(null);
  useEffect(() => setSel(stored), [stored]);
  const vol = (prefs.notifyVolume ?? 50) / 200;
  const hear = (id: string) => { playNotifySound(id, vol || 0.2); setHot(id); window.setTimeout(() => setHot((h) => (h === id ? null : h)), 600); };
  const pick = async (id: string) => {
    setSel(id); hear(id);
    try { await api("/me", { method: "PATCH", body: { prefs: { notifySound: id } } }); await useStore.getState().loadMe(); } catch { /* bleibt lokal gewählt */ }
  };
  const custom = sel.startsWith("url:");
  return (
    <Group title={tr("userSettings.benachrichtigungston")} description={tr("settingsSoundsPage.erklingt_bei_erwaehnungen_und_direktnachrichten")} flush>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 p-2.5" role="group" aria-label={tr("userSettings.benachrichtigungston")}>
        {Object.entries(NOTIFY_SOUNDS).map(([id, s]) => {
          const on = sel === id;
          return (
            <div key={id} className="relative group">
              <ChoiceCard selected={on} onClick={() => pick(id)} layoutGroup="notify-sound" label={s.label} className="w-full !p-0">
                <div className="flex items-center gap-2.5 h-[52px] pl-2 pr-9">
                  <span className="w-9 h-9 shrink-0 rounded-[10px] flex items-center justify-center text-[18px] leading-none"
                    style={{ background: on ? "color-mix(in oklab, var(--brand) 18%, transparent)" : "var(--bg-3)" }}>
                    <motion.span animate={hot === id ? { scale: [1, 1.25, 1], rotate: [0, -8, 0] } : { scale: 1 }} transition={{ duration: 0.4 }}>{s.emoji}</motion.span>
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold text-fg-strong truncate">{s.label}</span>
                    <span className="block text-[11.5px] text-fg-muted truncate">{s.desc}</span>
                  </span>
                </div>
              </ChoiceCard>
              {id !== "none" && (
                <span className="absolute right-1.5 top-1/2 -translate-y-1/2">
                  <IconButton label={tr("settingsSoundsPage.label_probehoeren", { label: s.label })} size="sm" onClick={() => hear(id)} className={hot === id ? "!text-brand" : ""}><Play size={12} fill="currentColor" /></IconButton>
                </span>
              )}
            </div>
          );
        })}
      </div>
      <div className="divider-x">
        <Row label={custom ? tr("settingsSoundsPage.eigener_ton_aktiv") : tr("settingsSoundsPage.eigener_ton_lautstaerke")} description={tr("settingsSoundsPage.eigene_audiodatei_hochladen_und_die")}
          icon={<span className="w-8 h-8 rounded-full flex items-center justify-center bg-warn/15 text-warn"><Bell size={15} /></span>}>
          <Button kind="secondary" size="sm" onClick={onOpenNotify}>{tr("chatchatState.oeffnen")}</Button>
        </Row>
      </div>
    </Group>
  );
}
