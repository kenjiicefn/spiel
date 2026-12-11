// Nexus UI-Bausteine. Doku & Regeln: src/design/README.md
import { forwardRef, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { X, Check, AlertTriangle, Info, Loader2 } from "lucide-react";
import { STATUS_COLOR, useStore } from "../store";
import { decoProps } from "../premium";
import { motion, AnimatePresence, spring, springSnappy, DUR, tween } from "../design/motion";
import { playUi } from "../design/sounds";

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
  return createPortal(
    <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "var(--overlay)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={tween(DUR.fast)}
      onMouseDown={(e) => e.target === e.currentTarget && doClose()}>
      <motion.div role="dialog" aria-modal="true" className={cx("glass-strong rounded-2xl w-full max-h-[90vh] flex flex-col", max)}
        initial={{ opacity: 0, scale: 0.94, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={spring}>
        {title && (
          <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
            <div className="flex items-center gap-3 min-w-0">
              {icon && <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-brand/15 text-brand shrink-0">{icon}</div>}
              <div className="min-w-0">
                <h2 className="text-[17px] font-semibold text-fg-strong tracking-tight truncate" style={{ fontFamily: "var(--font-display)" }}>{title}</h2>
                {subtitle && <div className="text-[13px] text-fg-muted mt-0.5">{subtitle}</div>}
              </div>
            </div>
            <IconButton label="Schließen" onClick={doClose} size="sm"><X size={16} /></IconButton>
          </div>
        )}
        <div className={cx("px-6 pb-5 overflow-y-auto", !title && "pt-5")}>{children}</div>
        {footer && <div className="px-6 py-3.5 flex justify-end gap-2 divider-x">{footer}</div>}
      </motion.div>
    </motion.div>,
    document.body,
  );
}

/** Seitliche Schublade (z. B. Details zu einem Datensatz). */
export function Sheet({ title, children, onClose, width = 440, footer }: { title?: ReactNode; children: ReactNode; onClose: () => void; width?: number; footer?: ReactNode }) {
  useEscape(onClose);
  return createPortal(
    <motion.div className="fixed inset-0 z-50 flex justify-end" style={{ background: "var(--overlay)" }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div className="glass-strong h-full flex flex-col rounded-l-2xl" style={{ width, maxWidth: "100vw" }} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={spring}>
        <div className="flex items-center justify-between px-5 h-14 divider-x" style={{ borderTop: 0, borderBottom: "1px solid var(--separator)" }}>
          <div className="font-semibold text-fg-strong truncate">{title}</div>
          <IconButton label="Schließen" onClick={onClose} size="sm"><X size={16} /></IconButton>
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
  primary: "text-brand-fg shadow-1 hover:brightness-110 [background:linear-gradient(180deg,color-mix(in_oklab,var(--brand)_88%,white),var(--brand))] [box-shadow:inset_0_1px_0_rgb(255_255_255/.25),0_6px_16px_-6px_color-mix(in_oklab,var(--brand)_70%,transparent)]",
  secondary: "bg-bg-3 text-fg-strong hover:bg-bg-active border border-[var(--separator)]",
  glass: "glass-subtle text-fg-strong hover:bg-bg-hover",
  ghost: "text-fg hover:bg-bg-hover",
  danger: "bg-danger text-white hover:brightness-110 [box-shadow:inset_0_1px_0_rgb(255_255_255/.2),0_6px_16px_-6px_color-mix(in_oklab,var(--danger)_70%,transparent)]",
  success: "bg-ok text-white hover:brightness-110",
};
const BTN_SIZE: Record<BtnSize, string> = { sm: "h-7 px-2.5 text-[12.5px] rounded-lg gap-1.5", md: "h-9 px-3.5 text-[13.5px] rounded-[10px] gap-2", lg: "h-11 px-5 text-[15px] rounded-xl gap-2" };

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { kind?: BtnKind; size?: BtnSize; loading?: boolean; icon?: ReactNode; sound?: boolean };
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ children, kind = "primary", size = "md", loading, icon, className = "", disabled, onClick, sound = true, ...p }, ref) => (
  <button ref={ref} {...p} disabled={disabled || loading}
    onClick={(e) => { if (sound) playUi("tap"); onClick?.(e); }}
    className={cx("press inline-flex items-center justify-center font-medium whitespace-nowrap select-none disabled:opacity-50 disabled:cursor-not-allowed", BTN_KIND[kind], BTN_SIZE[size], className)}>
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
        className={cx("press inline-flex items-center justify-center shrink-0 transition-colors disabled:opacity-40", dim,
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
    const auto = useId(); const fid = id ?? auto;
    return (
      <div className={cx("block mb-3", wrapClassName)}>
        <FieldLabel label={label} hint={hint} htmlFor={fid} />
        <div className="relative">
          {icon && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none">{icon}</span>}
          <input ref={ref} id={fid} aria-invalid={!!error || undefined} {...p} className={cx("field", icon && "pl-9", className)} />
        </div>
        {error && <div className="text-[12px] text-danger mt-1">{error}</div>}
      </div>
    );
  });
export const Textarea = ({ label, hint, className = "", id, ...p }: any) => {
  const auto = useId(); const fid = id ?? auto;
  return (
    <div className="block mb-3">
      <FieldLabel label={label} hint={hint} htmlFor={fid} />
      <textarea id={fid} {...p} className={cx("field resize-y min-h-[76px]", className)} />
    </div>
  );
};
export const Select = ({ label, hint, children, className = "", id, ...p }: any) => {
  const auto = useId(); const fid = id ?? auto;
  return (
    <div className="block mb-3">
      <FieldLabel label={label} hint={hint} htmlFor={fid} />
      <select id={fid} {...p} className={cx("field appearance-none pr-8 bg-no-repeat bg-[right_0.6rem_center] bg-[length:14px]", className)}
        style={{ backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2.4' stroke-linecap='round'><path d='m6 9 6 6 6-6'/></svg>\")" }}>{children}</select>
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
          className={cx("relative px-3 font-medium transition-colors", size === "sm" ? "h-6 text-[12px]" : "h-7 text-[13px]", value === o.value ? "text-fg-strong" : "text-fg-muted hover:text-fg")}>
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

export function Card({ children, className = "", title, action, padded = true }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode; padded?: boolean }) {
  return (
    <div className={cx("surface", padded && "p-4", className)}>
      {(title || action) && <div className={cx("flex items-center justify-between mb-3", !padded && "px-4 pt-4")}><div className="font-semibold text-fg-strong text-[14px]">{title}</div>{action}</div>}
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
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] flex flex-col items-center gap-2 pointer-events-none" aria-live="polite">
      <AnimatePresence initial={false}>
        {list.map((t) => (
          <motion.div key={t.id} layout className="glass-strong pointer-events-auto rounded-2xl pl-3 pr-4 py-2.5 flex items-center gap-2.5 text-[13.5px] text-fg-strong max-w-[min(92vw,480px)]"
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
      footer={<><Button kind="secondary" onClick={() => done(false)}>Abbrechen</Button><Button kind={st.danger ? "danger" : "primary"} autoFocus onClick={() => done(true)}>{st.confirm ?? "Bestätigen"}</Button></>}>
      {st.text && <p className="text-fg-muted text-[14px]">{st.text}</p>}
    </Modal>
  );
}

export const EMOJI_QUICK = ["👍", "❤️", "😂", "😮", "😢", "🔥", "🎉", "✅", "👀", "🙏", "💯", "🚀", "😎", "🤔", "👏", "😍", "🥳", "💀", "⭐", "❌"];
