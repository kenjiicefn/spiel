// Einstellungen → Darstellung: Theme-Kacheln (Mini-Fenster), Akzentfarbe, Text & Dichte, Bewegung, App-Icon, eigenes Theme.
import { useState } from "react";
import { Check, Monitor } from "lucide-react";
import { useStore } from "../store";
import { api } from "../api";
import { Button, Switch, toast } from "../components/ui";
import { motion, AnimatePresence, springBouncy, Collapse } from "../design/motion";
import { APP_ICONS, appIconSvg, applyAppIcon, type CustomTheme } from "../premium";
import { ACCENTS, applyAccent, applyReduceMotion, applyTheme } from "./appearance";
import { Group, Row, Slider, ChoiceCard, ColorDot, PageHeader, type SettingsItem } from "./kit";

type Look = { bg: string; pane: string; brand: string; fg: string; line: string };
const LOOKS: Record<string, Look> = {
  dark: { bg: "radial-gradient(120% 90% at 0% 0%, #4b47c9 0%, transparent 60%), radial-gradient(90% 80% at 100% 100%, #6a3aa8 0%, transparent 60%), #0d0e15", pane: "rgb(30 31 41 / .82)", brand: "#6865f5", fg: "#e4e5ec", line: "rgb(255 255 255 / .12)" },
  light: { bg: "radial-gradient(120% 90% at 0% 0%, #b9b6ff 0%, transparent 60%), radial-gradient(90% 80% at 100% 100%, #ffc6de 0%, transparent 60%), #f1f2f8", pane: "rgb(255 255 255 / .82)", brand: "#5753e0", fg: "#1d1d22", line: "rgb(20 24 48 / .12)" },
  midnight: { bg: "radial-gradient(110% 80% at 0% 0%, #23225e 0%, transparent 60%), #000", pane: "rgb(16 16 21 / .92)", brand: "#6865f5", fg: "#e4e5ec", line: "rgb(255 255 255 / .1)" },
  aurora: { bg: "radial-gradient(120% 90% at 0% 0%, #0f8a7a 0%, transparent 60%), radial-gradient(100% 90% at 100% 0%, #5a3fc0 0%, transparent 60%), #07141c", pane: "rgb(18 30 40 / .84)", brand: "#19c3ac", fg: "#e4f2f0", line: "rgb(255 255 255 / .12)" },
  sunset: { bg: "radial-gradient(120% 90% at 0% 0%, #c23b46 0%, transparent 60%), radial-gradient(100% 90% at 100% 0%, #c27a2e 0%, transparent 60%), radial-gradient(100% 90% at 80% 110%, #6f3aa6 0%, transparent 60%), #1c0d16", pane: "rgb(42 22 34 / .84)", brand: "#f2683f", fg: "#f6e8ea", line: "rgb(255 255 255 / .12)" },
  ocean: { bg: "radial-gradient(120% 90% at 0% 0%, #0b63c4 0%, transparent 60%), radial-gradient(100% 90% at 100% 0%, #0a8f8a 0%, transparent 60%), #06111f", pane: "rgb(16 28 46 / .84)", brand: "#3a95ff", fg: "#e6eefa", line: "rgb(255 255 255 / .12)" },
  forest: { bg: "radial-gradient(120% 90% at 0% 0%, #2a8a46 0%, transparent 60%), radial-gradient(100% 90% at 100% 0%, #0d6b58 0%, transparent 60%), #081209", pane: "rgb(18 30 22 / .86)", brand: "#3fc463", fg: "#e6f2e8", line: "rgb(255 255 255 / .12)" },
};
const THEMES: [string, string][] = [["dark", "Dunkel"], ["light", "Hell"], ["midnight", "Mitternacht"], ["aurora", "Aurora ✦"], ["sunset", "Sonnenuntergang ✦"], ["ocean", "Ozean ✦"], ["forest", "Wald ✦"]];

/** Mini-Fenster in den Farben eines Themes. */
function Mockup({ look, accent }: { look: Look; accent?: string | null }) {
  const brand = accent || look.brand;
  return (
    <div className="absolute inset-0 p-2 flex gap-1.5" style={{ background: look.bg }}>
      <div className="w-[30%] rounded-[6px] p-1.5 flex flex-col gap-1" style={{ background: look.pane, boxShadow: `inset 0 0 0 .5px ${look.line}` }}>
        <div className="flex gap-[3px] mb-0.5">{["#ff5f57", "#febc2e", "#28c840"].map((c) => <span key={c} className="w-[5px] h-[5px] rounded-full" style={{ background: c }} />)}</div>
        <span className="h-[5px] rounded-full" style={{ background: brand, opacity: 0.9, width: "80%" }} />
        <span className="h-[4px] rounded-full w-[65%]" style={{ background: look.fg, opacity: 0.25 }} />
        <span className="h-[4px] rounded-full w-[72%]" style={{ background: look.fg, opacity: 0.25 }} />
        <span className="h-[4px] rounded-full w-[50%]" style={{ background: look.fg, opacity: 0.25 }} />
      </div>
      <div className="flex-1 rounded-[6px] p-1.5 flex flex-col justify-end gap-1" style={{ background: look.pane, boxShadow: `inset 0 0 0 .5px ${look.line}` }}>
        <span className="h-[7px] rounded-[4px] w-[55%]" style={{ background: look.fg, opacity: 0.18 }} />
        <span className="h-[7px] rounded-[4px] w-[45%] self-end" style={{ background: brand }} />
        <span className="h-[7px] rounded-[4px] w-[62%]" style={{ background: look.fg, opacity: 0.18 }} />
        <span className="h-[8px] rounded-[4px] w-full mt-0.5" style={{ boxShadow: `inset 0 0 0 .5px ${look.line}`, background: "rgb(127 127 127 / .08)" }} />
      </div>
    </div>
  );
}

const savePrefs = async (prefs: Record<string, any>) => { await api("/me", { method: "PATCH", body: { prefs } }); await useStore.getState().loadMe(); };

export default function AppearancePage({ item }: { item: SettingsItem }) {
  const { me, loadMe } = useStore();
  const prefs = me.prefs ?? {};
  const [ct, setCt] = useState<CustomTheme>(prefs.customTheme ?? { a: "#6a3df0", b: "#00a3c4", accent: "#ff5ca8", angle: 135 });
  const [theme, setThemeState] = useState<string>(me.app_theme ?? "dark");
  const [accent, setAccent] = useState<string | null>(prefs.accent ?? null);
  const [compact, setCompact] = useState(!!prefs.compact);
  const [reduce, setReduce] = useState(!!prefs.reduceMotion);
  const [fontScale, setFontScale] = useState<number>(prefs.fontScale ?? 100);
  const appIcon = prefs.appIcon ?? "default";

  const setTheme = async (t: string) => {
    setThemeState(t);
    applyTheme(t, t === "custom" ? ct : null);
    await api("/me", { method: "PATCH", body: { appTheme: t, ...(t === "custom" ? { prefs: { customTheme: ct } } : {}) } }).catch((e) => toast(e.message));
    loadMe();
  };
  const updateCustom = (p: Partial<CustomTheme>) => { const next = { ...ct, ...p }; setCt(next); if (theme === "custom") applyTheme("custom", next); };
  const saveCustom = async () => { setThemeState("custom"); applyTheme("custom", ct); await api("/me", { method: "PATCH", body: { appTheme: "custom", prefs: { customTheme: ct } } }); await loadMe(); toast("Eigenes Theme gespeichert"); };
  const pickAccent = async (c: string | null) => { setAccent(c); applyAccent(c); await savePrefs({ accent: c }); };
  const customLook: Look = { bg: `linear-gradient(${ct.angle ?? 135}deg, color-mix(in oklab, ${ct.a} 55%, #0b0b10), color-mix(in oklab, ${ct.b} 55%, #0b0b10))`, pane: "rgb(20 20 28 / .6)", brand: ct.accent, fg: "#eee", line: "rgb(255 255 255 / .12)" };

  const tile = (id: string, label: string, mock: React.ReactNode) => (
    <ChoiceCard key={id} selected={theme === id} onClick={() => setTheme(id)} layoutGroup="theme-tile">
      <div className="relative aspect-[16/10] rounded-[10px] overflow-hidden" style={{ boxShadow: "inset 0 0 0 .5px rgb(0 0 0 / .2)" }}>
        {mock}
        <AnimatePresence>
          {theme === id && (
            <motion.span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-brand text-brand-fg flex items-center justify-center shadow-1"
              initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={springBouncy}>
              <Check size={12} strokeWidth={3} />
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <div className="text-[12.5px] text-center mt-1.5 mb-0.5 text-fg font-medium">{label}</div>
    </ChoiceCard>
  );

  return (
    <div>
      <PageHeader item={item} title="Darstellung" description="Wähle Farben, Akzent und Dichte. Änderungen gelten sofort und auf allen deinen Geräten." />

      <Group title="Erscheinungsbild" flush description="✦ = Theme mit Farbverlauf. „Automatisch“ folgt der Hell-/Dunkel-Einstellung deines Systems.">
        <div className="grid grid-cols-2 @lg:grid-cols-4 gap-1.5 p-2.5">
          {tile("auto", "Automatisch", (
            <>
              <Mockup look={LOOKS.dark} accent={accent} />
              <div className="absolute inset-0" style={{ clipPath: "polygon(100% 0, 100% 100%, 0 100%)" }}><Mockup look={LOOKS.light} accent={accent} /></div>
              <span className="absolute bottom-1.5 left-1.5 w-5 h-5 rounded-md bg-black/45 text-white flex items-center justify-center"><Monitor size={11} /></span>
            </>
          ))}
          {THEMES.map(([k, l]) => tile(k, l, <Mockup look={LOOKS[k]} accent={accent} />))}
          {tile("custom", "Eigenes ✦", <Mockup look={customLook} />)}
        </div>
        <Collapse open={theme === "custom"}>
          <div className="px-4 py-3.5 divider-x flex flex-wrap items-center gap-5">
            <span className="text-[13px] font-medium text-fg-strong mr-auto">Eigenes Theme gestalten</span>
            <span className="flex items-center gap-2 text-[12.5px] text-fg-muted">Farbe 1 <ColorDot label="Farbe 1" value={ct.a} onChange={(v) => updateCustom({ a: v })} /></span>
            <span className="flex items-center gap-2 text-[12.5px] text-fg-muted">Farbe 2 <ColorDot label="Farbe 2" value={ct.b} onChange={(v) => updateCustom({ b: v })} /></span>
            <span className="flex items-center gap-2 text-[12.5px] text-fg-muted">Akzent <ColorDot label="Akzent des eigenen Themes" value={ct.accent} onChange={(v) => updateCustom({ accent: v })} /></span>
            <span className="flex items-center gap-2 text-[12.5px] text-fg-muted">Winkel <Slider label="Winkel" value={ct.angle ?? 135} min={0} max={360} step={5} width={170} format={(v) => `${v}°`} onChange={(v) => updateCustom({ angle: v })} /></span>
            <Button size="sm" onClick={saveCustom}>Anwenden & speichern</Button>
          </div>
        </Collapse>
      </Group>

      <Group title="Akzentfarbe" description={theme === "custom" ? "Beim eigenen Theme gilt dessen Akzentfarbe." : "Färbt Knöpfe, Auswahl und Hervorhebungen. „Theme“ nutzt die Farbe des gewählten Themes."}>
        <div className="flex items-center gap-2.5 flex-wrap px-4 py-3.5">
          <button onClick={() => pickAccent(null)} aria-pressed={!accent} title="Farbe des Themes"
            className="press h-8 px-3 rounded-full text-[12.5px] font-medium border border-[var(--separator)] bg-bg-3 text-fg-strong" style={!accent ? { boxShadow: "0 0 0 2px var(--brand)" } : undefined}>Theme</button>
          {ACCENTS.map((a) => (
            <button key={a.id} onClick={() => pickAccent(a.color)} aria-pressed={accent === a.color} aria-label={`Akzent ${a.label}`} title={a.label}
              className="press relative w-8 h-8 rounded-full flex items-center justify-center"
              style={{ background: `linear-gradient(180deg, color-mix(in oklab, ${a.color} 80%, white), ${a.color})`, boxShadow: accent === a.color ? `0 0 0 2px var(--bg-2), 0 0 0 4px ${a.color}` : "inset 0 0 0 .5px rgb(0 0 0 / .2)" }}>
              <AnimatePresence>{accent === a.color && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={springBouncy} className="text-white"><Check size={14} strokeWidth={3} /></motion.span>}</AnimatePresence>
            </button>
          ))}
          <span className="w-px h-6 bg-[var(--separator)] mx-1" />
          <ColorDot label="Eigene Akzentfarbe" value={accent ?? "#6865f5"} onChange={(v) => { setAccent(v); applyAccent(v); }} />
          {accent && !ACCENTS.some((a) => a.color === accent) && <Button size="sm" kind="secondary" onClick={() => pickAccent(accent)}>Übernehmen</Button>}
        </div>
      </Group>

      <Group title="Text & Dichte">
        <Row label="Schriftgröße" description="Skaliert die gesamte Oberfläche.">
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-fg-muted">A</span>
            <Slider label="Schriftgröße" value={fontScale} min={85} max={125} step={5} width={200} format={(v) => `${v} %`}
              onChange={(v) => { setFontScale(v); document.documentElement.style.fontSize = `${v}%`; }} onCommit={(v) => savePrefs({ fontScale: v })} />
          </div>
        </Row>
        <Row label="Kompakter Modus" description="Weniger Abstand zwischen Nachrichten.">
          <Switch checked={compact} label="Kompakter Modus" onChange={async (x) => { setCompact(x); document.documentElement.dataset.compact = x ? "1" : ""; await savePrefs({ compact: x }); }} />
        </Row>
        <Row label="Bewegung reduzieren" description="Schaltet Übergänge und Animationen weitgehend ab. Die Systemeinstellung wird immer beachtet.">
          <Switch checked={reduce} label="Bewegung reduzieren" onChange={async (x) => { setReduce(x); applyReduceMotion(x); await savePrefs({ reduceMotion: x }); }} />
        </Row>
      </Group>

      <Group title="App-Icon" flush description="Ändert das Tab-Symbol im Browser und das Fenster- bzw. Taskleisten-Icon der Desktop-App.">
        <div className="grid grid-cols-8 gap-1 p-2.5">
          {APP_ICONS.map((i) => (
            <ChoiceCard key={i.id} selected={appIcon === i.id} onClick={async () => { applyAppIcon(i.id); await savePrefs({ appIcon: i.id }); }} layoutGroup="app-icon" label={i.label}>
              <img alt="" src={`data:image/svg+xml;utf8,${encodeURIComponent(appIconSvg(i.id))}`} className="w-full aspect-square rounded-[22%] shadow-1" />
              <div className="text-[11px] text-center text-fg-muted mt-1 truncate">{i.label}</div>
            </ChoiceCard>
          ))}
        </div>
      </Group>
    </div>
  );
}
