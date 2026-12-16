// Soundboard im Call: Raster mit Emoji je Sound, Kategorien, Suche, Favoriten, Lautstärke,
// Vorhören nur für dich (Rechtsklick / Kopfhörer-Knopf) und Abklingzeit gegen Spam.
import { t } from "../i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Star, Headphones, Volume1, Volume2, VolumeX, X } from "lucide-react";
import { motion, AnimatePresence, springSnappy, spring } from "../design/motion";
import { playSound } from "../voice";
import { SB_CATEGORIES, SB_COOLDOWN_MS, describeSoundUrl, previewSound, setSbVolume, soundsFor, takeCooldown, toggleFavorite, useCooldownUntil, useSbPrefs, warmup, type SbCategory, type SbSound } from "./soundboardState";

type Filter = "all" | "fav" | SbCategory;

export function SoundboardPanel({ guildSounds, onClose }: { guildSounds: any[]; onClose: () => void }) {
  const all = useMemo(() => soundsFor(guildSounds), [guildSounds]);
  const { favs, volume } = useSbPrefs();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [flash, setFlash] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const until = useCooldownUntil();
  const [now, setNow] = useState(Date.now());
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => { warmup(all); search.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    if (until <= Date.now()) return;
    const h = window.setInterval(() => { setNow(Date.now()); if (Date.now() >= until) window.clearInterval(h); }, 80);
    return () => window.clearInterval(h);
  }, [until]);
  const cooling = until > now;
  const left = Math.max(0, until - now);

  const hasServer = all.some((s) => s.category === "server");
  const cats = SB_CATEGORIES.filter((c) => c.id !== "server" || hasServer);
  const query = q.trim().toLowerCase();
  const matches = (s: SbSound) => !query || s.name.toLowerCase().includes(query) || s.keywords.includes(query) || s.emoji === query;
  const favList = all.filter((s) => favs.includes(s.key));

  const fire = (s: SbSound) => {
    if (!takeCooldown()) { setBlocked(true); window.setTimeout(() => setBlocked(false), 400); return; }
    setNow(Date.now());
    playSound(s.url);
    setFlash(s.key); window.setTimeout(() => setFlash((f) => (f === s.key ? null : f)), 600);
  };
  const preview = (s: SbSound) => { previewSound(s.url); setFlash("p:" + s.key); window.setTimeout(() => setFlash((f) => (f === "p:" + s.key ? null : f)), 600); };

  const tp = { favs, flash, cooling, onFire: fire, onPreview: preview };
  let body: React.ReactNode;
  if (query || filter !== "all") {
    const list = (filter === "fav" ? favList : filter === "all" ? all : all.filter((s) => s.category === filter)).filter(matches);
    body = list.length ? <div className="pt-1"><Grid list={list} {...tp} /></div> : (
      <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center gap-1.5 px-6">
        <span className="text-3xl">{filter === "fav" && !query ? "⭐" : "🔍"}</span>
        <div className="text-[13.5px] font-semibold text-fg-strong">{filter === "fav" && !query ? t("soundSoundboard.noch_keine_favoriten") : t("soundSoundboard.kein_sound_gefunden")}</div>
        <div className="text-[12.5px] text-fg-muted">{filter === "fav" && !query ? t("soundSoundboard.fahr_ueber_einen_sound_und") : t("settingsRolesPage.nichts_passt_zu_q", { q })}</div>
      </div>
    );
  } else {
    body = (
      <>
        {favList.length > 0 && <Section title={t("soundSoundboard.favoriten")} icon="⭐"><Grid list={favList} {...tp} /></Section>}
        {cats.map((c) => { const list = all.filter((s) => s.category === c.id); return list.length ? <Section key={c.id} title={c.label} icon={c.emoji}><Grid list={list} {...tp} /></Section> : null; })}
      </>
    );
  }

  const VolIcon = volume === 0 ? VolumeX : volume < 50 ? Volume1 : Volume2;
  return (
    <div className="glass-strong shadow-3 rounded-2xl w-[408px] max-w-[calc(100vw-24px)] overflow-hidden flex flex-col" role="dialog" aria-label="Soundboard"
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <div className="flex items-center gap-2 px-3.5 pt-3 max-md:pt-2 max-md:pr-2">
        <div className="text-[14px] font-semibold text-fg-strong tracking-tight">Soundboard</div>
        <span className="text-[11.5px] text-fg-subtle tabular-nums">{t("soundSoundboard.length_sounds", { length: all.length })}</span>
        <div className="flex-1" />
        <label className="flex items-center gap-1.5 text-fg-muted" title={t("soundSoundboard.lautstaerke_volume", { volume })}>
          <button type="button" className="press w-6 h-6 max-md:w-11 max-md:h-11 flex items-center justify-center rounded-md hover:bg-bg-hover" aria-label={volume ? t("soundSoundboard.soundboard_stumm") : t("soundSoundboard.soundboard_laut")} onClick={() => setSbVolume(volume ? 0 : 70)}><VolIcon size={15} /></button>
          <input type="range" min={0} max={100} step={5} value={volume} onChange={(e) => setSbVolume(Number(e.target.value))} aria-label={t("soundSoundboard.soundboard_lautstaerke")} className="w-24 max-md:w-16" />
        </label>
        <button type="button" onClick={onClose} aria-label={t("soundSoundboard.soundboard_schliessen")} className="press w-7 h-7 max-md:w-11 max-md:h-11 rounded-lg flex items-center justify-center text-fg-muted hover:text-fg-strong hover:bg-bg-hover"><X size={15} /></button>
      </div>
      <div className="px-3.5 pt-2.5">
        <div className="relative">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
          <input ref={search} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("soundSoundboard.sound_suchen")} className="field !h-8 max-md:!h-11 !py-1 !pl-8 !text-[13px]"
            onKeyDown={(e) => { if (e.key === "Enter") { const first = (filter === "fav" ? favList : filter === "all" ? all : all.filter((s) => s.category === filter)).find(matches); if (first) fire(first); } }} />
        </div>
      </div>
      <div className="flex items-center gap-1 px-3 pt-2 pb-2 overflow-x-auto [scrollbar-width:none] border-b border-[var(--separator)]" role="tablist" aria-label={t("connectorsView.kategorien")}>
        {([["all", "Alle", ""], ["fav", "Favoriten", "⭐"], ...cats.map((c) => [c.id, c.label, c.emoji])] as [Filter, string, string][]).map(([id, label, emo]) => (
          <button key={id} type="button" role="tab" aria-selected={filter === id} onClick={() => setFilter(id)}
            className={`relative shrink-0 h-7 max-md:h-11 px-2.5 max-md:px-3.5 rounded-full text-[12px] font-medium transition-colors ${filter === id ? "text-fg-strong" : "text-fg-muted hover:text-fg hover:bg-bg-hover"}`}>
            {filter === id && <motion.span layoutId="sb-cat" className="absolute inset-0 rounded-full bg-bg-active" transition={springSnappy} />}
            <span className="relative flex items-center gap-1">{emo && <span className="text-[12px] leading-none">{emo}</span>}{label}</span>
          </button>
        ))}
      </div>
      <motion.div className="h-[316px] max-md:h-[min(316px,38dvh)] overflow-y-auto px-3 pb-3 relative" animate={blocked ? { x: [0, -5, 5, -3, 0] } : { x: 0 }} transition={{ duration: 0.3 }}>
        {body}
      </motion.div>
      <div className="min-h-9 px-3.5 py-1.5 flex items-center gap-2 border-t border-[var(--separator)] bg-bg-1 text-[11.5px] text-fg-subtle relative">
        {cooling ? <span className="text-fg-muted tabular-nums">Gleich wieder bereit · {(left / 1000).toFixed(1)} s</span> : <span>{t("soundSoundboard.klick_fuer_alle_rechtsklick_oder")} <Headphones size={11} className="inline -mt-px" />: nur du hörst es</span>}
        <AnimatePresence>
          {cooling && (
            <motion.span key={until} className="absolute left-0 bottom-0 h-[2px] bg-brand origin-left" style={{ width: "100%" }}
              initial={{ scaleX: 1 }} animate={{ scaleX: 0 }} exit={{ opacity: 0 }} transition={{ duration: Math.max(0.05, left / 1000), ease: "linear" }} />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

type TileProps = { favs: string[]; flash: string | null; cooling: boolean; onFire: (s: SbSound) => void; onPreview: (s: SbSound) => void };
function Grid({ list, ...p }: TileProps & { list: SbSound[] }) {
  return <div className="grid grid-cols-4 max-[420px]:grid-cols-3 gap-1.5">{list.map((s) => <Tile key={s.key} s={s} {...p} />)}</div>;
}
function Tile({ s, favs, flash, cooling, onFire, onPreview }: TileProps & { s: SbSound }) {
  const fav = favs.includes(s.key);
  const on = flash === s.key, pv = flash === "p:" + s.key;
  return (
    <div className="group relative" data-sound={s.key}>
      <button type="button" onClick={() => onFire(s)} onContextMenu={(e) => { e.preventDefault(); onPreview(s); }}
        aria-label={t("soundSoundboard.name_fuer_alle_abspielen", { name: s.name })} title={t("soundSoundboard.name_klick_fuer_alle_rechtsklick", { name: s.name })}
        className={`press w-full h-[68px] max-md:h-[76px] rounded-xl flex flex-col items-center justify-center gap-1 px-1 transition-[background-color,border-color,opacity] border ${on ? "bg-brand/15 border-brand/40" : "bg-bg-3 border-transparent hover:bg-bg-active hover:border-[var(--separator)]"} ${cooling ? "opacity-60" : ""}`}>
        <motion.span className="text-[24px] leading-none" animate={on ? { scale: [1, 1.35, 1], rotate: [0, -10, 6, 0] } : pv ? { scale: [1, 1.15, 1] } : { scale: 1 }} transition={{ duration: 0.45 }}>{s.emoji}</motion.span>
        <span className="text-[11.5px] font-medium text-fg leading-tight max-w-full truncate">{s.name}</span>
      </button>
      <button type="button" onClick={() => toggleFavorite(s.key)} aria-label={fav ? t("soundSoundboard.name_aus_favoriten_entfernen", { name: s.name }) : t("soundSoundboard.name_zu_favoriten", { name: s.name })} aria-pressed={fav}
        className={`absolute top-0.5 right-0.5 w-6 h-6 max-md:w-8 max-md:h-8 rounded-md flex items-center justify-center transition-opacity hover:bg-bg-hover ${fav ? "opacity-100 text-warn" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-70 text-fg-subtle hover:text-warn"}`}>
        <Star size={13} fill={fav ? "currentColor" : "none"} />
      </button>
      <button type="button" onClick={() => onPreview(s)} aria-label={t("soundSoundboard.name_nur_fuer_dich_vorhoeren", { name: s.name })}
        className={`absolute top-0.5 left-0.5 w-6 h-6 max-md:w-8 max-md:h-8 rounded-md flex items-center justify-center transition-opacity hover:bg-bg-hover ${pv ? "opacity-100 text-brand" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-70 text-fg-subtle hover:text-fg-strong"}`}>
        <Headphones size={12} />
      </button>
    </div>
  );
}

function Section({ title, icon, children }: { title: string; icon: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="section-label pt-3 pb-1.5 px-0.5 flex items-center gap-1.5"><span className="text-[12px] leading-none">{icon}</span>{title}</div>
      {children}
    </div>
  );
}

/** Kleine Hinweise oben im Call: „Anna · 📯 Airhorn“ (für alle, die den Sound hören). */
export function SoundboardActivity({ channelId, guildSounds, nameOf }: { channelId: string; guildSounds: any[]; nameOf: (userId?: string) => string }) {
  const [items, setItems] = useState<{ id: number; text: string; emoji: string }[]>([]);
  const ref = useRef({ guildSounds, nameOf });
  ref.current = { guildSounds, nameOf };
  useEffect(() => {
    let n = 0;
    const h = (e: Event) => {
      const d = (e as CustomEvent).detail as { url: string; userId?: string; channelId?: string; entrance?: boolean };
      if (d.channelId && d.channelId !== channelId) return;
      const info = describeSoundUrl(d.url, ref.current.guildSounds);
      const id = Date.now() + n++;
      const who = ref.current.nameOf(d.userId);
      setItems((xs) => [...xs.slice(-2), { id, emoji: info?.emoji ?? "🔊", text: d.entrance ? `${who} ist da` : `${who} · ${info?.name ?? "Sound"}` }]);
      window.setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 2600);
    };
    window.addEventListener("nexus:soundboard", h);
    return () => window.removeEventListener("nexus:soundboard", h);
  }, [channelId]);
  return (
    <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5" aria-live="polite">
      <AnimatePresence>
        {items.map((it) => (
          <motion.div key={it.id} layout className="glass-strong shadow-2 rounded-full h-8 pl-2 pr-3 flex items-center gap-2 text-[12.5px] font-medium text-fg-strong"
            initial={{ opacity: 0, y: -10, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.95 }} transition={spring}>
            <span className="text-[17px] leading-none">{it.emoji}</span>{it.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export { SB_COOLDOWN_MS };
