// Nexus UI-Bausteine. Doku & Regeln: src/design/README.md
import { t as tr, getLocale } from "../i18n";
import { forwardRef, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { X, Check, AlertTriangle, Info, Loader2, ChevronRight, ArrowUpRight, ArrowDownRight, Minus, type LucideIcon } from "lucide-react";
import { STATUS_COLOR, useStore } from "../store";
import { decoProps } from "../premium";
import { motion, AnimatePresence, spring, springSnappy, DUR, tween } from "../design/motion";
import { playUi } from "../design/sounds";
import { useIsMobile } from "../design/mobile";
import { useFocusTrap } from "../a11y/focus";

export { useIsMobile };

const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");

// ------------------------------------------------------------------ Avatar
export function Avatar({ user, size = 40, status, onClick }: { user: any; size?: number; status?: string; onClick?: () => void }) {
  const name = user?.display_name ?? user?.name ?? "?";
  const d = decoProps(user?.avatar_decoration);
  const anim = d.className.startsWith("deco-anim");
  const inner = user?.avatar_url ? (
    <img src={user.avatar_url} alt="" draggable={false} className={`rounded-full object-cover w-full h-full ${anim ? "" : d.className}`} style={anim ? undefined : d.style} />
  ) : (
    <div className={`rounded-full w-full h-full flex items-center justify-center text-white font-semibold select-none ${anim ? "" : d.className}`}
      style={{ background: avatarGradient(user?.accent_color, name), fontSize: size * 0.4, letterSpacing: "-0.02em", ...(anim ? {} : d.style) }}>
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
  return (
    <div className={cx("relative shrink-0", onClick && "cursor-pointer")} style={{ width: size, height: size }} onClick={onClick}>
      {anim ? <div className={`w-full h-full rounded-full ${d.className}`}>{inner}</div> : inner}
      {status && (
        <span className="absolute rounded-full transition-colors" style={{ background: STATUS_COLOR[status] ?? STATUS_COLOR.offline, width: Math.max(10, size * 0.34), height: Math.max(10, size * 0.34), right: -1, bottom: -1, boxShadow: `0 0 0 ${size >= 48 ? 3 : 2.5}px var(--status-ring)` }} />
      )}
    </div>
  );
}
function avatarGradient(accent: string | undefined, name: string) {
  if (accent) return `linear-gradient(135deg, ${accent}, color-mix(in oklab, ${accent} 60%, #000))`;
  const palettes = [["#7c6cff", "#4f46e5"], ["#22c3ee", "#0e7490"], ["#f472b6", "#be185d"], ["#34d399", "#047857"], ["#fb923c", "#c2410c"], ["#a78bfa", "#6d28d9"], ["#60a5fa", "#1d4ed8"], ["#facc15", "#a16207"]];
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = palettes[h % palettes.length];
  return `linear-gradient(135deg, ${a}, ${b})`;
}

// ------------------------------------------------------------------ Overlay-Basis (Modal / Sheet)
function useEscape(fn: () => void) {
  const ref = useRef(fn); ref.current = fn;
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); ref.current(); } };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
}

/** Dialog mit Milchglas, Feder-Animation und Ton. Bestehende API bleibt (title, onClose, wide, footer). */
export function Modal({ title, subtitle, children, onClose, wide, size, footer, icon }: {
  title?: ReactNode; subtitle?: ReactNode; children: ReactNode; onClose?: () => void; wide?: boolean; size?: "sm" | "md" | "lg" | "xl"; footer?: ReactNode; icon?: ReactNode;
}) {
  const close = onClose ?? (() => useStore.getState().openModal(""));
  const doClose = () => { playUi("close"); close(); };
  useEscape(doClose);
  useEffect(() => { playUi("open"); }, []);
  const max = size === "sm" ? "max-w-sm" : size === "lg" || wide ? "max-w-3xl" : size === "xl" ? "max-w-5xl" : "max-w-md";
  const mobile = useIsMobile();
  const panel = useRef<HTMLDivElement>(null); const titleId = useId();
  useFocusTrap(panel);
  return createPortal(
    <motion.div className="sheet-backdrop fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "var(--overlay)", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={tween(DUR.fast)}
      onMouseDown={(e) => e.target === e.currentTarget && doClose()}>
      <motion.div ref={panel} data-focus-trap role="dialog" aria-modal="true" aria-labelledby={title ? titleId : undefined} className={cx("sheet-panel glass-strong rounded-2xl w-full max-h-[90vh] flex flex-col", max)}
        initial={mobile ? { y: "100%" } : { opacity: 0, scale: 0.94, y: 12 }} animate={mobile ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }} transition={spring}>
        {title && (
          <div className="flex items-start justify-between gap-3 px-6 max-md:px-5 pt-5 max-md:pt-6 pb-3">
            <div className="flex items-center gap-3 min-w-0">
              {icon && <div className="w-9 h-9 rounded-xl flex items-center justify-center text-brand shrink-0" style={{ background: "linear-gradient(145deg, color-mix(in oklab, var(--brand) 26%, transparent), color-mix(in oklab, var(--brand) 10%, transparent))", boxShadow: "inset 0 0 0 1px color-mix(in oklab, var(--brand) 28%, transparent), inset 0 1px 0 rgb(255 255 255 / .12)" }}>{icon}</div>}
              <div className="min-w-0">
                <h2 id={titleId} className="text-[17px] font-semibold text-fg-strong tracking-tight truncate" style={{ fontFamily: "var(--font-display)" }}>{title}</h2>
                {subtitle && <div className="text-[13px] text-fg-muted mt-0.5">{subtitle}</div>}
              </div>
            </div>
            <IconButton data-dialog-close label={tr("callRoster.schliessen")} onClick={doClose} size="sm"><X size={16} /></IconButton>
          </div>
        )}
        <div className={cx("px-6 max-md:px-5 pb-5 overflow-y-auto overflow-x-hidden", !title && "pt-5 max-md:pt-7")}>{children}</div>
        {footer && <div className="px-6 max-md:px-5 py-3.5 flex justify-end gap-2 divider-x max-md:[&>button]:flex-1 max-md:[&>button]:min-h-11">{footer}</div>}
      </motion.div>
    </motion.div>,
    document.body,
  );
}

/** Seitliche Schublade (z. B. Details zu einem Datensatz). */
export function Sheet({ title, children, onClose, width = 440, footer }: { title?: ReactNode; children: ReactNode; onClose: () => void; width?: number; footer?: ReactNode }) {
  useEscape(onClose);
  const mobile = useIsMobile();
  const panel = useRef<HTMLDivElement>(null); const titleId = useId();
  useFocusTrap(panel);
  return createPortal(
    <motion.div className={cx("fixed inset-0 z-50 flex justify-end", mobile && "sheet-backdrop")} style={{ background: "var(--overlay)", backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div ref={panel} data-focus-trap role="dialog" aria-modal="true" aria-labelledby={title ? titleId : undefined} className={cx("glass-strong flex flex-col", mobile ? "sheet-panel max-h-[88dvh] min-h-[40dvh]" : "h-full rounded-l-2xl")} style={mobile ? undefined : { width, maxWidth: "100vw" }}
        initial={mobile ? { y: "100%" } : { x: 40, opacity: 0 }} animate={mobile ? { y: 0 } : { x: 0, opacity: 1 }} transition={spring}>
        <div className="flex items-center justify-between px-5 h-14 divider-x" style={{ borderTop: 0, borderBottom: "1px solid var(--separator)" }}>
          <div id={titleId} className="font-semibold text-fg-strong truncate">{title}</div>
          <IconButton data-dialog-close label={tr("callRoster.schliessen")} onClick={onClose} size="sm"><X size={16} /></IconButton>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <div className="px-5 py-3 flex justify-end gap-2" style={{ borderTop: "1px solid var(--separator)" }}>{footer}</div>}
      </motion.div>
    </motion.div>,
    document.body,
  );
}

// ------------------------------------------------------------------ Buttons
type BtnKind = "primary" | "secondary" | "ghost" | "danger" | "glass" | "success";
type BtnSize = "sm" | "md" | "lg";
const BTN_KIND: Record<BtnKind, string> = {
  primary: "text-brand-fg hover:brightness-110 [background:linear-gradient(180deg,color-mix(in_oklab,var(--brand)_96%,white),var(--brand)_60%,color-mix(in_oklab,var(--brand)_92%,black))] [box-shadow:inset_0_1px_0_rgb(255_255_255/.3),inset_0_-1px_0_rgb(0_0_0/.12),0_1px_2px_rgb(0_0_0/.25),0_8px_20px_-8px_color-mix(in_oklab,var(--brand)_75%,transparent)] hover:[box-shadow:inset_0_1px_0_rgb(255_255_255/.34),inset_0_-1px_0_rgb(0_0_0/.12),0_1px_2px_rgb(0_0_0/.25),0_10px_26px_-6px_color-mix(in_oklab,var(--brand)_85%,transparent)]",
  secondary: "bg-bg-3 text-fg-strong hover:bg-bg-active border border-[var(--separator)] [box-shadow:inset_0_1px_0_var(--glass-highlight)]",
  glass: "glass-subtle text-fg-strong hover:bg-bg-hover",
  ghost: "text-fg hover:bg-bg-hover",
  danger: "bg-danger text-white hover:brightness-110 [box-shadow:inset_0_1px_0_rgb(255_255_255/.2),0_6px_16px_-6px_color-mix(in_oklab,var(--danger)_70%,transparent)]",
  success: "bg-ok text-white hover:brightness-110",
};
const BTN_SIZE: Record<BtnSize, string> = { sm: "h-7 px-2.5 text-[12.5px] rounded-lg gap-1.5", md: "h-9 px-3.5 text-[13.5px] rounded-[10px] gap-2", lg: "h-11 px-5 text-[15px] rounded-xl gap-2" };

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { kind?: BtnKind; size?: BtnSize; loading?: boolean; icon?: ReactNode; sound?: boolean };
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ children, kind = "primary", size = "md", loading, icon, className = "", disabled, onClick, sound = true, ...p }, ref) => (
  <button ref={ref} {...p} disabled={disabled || loading} data-size={size}
    onClick={(e) => { if (sound) playUi("tap"); onClick?.(e); }}
    className={cx("nx-btn press inline-flex items-center justify-center font-medium whitespace-nowrap select-none disabled:opacity-50 disabled:cursor-not-allowed", BTN_KIND[kind], BTN_SIZE[size], className)}>
    {loading ? <Loader2 size={size === "sm" ? 13 : 15} className="animate-spin" /> : icon}
    {children}
  </button>
));
/** Alte API (kind="primary|secondary|ghost|danger"). */
export const Btn = Button;

export const IconButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { label: string; size?: "sm" | "md" | "lg"; active?: boolean; tone?: "default" | "danger" }>(
  ({ label, size = "md", active, tone = "default", className = "", children, ...p }, ref) => {
    const dim = size === "sm" ? "w-7 h-7 rounded-lg" : size === "lg" ? "w-11 h-11 rounded-xl" : "w-9 h-9 rounded-[10px]";
    return (
      <button ref={ref} aria-label={label} title={label} {...p}
        className={cx("press touch-keep relative inline-flex items-center justify-center shrink-0 transition-colors disabled:opacity-40 [@media(pointer:coarse)]:before:content-[''] [@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:-inset-[7px]", dim,
          active ? "bg-bg-active text-fg-strong" : tone === "danger" ? "text-danger hover:bg-danger/12" : "text-fg-muted hover:text-fg-strong hover:bg-bg-hover", className)}>
        {children}
      </button>
    );
  });

// ------------------------------------------------------------------ Formular
function FieldLabel({ label, hint, htmlFor }: { label?: ReactNode; hint?: ReactNode; htmlFor?: string }) {
  if (!label) return null;
  return <label htmlFor={htmlFor} className="flex items-baseline justify-between mb-1.5 text-[12.5px] font-medium text-fg-muted">{label}{hint && <span className="text-fg-subtle font-normal">{hint}</span>}</label>;
}
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label?: ReactNode; hint?: ReactNode; error?: string; icon?: ReactNode; wrapClassName?: string }>(
  ({ label, hint, error, icon, className = "", wrapClassName = "", id, ...p }, ref) => {
    const auto = useId(); const fid = id ?? auto; const eid = fid + "-err";
    return (
      <div className={cx("block mb-3", wrapClassName)}>
        <FieldLabel label={label} hint={hint} htmlFor={fid} />
        <div className="relative">
          {icon && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" aria-hidden>{icon}</span>}
          <input ref={ref} id={fid} aria-invalid={!!error || undefined} aria-describedby={error ? eid : p["aria-describedby"]} {...p} className={cx("field", icon && "pl-9", className)} />
        </div>
        {error && <div id={eid} role="alert" className="text-[12px] text-danger mt-1">{error}</div>}
      </div>
    );
  });
export const Textarea = ({ label, hint, className = "", id, error, ...p }: any) => {
  const auto = useId(); const fid = id ?? auto; const eid = fid + "-err";
  return (
    <div className="block mb-3">
      <FieldLabel label={label} hint={hint} htmlFor={fid} />
      <textarea id={fid} aria-invalid={!!error || undefined} aria-describedby={error ? eid : undefined} {...p} className={cx("field resize-y min-h-[76px]", className)} />
      {error && <div id={eid} role="alert" className="text-[12px] text-danger mt-1">{error}</div>}
    </div>
  );
};
export const Select = ({ label, hint, children, className = "", id, error, ...p }: any) => {
  const auto = useId(); const fid = id ?? auto; const eid = fid + "-err";
  return (
    <div className="block mb-3">
      <FieldLabel label={label} hint={hint} htmlFor={fid} />
      <select id={fid} aria-invalid={!!error || undefined} aria-describedby={error ? eid : undefined} {...p} className={cx("field appearance-none pr-8 bg-no-repeat bg-[right_0.6rem_center] bg-[length:14px]", className)}
        style={{ backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2.4' stroke-linecap='round'><path d='m6 9 6 6 6-6'/></svg>\")" }}>{children}</select>
      {error && <div id={eid} role="alert" className="text-[12px] text-danger mt-1">{error}</div>}
    </div>
  );
};

/** iOS-artiger Schalter. */
export function Switch({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={() => { playUi(checked ? "toggleOff" : "toggleOn"); onChange(!checked); }}
      className="relative w-[42px] h-[25px] rounded-full shrink-0 transition-colors duration-200 disabled:opacity-50"
      style={{ background: checked ? "var(--ok)" : "color-mix(in oklab, var(--fg-muted) 38%, transparent)" }}>
      <motion.span className="absolute top-[2px] w-[21px] h-[21px] rounded-full bg-white" style={{ boxShadow: "0 2px 5px rgb(0 0 0 / .28), 0 0 0 .5px rgb(0 0 0 / .06)" }}
        animate={{ left: checked ? 19 : 2 }} transition={springSnappy} />
    </button>
  );
}
/** Zeile mit Beschriftung + Schalter (alte API). */
export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; description?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <div className="text-fg">{label}</div>
        {description && <div className="text-[12.5px] text-fg-muted mt-0.5">{description}</div>}
      </div>
      <Switch checked={checked} onChange={onChange} label={typeof label === "string" ? label : undefined} />
    </div>
  );
}

/** Segment-Umschalter mit gleitender Markierung. */
export function Segmented<T extends string>({ value, onChange, options, size = "md" }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; size?: "sm" | "md" }) {
  const id = useId();
  return (
    <div className="inline-flex p-0.5 rounded-[10px] bg-bg-3 border border-[var(--separator)]" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => { playUi("tap"); onChange(o.value); }}
          className={cx("relative px-3 font-medium whitespace-nowrap transition-colors max-md:min-h-11", size === "sm" ? "h-6 text-[12px]" : "h-7 text-[13px]", value === o.value ? "text-fg-strong" : "text-fg-muted hover:text-fg")}>
          {value === o.value && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-lg bg-bg-2 shadow-1" style={{ background: "var(--glass-strong)" }} transition={springSnappy} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Unterstrichene Tabs. */
export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: ReactNode; count?: number }[] }) {
  const id = useId();
  return (
    <div className="flex gap-1 border-b border-[var(--separator)]" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}
          className={cx("relative px-3 h-9 text-[13.5px] font-medium transition-colors", value === t.value ? "text-fg-strong" : "text-fg-muted hover:text-fg")}>
          {t.label}{t.count != null && <span className="ml-1.5 text-[11px] text-fg-subtle">{t.count}</span>}
          {value === t.value && <motion.span layoutId={`tab-${id}`} className="absolute left-2 right-2 -bottom-px h-[2px] rounded-full bg-brand" transition={springSnappy} />}
        </button>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ Anzeige
export function Badge({ children, tone = "neutral", className = "" }: { children: ReactNode; tone?: "neutral" | "brand" | "ok" | "warn" | "danger" | "info"; className?: string }) {
  const c = tone === "neutral" ? "var(--fg-muted)" : `var(--${tone})`;
  return <span className={cx("inline-flex items-center gap-1 h-5 px-1.5 rounded-md text-[11.5px] font-semibold whitespace-nowrap", className)}
    style={{ color: tone === "neutral" ? "var(--fg)" : `color-mix(in oklab, ${c} 85%, var(--fg-strong))`, background: `color-mix(in oklab, ${c} 16%, transparent)` }}>{children}</span>;
}
export const Kbd = ({ children }: { children: ReactNode }) => <kbd className="kbd">{children}</kbd>;
export const Skeleton = ({ className = "", style }: { className?: string; style?: React.CSSProperties }) => <div className={cx("skeleton", className)} style={style} />;
export const Spinner = ({ size = 16 }: { size?: number }) => <Loader2 size={size} className="animate-spin text-fg-muted" />;

export type CardVariant = "surface" | "glass" | "outline" | "brand";
const CARD_CLS: Record<CardVariant, string> = { surface: "surface", glass: "surface-glass", outline: "surface-outline", brand: "surface-brand" };
/** Karte. `variant`: surface (Standard) | glass (Milchglas, für Flächen direkt auf dem Mesh) | outline | brand (Akzent-Tönung).
 *  `interactive` (oder `onClick`): hebt sich beim Hover, Lichtfleck folgt der Maus, Tastatur-fokussierbar. */
export function Card({ children, className = "", title, action, padded = true, variant = "surface", interactive, onClick }: {
  children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode; padded?: boolean; variant?: CardVariant; interactive?: boolean; onClick?: () => void;
}) {
  const act = interactive ?? !!onClick;
  return (
    <div className={cx(CARD_CLS[variant], padded && "p-4", act && "card-interactive spotlight", className)} onClick={onClick}
      {...(act && onClick ? { role: "button", tabIndex: 0, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } } } : {})}>
      {(title || action) && <div className={cx("flex items-center justify-between gap-3 mb-3", !padded && "px-4 pt-4")}><div className="font-semibold text-fg-strong text-[14px] tracking-tight min-w-0 truncate">{title}</div>{action}</div>}
      {children}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: ReactNode; text?: ReactNode; action?: ReactNode }) {
  return (
    <motion.div className="flex flex-col items-center justify-center text-center py-14 px-6" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
      {icon && <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4 text-brand glass-subtle" style={{ background: "color-mix(in oklab, var(--brand) 12%, transparent)" }}>{icon}</div>}
      <div className="text-[16px] font-semibold text-fg-strong">{title}</div>
      {text && <div className="text-[13.5px] text-fg-muted mt-1.5 max-w-sm">{text}</div>}
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  );
}

/** Kleiner Hover-Tooltip. */
export function Tooltip({ label, children, side = "top" }: { label: ReactNode; children: ReactNode; side?: "top" | "bottom" | "right" | "left" }) {
  const [open, setOpen] = useState(false);
  const pos = side === "top" ? "bottom-full mb-2 left-1/2 -translate-x-1/2" : side === "bottom" ? "top-full mt-2 left-1/2 -translate-x-1/2" : side === "right" ? "left-full ml-2 top-1/2 -translate-y-1/2" : "right-full mr-2 top-1/2 -translate-y-1/2";
  return (
    <span className="relative inline-flex" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}>
      {children}
      <AnimatePresence>
        {open && <motion.span role="tooltip" className={cx("absolute z-[60] pointer-events-none whitespace-nowrap px-2 py-1 rounded-lg text-[12px] font-medium text-fg-strong glass-strong", pos)}
          initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={tween(DUR.instant)}>{label}</motion.span>}
      </AnimatePresence>
    </span>
  );
}

// ------------------------------------------------------------------ Toasts
type ToastKind = "info" | "success" | "error" | "warn";
type ToastItem = { id: number; msg: ReactNode; kind: ToastKind; action?: { label: string; onClick: () => void } };
let toasts: ToastItem[] = [];
const toastListeners = new Set<() => void>();
const emit = () => toastListeners.forEach((l) => l());
let tid = 0;
function guessKind(msg: unknown): ToastKind {
  const s = String(msg).toLowerCase();
  if (/fehler|error|nicht möglich|fehlgeschlagen|ungültig|verweigert/.test(s)) return "error";
  if (/gespeichert|kopiert|erstellt|gesendet|fertig|erfolgreich|aktualisiert|hinzugefügt|✓/.test(s)) return "success";
  return "info";
}
/** toast("Text") – Art wird aus dem Text erraten; oder toast("…", { kind: "success" }). */
export function toast(msg: ReactNode, opts: { kind?: ToastKind; duration?: number; action?: ToastItem["action"] } = {}) {
  const id = ++tid;
  const kind = opts.kind ?? guessKind(msg);
  toasts = [...toasts.slice(-3), { id, msg, kind, action: opts.action }];
  emit();
  if (kind === "error") playUi("error"); else if (kind === "success") playUi("success");
  setTimeout(() => { toasts = toasts.filter((t) => t.id !== id); emit(); }, opts.duration ?? (kind === "error" ? 5000 : 3200));
}
export function useToast() { return (msg: string) => toast(msg); }

export function Toaster() {
  const list = useSyncExternalStore((cb) => { toastListeners.add(cb); return () => toastListeners.delete(cb); }, () => toasts, () => toasts);
  const icon = (k: ToastKind) => k === "success" ? <Check size={15} className="text-ok" /> : k === "error" ? <AlertTriangle size={15} className="text-danger" /> : k === "warn" ? <AlertTriangle size={15} className="text-warn" /> : <Info size={15} className="text-info" />;
  return createPortal(
    <div className="toast-host fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] flex flex-col items-center gap-2 pointer-events-none" role="status" aria-live="polite" aria-relevant="additions">
      <AnimatePresence initial={false}>
        {list.map((t) => (
          <motion.div key={t.id} layout role={t.kind === "error" ? "alert" : undefined} className="glass-strong pointer-events-auto rounded-2xl pl-3 pr-4 py-2.5 flex items-center gap-2.5 text-[13.5px] text-fg-strong max-w-[min(92vw,480px)]"
            initial={{ opacity: 0, y: 18, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.96, transition: tween(DUR.fast) }} transition={spring}>
            <span className="w-6 h-6 rounded-full flex items-center justify-center bg-bg-3 shrink-0">{icon(t.kind)}</span>
            <span className="min-w-0">{t.msg}</span>
            {t.action && <button className="ml-2 text-brand font-semibold hover:underline" onClick={t.action.onClick}>{t.action.label}</button>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body,
  );
}

// ------------------------------------------------------------------ Bestätigen
/** await confirmDialog({ title, text, danger }) → true/false */
let confirmState: null | { title: string; text?: string; confirm?: string; danger?: boolean; resolve: (v: boolean) => void } = null;
const confirmListeners = new Set<() => void>();
export function confirmDialog(o: { title: string; text?: string; confirm?: string; danger?: boolean }): Promise<boolean> {
  return new Promise((resolve) => { confirmState = { ...o, resolve }; confirmListeners.forEach((l) => l()); });
}
export function ConfirmHost() {
  const st = useSyncExternalStore((cb) => { confirmListeners.add(cb); return () => confirmListeners.delete(cb); }, () => confirmState, () => confirmState);
  if (!st) return null;
  const done = (v: boolean) => { st.resolve(v); confirmState = null; confirmListeners.forEach((l) => l()); };
  return (
    <Modal title={st.title} size="sm" onClose={() => done(false)}
      footer={<><Button kind="secondary" onClick={() => done(false)}>{tr("chatChatDialogs.abbrechen")}</Button><Button kind={st.danger ? "danger" : "primary"} autoFocus onClick={() => done(true)}>{st.confirm ?? tr("ui.bestaetigen")}</Button></>}>
      {st.text && <p className="text-fg-muted text-[14px]">{st.text}</p>}
    </Modal>
  );
}

// ------------------------------------------------------------------ Seitenbausteine (Module, Dashboards, Einstellungen)
type IconLike = ReactNode | LucideIcon;
const isComp = (i: unknown): i is LucideIcon => typeof i === "function" || (typeof i === "object" && i !== null && "render" in (i as object));
const renderIcon = (i: IconLike, size: number) => { if (isComp(i)) { const I = i; return <I size={size} strokeWidth={2.1} />; } return i as ReactNode; };

/** Farbige Symbol-Kachel (wie in den Einstellungen). `icon` darf ein Lucide-Icon (Komponente) oder ein Element sein. */
export function IconTile({ icon, color = "var(--brand)", size = 32, className = "" }: { icon: IconLike; color?: string; size?: number; className?: string }) {
  return (
    <span className={cx("icon-tile", className)} aria-hidden
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.3), ["--tile" as any]: color, background: `linear-gradient(160deg, color-mix(in oklab, ${color} 78%, white), ${color} 55%, color-mix(in oklab, ${color} 82%, black))` }}>
      {renderIcon(icon, Math.round(size * 0.55))}
    </span>
  );
}

/** Kopfzeile einer Seite/eines Moduls: Symbol-Kachel + Titel (+ Untertitel) links, Aktionen rechts, optional Tabs darunter.
 *  Sticky mit Milchglas; auf dem Handy rückt sie links für den Burger-Button ein. Ersetzt das handgebaute `h-14 px-5 flex …`. */
export function PageHeader({ title, subtitle, icon, color, actions, tabs, className = "" }: { title: ReactNode; subtitle?: ReactNode; icon?: IconLike; color?: string; actions?: ReactNode; tabs?: ReactNode; className?: string }) {
  return (
    <header className={cx("page-header", className)}>
      <div className="page-header-row max-md:flex-wrap max-md:gap-y-0">
        {icon && <IconTile icon={icon} color={color} size={30} />}
        <div className="min-w-0 flex-1 max-md:min-w-[96px]">
          <h1 className="text-[16px] leading-tight font-semibold text-fg-strong tracking-tight truncate" style={{ fontFamily: "var(--font-display)" }}>{title}</h1>
          {subtitle && <div className="text-[12.5px] text-fg-muted truncate leading-tight mt-0.5 max-md:hidden">{subtitle}</div>}
        </div>
        {actions && <div className="flex items-center gap-2 shrink min-w-0 max-md:order-last max-md:basis-[calc(100%+2.5rem)] max-md:-ml-10 max-md:pb-2.5 max-md:overflow-x-auto max-md:[scrollbar-width:none] max-md:[&>*]:shrink-0">{actions}</div>}
      </div>
      {tabs && <div className="page-header-tabs">{tabs}</div>}
    </header>
  );
}

/** Scrollbarer Seiteninhalt unter dem PageHeader: responsives Padding, optionale Maximalbreite, nie horizontal scrollend. */
export function PageBody({ children, max = 1180, className = "" }: { children: ReactNode; max?: number | false; className?: string }) {
  return (
    <div className="page-body">
      <div className={cx("mx-auto w-full min-w-0 flex flex-col gap-6", className)} style={max ? { maxWidth: max } : undefined}>{children}</div>
    </div>
  );
}

/** Abschnitt mit Titel (Sentence case), optionaler Beschreibung/Aktion. `card` (Standard) setzt den Inhalt auf eine Karte,
 *  Kinder werden dann durch feine Linien getrennt; `plain` lässt den Inhalt frei. */
export function Section({ title, description, action, children, variant = "card", className = "" }: { title?: ReactNode; description?: ReactNode; action?: ReactNode; children: ReactNode; variant?: "card" | "plain" | "glass"; className?: string }) {
  return (
    <section className={cx("min-w-0", className)}>
      {(title || action) && (
        <div className="flex items-end justify-between gap-3 px-1 mb-2.5">
          <div className="min-w-0">
            {title && <h2 className="section-label text-[12.5px] truncate">{title}</h2>}
            {description && <p className="text-[12px] text-fg-subtle mt-0.5 leading-snug">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {variant === "plain" ? children : <div className={cx(variant === "glass" ? "surface-glass" : "surface", "overflow-hidden [&>*+*]:border-t [&>*+*]:border-[var(--separator)]")}>{children}</div>}
    </section>
  );
}

/** Kennzahl-Kachel: Beschriftung, große Zahl (tabular-nums), optional Veränderung in %, Hinweis, Mini-Verlauf. Mit `onClick` anklickbar. */
export function Stat({ label, value, hint, delta, deltaGoodWhen = "up", icon, color, spark, onClick, loading, className = "" }: {
  label: ReactNode; value: ReactNode; hint?: ReactNode; /** Veränderung in Prozent (z. B. 12.5 oder -4) */ delta?: number | null; deltaGoodWhen?: "up" | "down";
  icon?: IconLike; color?: string; /** Werte für einen kleinen Verlauf */ spark?: number[]; onClick?: () => void; loading?: boolean; className?: string;
}) {
  const good = delta == null || delta === 0 ? null : (delta > 0) === (deltaGoodWhen === "up");
  const tone = good == null ? "var(--fg-muted)" : good ? "var(--ok)" : "var(--danger)";
  const D = delta == null ? null : delta === 0 ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight;
  const pts = spark && spark.length > 1 ? (() => {
    const mx = Math.max(...spark), mn = Math.min(...spark), rg = mx - mn || 1;
    return spark.map((v, i) => `${(i / (spark.length - 1)) * 100},${28 - ((v - mn) / rg) * 24 - 2}`).join(" ");
  })() : null;
  return (
    <div className={cx("surface spotlight relative p-4 min-w-0 overflow-hidden", onClick && "card-interactive", className)} onClick={onClick}
      {...(onClick ? { role: "button", tabIndex: 0, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } } } : {})}>
      <div className="flex items-center gap-2 text-[12.5px] font-medium text-fg-muted min-w-0">
        {icon && <IconTile icon={icon} color={color ?? "var(--brand)"} size={22} />}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-2.5 flex items-end justify-between gap-2">
        {loading ? <Skeleton className="h-8 w-24" /> : (
          <div className="text-[26px] max-md:text-[23px] leading-none font-semibold text-fg-strong tabular-nums tracking-tight truncate" style={{ fontFamily: "var(--font-display)" }}>{value}</div>
        )}
        {pts && !loading && (
          <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="w-16 h-7 shrink-0 overflow-visible max-[520px]:hidden" aria-hidden>
            <polyline points={pts} fill="none" stroke={color ?? "var(--brand)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
        )}
      </div>
      {(D || hint) && (
        <div className="mt-2 flex items-center gap-1.5 text-[12px] text-fg-subtle min-w-0">
          {D && delta != null && <span className="inline-flex items-center gap-0.5 font-semibold tabular-nums shrink-0" style={{ color: tone }}><D size={13} strokeWidth={2.4} />{Math.abs(delta).toLocaleString(getLocale(), { maximumFractionDigits: 1 })} %</span>}
          {hint && <span className="truncate">{hint}</span>}
        </div>
      )}
    </div>
  );
}

/** Responsives Raster für Stat-Kacheln (auf dem Handy 2 Spalten, nie abgeschnitten). */
export function StatGrid({ children, min = 160, className = "" }: { children: ReactNode; min?: number; className?: string }) {
  return <div className={cx("grid gap-3 md:gap-4", className)} style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${min}px), 1fr))` }}>{children}</div>;
}

/** Horizontale Reihe (Schnellzugriff, Chips, Kacheln): scrollt auf schmalen Bildschirmen mit weichen Rändern, statt abgeschnitten zu werden.
 *  `wrap` bricht stattdessen um. */
export function ScrollRow({ children, wrap, className = "" }: { children: ReactNode; wrap?: boolean; className?: string }) {
  return <div className={cx(wrap ? "wrap-row" : "scroll-row", className)}>{children}</div>;
}

/** Chip/Filter-Pille. */
export function Chip({ children, active, onClick, icon, count, className = "" }: { children: ReactNode; active?: boolean; onClick?: () => void; icon?: ReactNode; count?: number; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cx("press touch-keep inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[13px] font-medium whitespace-nowrap border transition-colors max-md:h-9",
        active ? "text-fg-strong border-[color-mix(in_oklab,var(--brand)_45%,transparent)] bg-[color-mix(in_oklab,var(--brand)_16%,transparent)] [box-shadow:0_0_0_3px_color-mix(in_oklab,var(--brand)_10%,transparent)]" : "text-fg-muted border-[var(--separator)] bg-bg-2 hover:text-fg hover:bg-bg-3", className)}>
      {icon}{children}{count != null && <span className="text-[11px] tabular-nums text-fg-subtle">{count}</span>}
    </button>
  );
}

/** Listenzeile (min. 52 px): Symbol, Titel, Untertitel, rechts frei; mit `onClick` ein Button mit Hover-Licht und Chevron. */
export function ListRow({ icon, color, title, subtitle, right, onClick, active, chevron, className = "" }: {
  icon?: IconLike; color?: string; title: ReactNode; subtitle?: ReactNode; right?: ReactNode; onClick?: () => void; active?: boolean; chevron?: boolean; className?: string;
}) {
  const body = (
    <>
      {icon && (isComp(icon) ? <IconTile icon={icon} color={color} size={32} /> : <span className="shrink-0">{icon as ReactNode}</span>)}
      <div className="min-w-0 flex-1 text-left">
        <div className="text-[14px] font-medium text-fg-strong truncate">{title}</div>
        {subtitle && <div className="text-[12.5px] text-fg-muted truncate mt-px">{subtitle}</div>}
      </div>
      {right && <div className="shrink-0 flex items-center gap-2 text-[13px] text-fg-muted">{right}</div>}
      {(chevron ?? !!onClick) && <ChevronRight size={16} className="shrink-0 text-fg-subtle" />}
    </>
  );
  const cls = cx("row-interactive w-full min-h-[52px] px-3.5 py-2 flex items-center gap-3 min-w-0", className);
  return onClick
    ? <button type="button" onClick={onClick} data-active={active || undefined} className={cls}>{body}</button>
    : <div data-active={active || undefined} className={cls}>{body}</div>;
}

export const EMOJI_QUICK = ["👍", "❤️", "😂", "😮", "😢", "🔥", "🎉", "✅", "👀", "🙏", "💯", "🚀", "😎", "🤔", "👏", "😍", "🥳", "💀", "⭐", "❌"];
