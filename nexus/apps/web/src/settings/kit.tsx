// Bausteine für die Einstellungen (macOS-Systemeinstellungen / Linear-Stil):
// Vollbild-Ansicht mit Glas-Seitenleiste + Suche, Seiten mit Karten-Gruppen aus Zeilen (Label links, Steuerelement rechts).
import { useFocusTrap } from "../a11y/focus";
import { t } from "../i18n";
import { useEffect, useMemo, useRef, useState, type ReactNode, type ComponentType } from "react";
import { Search, X, ImagePlus, RotateCcw, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { motion, AnimatePresence, spring, springSnappy, springBouncy, tween, DUR } from "../design/motion";
import { playUi } from "../design/sounds";
import { Button, IconButton, Kbd } from "../components/ui";
import "./settings.css";

const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");

export type SettingsItem = {
  id: string;
  label: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  /** Kachelfarbe (CSS-Farbe), wie die bunten Symbole in den macOS-Einstellungen */
  color: string;
  /** zusätzliche Suchbegriffe (werden nicht angezeigt) */
  keywords?: string;
  /** breitere Inhaltsspalte (Statistiken) */
  wide?: boolean;
};
export type SettingsSection = { title: string; items: SettingsItem[] };

/** Farbige Symbol-Kachel (macOS-Stil). */
export function IconTile({ icon: I, color, size = 24 }: { icon: SettingsItem["icon"]; color: string; size?: number }) {
  return (
    <span className="inline-flex items-center justify-center shrink-0 text-white rounded-[7px]"
      style={{ width: size, height: size, background: `linear-gradient(180deg, color-mix(in oklab, ${color} 82%, white), ${color})`, boxShadow: "inset 0 0.5px 0 rgb(255 255 255 / .35), 0 1px 2px rgb(0 0 0 / .18)" }}>
      <I size={Math.round(size * 0.6)} strokeWidth={2.1} />
    </span>
  );
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Vollbild-Einstellungen. Esc oder ✕ schließt, „/“ bzw. Strg+F fokussiert die Suche. */
export function SettingsShell({ header, sections, active, onSelect, onClose, footer, children, ariaLabel }: {
  header: ReactNode; sections: SettingsSection[]; active: string; onSelect: (id: string) => void; onClose: () => void;
  footer?: ReactNode; children: ReactNode; ariaLabel: string;
}) {
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose); closeRef.current = onClose;
  // Mobil: entweder Liste oder Seite (Vollbild mit Rückpfeil). Wurde direkt eine Seite geöffnet, startet sie sofort.
  const [mobilePage, setMobilePage] = useState(() => active !== sections[0]?.items[0]?.id);

  const filtered = useMemo(() => {
    const n = norm(q.trim());
    if (!n) return sections;
    return sections.map((s) => ({ ...s, items: s.items.filter((i) => norm(`${i.label} ${i.keywords ?? ""} ${s.title}`).includes(n)) })).filter((s) => s.items.length);
  }, [q, sections]);
  const flat = filtered.flatMap((s) => s.items);
  const activeItem = sections.flatMap((s) => s.items).find((i) => i.id === active);
  useEffect(() => setCursor(0), [q]);
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [active]);

  useEffect(() => {
    playUi("open");
    const h = (e: KeyboardEvent) => {
      // Ein Dialog über den Einstellungen (z. B. Bestätigung) hat Vorrang
      const others = [...document.querySelectorAll('[aria-modal="true"], [data-esc-layer]')].filter((el) => !el.hasAttribute("data-settings-root"));
      if (others.length) return;
      const inField = (e.target as HTMLElement)?.closest?.("input, textarea, select, [contenteditable=true]");
      if (e.key === "Escape") {
        if (document.activeElement === searchRef.current && searchRef.current?.value) return; // Suche leert sich selbst
        e.preventDefault(); e.stopPropagation(); playUi("close"); closeRef.current();
      } else if ((e.key === "/" && !inField) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f")) {
        e.preventDefault(); searchRef.current?.focus(); searchRef.current?.select();
      }
    };
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  }, []);

  const pick = (id: string) => { setMobilePage(true); if (id !== active) onSelect(id); };
  const rootRef = useRef<HTMLDivElement>(null);
  useFocusTrap(rootRef);
  const onSearchKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(flat.length - 1, c + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)); }
    else if (e.key === "Enter" && flat[cursor]) { e.preventDefault(); pick(flat[cursor].id); }
    else if (e.key === "Escape" && q) { e.preventDefault(); e.stopPropagation(); setQ(""); }
  };

  return (
    <div ref={rootRef} data-focus-trap data-settings-root="" role="dialog" aria-modal="true" aria-label={ariaLabel} className="fixed inset-0 z-50 flex settings-bg animate-fade-in">
      <aside className={cx("w-full md:w-[276px] shrink-0 p-2.5 md:pr-0 flex", mobilePage ? "max-md:hidden" : "")}>
        <div className="pane flex-1 flex flex-col min-h-0">
          <div className="px-3.5 pt-4 pb-3 flex items-center gap-2"><div className="flex-1 min-w-0">{header}</div>
            <IconButton label={t("settingskit.einstellungen_verlassen")} onClick={() => { playUi("close"); onClose(); }} className="md:!hidden glass-subtle !rounded-full shrink-0"><X size={17} /></IconButton></div>
          <div className="px-3 pb-2">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
              <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onSearchKey} placeholder={t("chatChatPanel.suchen")} aria-label={t("settingskit.einstellungen_durchsuchen")}
                className="field !h-11 md:!h-8 !py-0 !pl-8 !pr-7 !text-[14px] md:!text-[13px] !rounded-lg" />
              {q && <button onClick={() => { setQ(""); searchRef.current?.focus(); }} aria-label={t("chatChatPanel.suche_leeren")} className="absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center bg-bg-3 text-fg-muted hover:text-fg"><X size={11} /></button>}
            </div>
          </div>
          <nav className="flex-1 overflow-y-auto px-2 pb-3" aria-label={t("settingskit.bereiche")}>
            {filtered.map((s) => (
              <div key={s.title} className="mt-2.5 first:mt-1">
                <div className="section-label px-2.5 mb-1 text-[11.5px] text-fg-subtle">{s.title}</div>
                {s.items.map((i) => {
                  const sel = i.id === active, hot = q && flat[cursor]?.id === i.id;
                  return (
                    <button key={i.id} onClick={() => pick(i.id)} aria-current={sel ? "page" : undefined}
                      className={cx("relative w-full flex items-center gap-2.5 h-12 md:h-8 px-2 rounded-lg text-left text-[15px] md:text-[13.5px] transition-colors", sel ? "text-fg-strong font-medium" : "text-fg hover:bg-bg-hover", hot && !sel && "bg-bg-hover")}>
                      {sel && <motion.span layoutId="settings-nav-pill" className="absolute inset-0 rounded-lg bg-bg-active" style={{ boxShadow: "inset 0 0 0 0.5px var(--separator)" }} transition={springSnappy} />}
                      <span className="relative"><IconTile icon={i.icon} color={i.color} size={22} /></span>
                      <span className="relative truncate flex-1">{i.label}</span>
                      <ChevronRight size={16} className="relative text-fg-subtle md:hidden" />
                    </button>
                  );
                })}
              </div>
            ))}
            {!filtered.length && (
              <div className="text-center px-4 py-10 text-[13px] text-fg-muted">
                <Search size={20} className="mx-auto mb-2 text-fg-subtle" />
                {t("settingskit.keine_treffer_fuer_q", { q })}
              </div>
            )}
          </nav>
          {footer && <div className="px-2 py-2 divider-x">{footer}</div>}
        </div>
      </aside>

      <main className={cx("flex-1 min-w-0 relative flex-col md:flex", mobilePage ? "flex" : "max-md:hidden")}>
        <div className="md:hidden shrink-0 h-14 px-2 flex items-center gap-1 border-b border-[var(--separator)] glass-subtle !rounded-none">
          <IconButton label={t("settingskit.zur_uebersicht")} onClick={() => { playUi("tap"); setMobilePage(false); }}><ChevronLeft size={22} /></IconButton>
          <div className="flex-1 min-w-0 text-[16px] font-semibold text-fg-strong truncate tracking-tight">{activeItem?.label}</div>
          <IconButton label={t("settingskit.einstellungen_verlassen")} onClick={() => { playUi("close"); onClose(); }}><X size={18} /></IconButton>
        </div>
        <div className="hidden md:flex absolute top-4 right-5 z-20 flex-col items-center gap-1">
          <IconButton label={t("callRoster.schliessen")} onClick={() => { playUi("close"); onClose(); }} className="glass-subtle !rounded-full"><X size={17} /></IconButton>
          <span className="text-[10.5px] text-fg-subtle select-none" aria-hidden><Kbd>esc</Kbd></span>
        </div>
        <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={active} className={cx("@container mx-auto px-4 md:pl-6 md:pr-16 lg:pl-10 lg:pr-[72px] pt-5 md:pt-12 pb-24", activeItem?.wide ? "max-w-[1180px]" : "max-w-[780px]")}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: tween(DUR.base) }} exit={{ opacity: 0, y: -4, transition: tween(DUR.instant) }}>
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

/** Seitenkopf: große Kachel + Titel + Beschreibung, Aktionen rechts. */
export function PageHeader({ item, title, description, actions }: { item?: SettingsItem; title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex items-start gap-3 md:gap-4 mb-6 md:mb-7 flex-wrap">
      {item && <IconTile icon={item.icon} color={item.color} size={44} />}
      <div className="flex-1 min-w-0">
        <h1 className="text-[22px] md:text-[24px] leading-tight font-semibold text-fg-strong tracking-tight" style={{ fontFamily: "var(--font-display)" }}>{title}</h1>
        {description && <p className="text-[13.5px] text-fg-muted mt-1 max-w-[560px]">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0 pt-1 md:pr-12">{actions}</div>}
    </header>
  );
}

/** Karten-Gruppe mit Abschnittstitel. Kinder sind meist <Row>s (werden durch Linien getrennt). */
export function Group({ title, description, children, action, flush, className = "" }: { title?: ReactNode; description?: ReactNode; children: ReactNode; action?: ReactNode; flush?: boolean; className?: string }) {
  return (
    <section className={cx("mb-6 md:mb-7 nx-rise", className)}>
      {(title || action) && (
        <div className="flex items-end justify-between gap-3 px-1 mb-2">
          {title && <h2 className="section-label text-[12.5px]">{title}</h2>}
          {action}
        </div>
      )}
      <div className={cx("surface nx-group", flush ? "" : "[&>*+*]:border-t [&>*+*]:border-[var(--separator)]")}>{children}</div>
      {description && <p className="text-[12px] text-fg-subtle px-1 mt-2 leading-relaxed">{description}</p>}
    </section>
  );
}

/** Zeile: Label + Beschreibung links, Steuerelement rechts. `stacked` legt das Steuerelement darunter. */
export function Row({ label, description, children, stacked, icon, className = "" }: { label: ReactNode; description?: ReactNode; children?: ReactNode; stacked?: boolean; icon?: ReactNode; className?: string }) {
  return (
    <div className={cx("nx-row px-4 py-3", stacked ? "" : "flex items-center justify-between gap-3 md:gap-6 max-sm:flex-wrap", className)}>
      <div className="flex items-center gap-3 min-w-0">
        {icon}
        <div className="min-w-0">
          <div className="text-[13.5px] text-fg-strong font-medium">{label}</div>
          {description && <div className="text-[12.5px] text-fg-muted mt-0.5 leading-snug">{description}</div>}
        </div>
      </div>
      {children && <div className={stacked ? "mt-3" : "shrink-0 flex items-center gap-2"}>{children}</div>}
    </div>
  );
}

/** Innenabstand für freie Inhalte in einer Gruppe. */
export const Pad = ({ children, className = "" }: { children: ReactNode; className?: string }) => <div className={cx("p-4", className)}>{children}</div>;

/** Schöner Schieberegler (native range, damit Tastatur/Screenreader funktionieren). */
export function Slider({ value, min, max, step = 1, onChange, onCommit, label, width = 220, format }: {
  value: number; min: number; max: number; step?: number; onChange: (v: number) => void; onCommit?: (v: number) => void; label: string; width?: number | string; format?: (v: number) => ReactNode;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  const commit = (e: any) => onCommit?.(Number(e.currentTarget.value));
  return (
    <div className="flex items-center gap-3" style={{ width }}>
      <input type="range" className="nx-slider flex-1 min-w-0" aria-label={label} min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit}
        style={{ background: `linear-gradient(90deg, var(--brand) ${pct}%, var(--bg-3) ${pct}%)` }} />
      {format && <span className="text-[12.5px] text-fg-muted tabular-nums w-12 text-right">{format(value)}</span>}
    </div>
  );
}

/** Auswahl-Kachel mit animiertem Ring (Themes, Vorlagen, Klangthemen …). */
export function ChoiceCard({ selected, onClick, children, className = "", label, layoutGroup }: { selected: boolean; onClick: () => void; children: ReactNode; className?: string; label?: string; layoutGroup?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected} aria-label={label}
      className={cx("press relative text-left rounded-[14px] p-1.5 transition-colors flex flex-col justify-start", selected ? "" : "hover:bg-bg-hover", className)}>
      {selected && layoutGroup && <motion.span layoutId={layoutGroup} className="absolute inset-0 rounded-[14px] pointer-events-none" transition={springSnappy}
        style={{ boxShadow: "0 0 0 2px var(--brand), 0 6px 20px -8px color-mix(in oklab, var(--brand) 70%, transparent)" }} />}
      {selected && !layoutGroup && <span className="absolute inset-0 rounded-[14px] pointer-events-none" style={{ boxShadow: "0 0 0 2px var(--brand)" }} />}
      {children}
    </button>
  );
}

/** Datei-Auswahl als Knopf (statt des nackten Browser-Feldes). */
export function FilePick({ label, accept, onFile, file, kind = "secondary" }: { label: string; accept: string; onFile: (f: File | null) => void; file?: File | null; kind?: "secondary" | "glass" }) {
  return (
    <label className={cx("press inline-flex items-center gap-2 h-8 px-3 rounded-[10px] text-[12.5px] font-medium cursor-pointer max-w-[240px]",
      kind === "secondary" ? "bg-bg-3 text-fg-strong hover:bg-bg-active border border-[var(--separator)]" : "glass-subtle text-fg-strong hover:bg-bg-hover")}>
      <span className="truncate">{file ? file.name : label}</span>
      <input type="file" accept={accept} hidden onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
    </label>
  );
}

/** Farbwähler als runder Knopf. */
export function ColorDot({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className="relative inline-flex w-8 h-8 rounded-full cursor-pointer press" title={label} style={{ background: value, boxShadow: "inset 0 0 0 1px rgb(0 0 0 / .15), 0 0 0 3px var(--bg-2), 0 0 0 4px var(--separator)" }}>
      <input type="color" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" />
    </label>
  );
}

/** Feld-Raster für Formulare in einer Gruppe (zwei Spalten, auf schmalen Seiten eine). */
export const FieldGrid = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={cx("grid grid-cols-1 @xl:grid-cols-2 gap-x-4 px-4 pt-4 pb-1", className)}>{children}</div>
);

/** Farbfelder (Palette) + eigene Farbe. `value` null = „keine“. */
export function Swatches({ value, onChange, colors, label, allowNone, noneLabel = "Keine" }: {
  value: string | null; onChange: (v: string | null) => void; colors: string[]; label: string; allowNone?: boolean; noneLabel?: string;
}) {
  const custom = value && !colors.some((c) => c.toLowerCase() === value.toLowerCase());
  return (
    <div className="flex items-center gap-2 flex-wrap" role="group" aria-label={label}>
      {allowNone && (
        <button type="button" onClick={() => onChange(null)} aria-pressed={!value} title={noneLabel}
          className="press h-7 px-2.5 rounded-full text-[12px] font-medium border border-[var(--separator)] bg-bg-3 text-fg-strong"
          style={!value ? { boxShadow: "0 0 0 2px var(--bg-2), 0 0 0 4px var(--brand)" } : undefined}>{noneLabel}</button>
      )}
      {colors.map((c) => {
        const sel = value?.toLowerCase() === c.toLowerCase();
        return (
          <button key={c} type="button" onClick={() => onChange(c)} aria-pressed={sel} aria-label={`${label}: ${c}`} title={c}
            className="press relative w-7 h-7 rounded-full flex items-center justify-center"
            style={{ background: `linear-gradient(180deg, color-mix(in oklab, ${c} 82%, white), ${c})`, boxShadow: sel ? `0 0 0 2px var(--bg-2), 0 0 0 4px ${c}` : "inset 0 0 0 .5px rgb(0 0 0 / .2)" }}>
            <AnimatePresence>{sel && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={springBouncy} className="text-white drop-shadow"><Check size={13} strokeWidth={3} /></motion.span>}</AnimatePresence>
          </button>
        );
      })}
      <span className="w-px h-5 bg-[var(--separator)] mx-0.5" />
      <label className="press relative w-7 h-7 rounded-full cursor-pointer" title={t("settingskit.eigene_farbe")}
        style={{ background: custom ? value! : "conic-gradient(#ff5f6d,#ffc371,#47e891,#2ec5ff,#8f6bff,#ff5f6d)", boxShadow: custom ? `0 0 0 2px var(--bg-2), 0 0 0 4px ${value}` : "inset 0 0 0 .5px rgb(0 0 0 / .2)" }}>
        <input type="color" aria-label={`${label}: eigene Farbe`} value={value ?? "#6865f5"} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" />
      </label>
    </div>
  );
}

/** Bildfläche mit Drag & Drop: zeigt das aktuelle Bild, Klick oder Ablegen wählt ein neues. */
export function DropZone({ label, hint, accept = "image/*", onFile, preview, shape = "rect", onRemove, className = "", style, children }: {
  label: string; hint?: ReactNode; accept?: string; onFile: (f: File) => void; preview?: string | null; shape?: "rect" | "circle";
  onRemove?: () => void; className?: string; style?: React.CSSProperties; /** Platzhalter-Inhalt ohne Bild (z. B. Standard-Avatar) */ children?: ReactNode;
}) {
  const filled = !!preview || !!children || !!style?.background;
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const take = (f?: File | null) => { if (f && f.type.startsWith(accept.replace("/*", "/")) ) onFile(f); };
  return (
    <div className={cx("relative group", className)}>
      <button type="button" aria-label={label} onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]); }}
        className={cx("press relative w-full h-full overflow-hidden flex flex-col items-center justify-center text-center transition-[box-shadow,background] duration-200",
          shape === "circle" ? "rounded-full" : "rounded-[14px]")}
        style={{
          background: preview ? `center/cover no-repeat url("${preview}")` : "color-mix(in oklab, var(--bg-3) 70%, transparent)",
          boxShadow: over ? "inset 0 0 0 2px var(--brand), 0 0 0 4px color-mix(in oklab, var(--brand) 25%, transparent)" : filled ? "inset 0 0 0 1px rgb(0 0 0 / .12)" : "inset 0 0 0 1.5px color-mix(in oklab, var(--fg-muted) 35%, transparent)",
          ...style,
        }}>
        {!preview && children && <span className="absolute inset-0 pointer-events-none">{children}</span>}
        <span className={cx("absolute inset-0 flex flex-col items-center justify-center gap-1 px-3 transition-opacity", filled ? "text-white" : "text-fg-muted",
          (preview || children) && "bg-black/45 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100", over && "!opacity-100")}
          style={filled && !preview && !children ? { textShadow: "0 1px 2px rgb(0 0 0 / .3)" } : undefined}>
          <ImagePlus size={shape === "circle" ? 18 : 20} />
          <span className="text-[12px] font-medium leading-tight">{over ? t("settingskit.loslassen_zum_hochladen") : preview ? t("userSettings.aendern_2") : label}</span>
          {!preview && hint && <span className="text-[11px] opacity-80 leading-tight">{hint}</span>}
        </span>
      </button>
      {preview && onRemove && (
        <IconButton label={`${label}: entfernen`} size="sm" onClick={onRemove}
          className={cx("!absolute glass-strong !rounded-full opacity-0 group-hover:opacity-100 focus-visible:opacity-100", shape === "circle" ? "-top-1 -right-1" : "top-2 right-2")}><X size={13} /></IconButton>
      )}
      <input ref={inputRef} type="file" accept={accept} hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}

/** Schwebende Leiste „Ungespeicherte Änderungen“ unten auf der Seite (Strg+S speichert). */
export function SaveBar({ dirty, busy, onSave, onReset, saveLabel = t("settingskit.aenderungen_speichern") }: { dirty: boolean; busy?: boolean; onSave: () => void; onReset: () => void; saveLabel?: string }) {
  const show = dirty || !!busy;
  const saveRef = useRef(onSave); saveRef.current = onSave;
  useEffect(() => {
    if (!dirty) return;
    const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); saveRef.current(); } };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [dirty]);
  return (
    <div className="sticky bottom-5 z-30 flex justify-center pointer-events-none mt-4">
      <AnimatePresence>
        {show && (
          <motion.div role="region" aria-label={t("settingskit.ungespeicherte_aenderungen")} className="pointer-events-auto glass-strong rounded-2xl pl-4 pr-1.5 py-1.5 flex items-center gap-3 w-full max-w-[640px]"
            initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.98, transition: tween(DUR.fast) }} transition={spring}>
            <span className="relative flex w-2 h-2 shrink-0">
              {!busy && <span className="absolute inset-0 rounded-full bg-warn animate-ping opacity-60" />}
              <span className={cx("relative w-2 h-2 rounded-full", busy ? "bg-brand" : "bg-warn")} />
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-[13.5px] font-medium text-fg-strong truncate">{busy ? t("settingsNotificationCenterPage.speichert") : dirty ? t("settingskit.ungespeicherte_aenderungen") : t("settingskit.alles_gesichert")}</div>
              <div className="text-[11.5px] text-fg-muted truncate hidden @lg:block">{t("settingskit.speichern_mit")} <Kbd>{t("settingskit.strg")}</Kbd> <Kbd>S</Kbd></div>
            </div>
            <Button kind="ghost" size="md" icon={<RotateCcw size={14} />} onClick={onReset} disabled={busy} aria-label={t("modals.zuruecksetzen")} title={t("modals.zuruecksetzen")}><span className="hidden @2xl:inline">{t("modals.zuruecksetzen")}</span></Button>
            <Button size="md" onClick={onSave} loading={busy}>{saveLabel}</Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
