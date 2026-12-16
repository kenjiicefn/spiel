// Begrüßung nach dem ersten Login: nicht-modale, schließbare Karte auf der Startseite (blockiert nichts).
// Schritte: Willkommen → Design → Töne → Los geht's. Speichert me.prefs.onboarded = true (PATCH /me führt prefs zusammen).
import { t } from "../i18n";
import { useState } from "react";
import { X, Sun, Moon, Volume2, VolumeX, Play, Sparkles, Plus, Command, Check, ArrowRight, ArrowLeft } from "lucide-react";
import { useStore } from "../store";
import { api } from "../api";
import { Logo } from "../design/Logo";
import { motion, AnimatePresence, spring, tween, DUR } from "../design/motion";
import { playUi, useUiSoundPrefs, setUiSoundPrefs } from "../design/sounds";
import { Button, IconButton, Switch, Kbd } from "./ui";
import { openPalette, MOD } from "./Shortcuts";

export function useShowOnboarding() {
  const me = useStore((s) => s.me);
  return !!me && !me.prefs?.onboarded;
}

export async function finishOnboarding() {
  const st = useStore.getState();
  if (st.me) st.setState({ me: { ...st.me, prefs: { ...(st.me.prefs ?? {}), onboarded: true } } });
  await api("/me", { method: "PATCH", body: { prefs: { onboarded: true } } }).catch(() => {});
}

const STEPS = ["Willkommen", "Design", t("onboarding.toene"), "Los geht's"];

export default function Onboarding() {
  const me = useStore((s) => s.me);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const sounds = useUiSoundPrefs();
  const theme = me?.app_theme === "light" ? "light" : "dark";
  const go = (n: number) => { setDir(n > step ? 1 : -1); setStep(n); playUi("tap"); };
  const setTheme = async (t: "light" | "dark") => {
    document.documentElement.dataset.theme = t;
    useStore.setState({ me: { ...useStore.getState().me, app_theme: t } });
    playUi("toggleOn");
    await api("/me", { method: "PATCH", body: { appTheme: t } }).catch(() => {});
  };
  const done = (then?: () => void) => { finishOnboarding(); then?.(); };

  return (
    <motion.section data-testid="onboarding" aria-label={t("onboarding.willkommen_bei_nexus")}
      className="edge relative surface overflow-hidden !rounded-[20px] [box-shadow:inset_0_1px_0_var(--glass-highlight),var(--shadow-2)]"
      initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98, transition: tween(DUR.fast) }} transition={spring}>
      <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(600px 220px at 0% 0%, color-mix(in oklab, var(--brand) 22%, transparent), transparent 70%), radial-gradient(500px 200px at 100% 100%, rgb(37 195 242 / .14), transparent 70%)" }} />
      <div className="relative flex items-center gap-2 px-5 pt-4">
        <div className="flex items-center gap-1.5" aria-label={t("onboarding.schritt_v_von_length", { v: step + 1, length: STEPS.length })}>
          {STEPS.map((s, i) => (
            <button key={s} onClick={() => go(i)} aria-label={s} className="h-1.5 rounded-full transition-all duration-300"
              style={{ width: i === step ? 22 : 6, background: i <= step ? "var(--brand)" : "var(--bg-active)" }} />
          ))}
        </div>
        <span className="text-[12px] text-fg-subtle ml-1">{STEPS[step]}</span>
        <IconButton label={t("onboarding.begruessung_ausblenden")} size="sm" className="ml-auto" onClick={() => done()}><X size={15} /></IconButton>
      </div>

      <div className="relative px-5 pb-5 pt-2 min-h-[150px]">
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div key={step} custom={dir}
            initial={{ opacity: 0, x: dir * 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -16, transition: tween(DUR.fast) }} transition={spring}>
            {step === 0 && (
              <div className="flex items-center gap-5">
                <motion.div initial={{ rotate: -10, scale: 0.8 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 14 }} className="shrink-0 hidden sm:block" style={{ filter: "drop-shadow(0 12px 24px rgb(91 108 246 / .4))" }}>
                  <Logo size={72} />
                </motion.div>
                <div className="min-w-0">
                  <h2 className="text-[20px] font-semibold tracking-tight text-fg-strong" style={{ fontFamily: "var(--font-display)" }}>Willkommen bei Nexus, {me?.display_name}!</h2>
                  <p className="text-[13.5px] text-fg-muted mt-1 max-w-lg">{t("onboarding.deine_zentrale_fuer_team_chat")}</p>
                  <div className="flex gap-2 mt-4">
                    <Button onClick={() => go(1)} icon={<ArrowRight size={15} />} sound={false}>{t("onboarding.einrichten")}</Button>
                    <Button kind="ghost" onClick={() => done()} sound={false}>{t("onboarding.spaeter")}</Button>
                  </div>
                </div>
              </div>
            )}
            {step === 1 && (
              <div>
                <h2 className="text-[17px] font-semibold tracking-tight text-fg-strong">{t("onboarding.waehle_dein_design")}</h2>
                <p className="text-[13px] text-fg-muted mt-0.5">{t("onboarding.jederzeit_aenderbar_auch_ueber_die")}</p>
                <div className="grid grid-cols-2 gap-3 mt-3 max-w-md">
                  {([["light", "Hell", Sun], ["dark", "Dunkel", Moon]] as const).map(([k, label, Icon]) => (
                    <button key={k} onClick={() => setTheme(k)} aria-pressed={theme === k}
                      className={`press relative text-left rounded-2xl p-2 border-2 transition-colors ${theme === k ? "border-brand" : "border-[var(--separator)] hover:border-[var(--field-border-hover)]"}`}>
                      <div className="h-16 rounded-xl overflow-hidden flex gap-1 p-1.5" style={{ background: k === "light" ? "linear-gradient(135deg,#eef0ff,#e3f4fb)" : "linear-gradient(135deg,#1a1830,#0d1a24)" }}>
                        <div className="w-3 rounded-md" style={{ background: k === "light" ? "rgb(255 255 255 / .8)" : "rgb(255 255 255 / .08)" }} />
                        <div className="w-10 rounded-md" style={{ background: k === "light" ? "rgb(255 255 255 / .7)" : "rgb(255 255 255 / .06)" }} />
                        <div className="flex-1 rounded-md p-1.5 flex flex-col gap-1" style={{ background: k === "light" ? "rgb(255 255 255 / .85)" : "rgb(255 255 255 / .09)" }}>
                          <div className="h-1.5 w-3/4 rounded-full" style={{ background: k === "light" ? "#d6d8e6" : "#3a3b4d" }} />
                          <div className="h-1.5 w-1/2 rounded-full bg-[#6865f5]" />
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 mt-2 px-1 text-[13px] font-medium text-fg-strong"><Icon size={14} />{label}
                        {theme === k && <span className="ml-auto w-4 h-4 rounded-full bg-brand text-white flex items-center justify-center"><Check size={11} strokeWidth={3} /></span>}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {step === 2 && (
              <div>
                <h2 className="text-[17px] font-semibold tracking-tight text-fg-strong">{t("onboarding.dezente_toene")}</h2>
                <p className="text-[13px] text-fg-muted mt-0.5">{t("onboarding.nexus_bestaetigt_ergebnisse_mit_leisen")}</p>
                <div className="flex flex-wrap items-center gap-3 mt-4">
                  <Button kind="secondary" icon={<Play size={14} />} sound={false} onClick={() => playUi("callConnect", { force: true })}>{t("onboarding.anhoeren")}</Button>
                  <Button kind="ghost" size="sm" sound={false} onClick={() => playUi("success", { force: true })}>{t("onboarding.erfolg")}</Button>
                  <Button kind="ghost" size="sm" sound={false} onClick={() => playUi("complete", { force: true })}>{t("insights.erledigt")}</Button>
                  <div className="flex items-center gap-2.5 ml-auto pr-1 text-[13px] text-fg">
                    {sounds.enabled ? <Volume2 size={15} className="text-fg-muted" /> : <VolumeX size={15} className="text-fg-muted" />}
                    Töne {sounds.enabled ? "an" : "aus"}
                    <Switch checked={sounds.enabled} onChange={(v) => setUiSoundPrefs({ enabled: v })} label={t("onboarding.toene")} />
                  </div>
                </div>
              </div>
            )}
            {step === 3 && (
              <div>
                <h2 className="text-[17px] font-semibold tracking-tight text-fg-strong">{t("onboarding.alles_bereit")}</h2>
                <p className="text-[13px] text-fg-muted mt-0.5">{t("onboarding.leg_deinen_ersten_server_an")}</p>
                <div className="flex flex-wrap gap-2 mt-4">
                  <Button icon={<Plus size={15} />} sound={false} onClick={() => done(() => useStore.getState().openModal("createGuild"))}>{t("onboarding.ersten_server_anlegen")}</Button>
                  <Button kind="secondary" icon={<Command size={14} />} sound={false} onClick={() => done(() => openPalette())}>{t("commandPalette.befehlspalette")} <span className="flex gap-0.5 ml-1"><Kbd>{MOD}</Kbd><Kbd>K</Kbd></span></Button>
                  <Button kind="ghost" icon={<Sparkles size={14} />} onClick={() => { playUi("complete"); done(); }} sound={false}>{t("onboarding.los_geht_s")}</Button>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
        {step > 0 && (
          <div className="absolute right-5 bottom-4 flex gap-1.5 max-md:static max-md:mt-4 max-md:justify-end">
            <IconButton label={t("chatChatDialogs.zurueck")} size="sm" onClick={() => go(step - 1)}><ArrowLeft size={15} /></IconButton>
            {step < STEPS.length - 1 && <Button size="sm" kind="glass" onClick={() => go(step + 1)} sound={false}>{t("onboarding.naechster_schritt")} <ArrowRight size={13} /></Button>}
          </div>
        )}
      </div>
    </motion.section>
  );
}
