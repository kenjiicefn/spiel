// Gemeinsame Optik-Bausteine der Business-Module (nur Darstellung, keine Logik):
// schöner leerer Zustand mit Illustration, Skeleton-Gruppen, gestaffeltes Einblenden, Zähl-Animation.
import { t } from "../../i18n";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { motion } from "../../design/motion";
import { Skeleton } from "../../components/ui";

const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");

/** Gestaffeltes Einblenden: `<div {...rise(i)}>`. Respektiert prefers-reduced-motion (global). */
export const rise = (i: number): { className: string; style: CSSProperties } => ({ className: "animate-slide-up", style: { animationDelay: `${Math.min(i, 14) * 36}ms` } });

/** Leerer Zustand mit kleiner Illustration (gestapelte Glaskarten hinter einer farbigen Symbol-Kachel), Titel, Text und Aktionen. */
export function HubEmpty({ icon, color = "var(--brand)", title, text, actions, compact, className = "" }: {
  icon: ReactNode; color?: string; title: ReactNode; text?: ReactNode; actions?: ReactNode; compact?: boolean; className?: string;
}) {
  const s = compact ? 0.78 : 1;
  return (
    <div className={cx("flex flex-col items-center justify-center text-center px-6 min-w-0", compact ? "py-8" : "py-14 md:py-20", className)}>
      <div className="relative mb-5" style={{ width: 132 * s, height: 104 * s }} aria-hidden>
        <div className="absolute inset-0 -z-0 rounded-full blur-2xl opacity-60" style={{ background: `radial-gradient(closest-side, color-mix(in oklab, ${color} 38%, transparent), transparent)` }} />
        <motion.div className="absolute rounded-2xl surface-glass" style={{ width: 84 * s, height: 62 * s, left: `calc(50% - ${42 * s + 30 * s}px)`, top: `calc(50% - ${31 * s - 6 * s}px)`, rotate: -11 }}
          initial={{ opacity: 0, y: 14 }} animate={{ opacity: 0.55, y: 0 }} transition={{ delay: 0.05, type: "spring", stiffness: 220, damping: 22 }} />
        <motion.div className="absolute rounded-2xl surface-glass" style={{ width: 84 * s, height: 62 * s, left: `calc(50% - ${42 * s - 30 * s}px)`, top: `calc(50% - ${31 * s - 2 * s}px)`, rotate: 9 }}
          initial={{ opacity: 0, y: 14 }} animate={{ opacity: 0.75, y: 0 }} transition={{ delay: 0.1, type: "spring", stiffness: 220, damping: 22 }} />
        <motion.div className="absolute left-1/2 top-1/2 flex items-center justify-center text-white"
          style={{
            width: 64 * s, height: 64 * s, marginLeft: -32 * s, marginTop: -32 * s, borderRadius: 20 * s,
            background: `linear-gradient(160deg, color-mix(in oklab, ${color} 78%, white), ${color} 55%, color-mix(in oklab, ${color} 80%, black))`,
            boxShadow: `inset 0 1px 0 rgb(255 255 255 / .4), 0 14px 30px -10px color-mix(in oklab, ${color} 70%, transparent)`,
          }}
          initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1, y: [0, -4, 0] }}
          transition={{ opacity: { duration: 0.25 }, scale: { type: "spring", stiffness: 300, damping: 18, delay: 0.12 }, y: { duration: 4.2, repeat: Infinity, ease: "easeInOut", delay: 0.6 } }}>
          {icon}
        </motion.div>
      </div>
      <div className={cx("font-semibold text-fg-strong tracking-tight", compact ? "text-[14.5px]" : "text-[17px]")} style={{ fontFamily: "var(--font-display)" }}>{title}</div>
      {text && <div className={cx("text-fg-muted mt-1.5 max-w-[360px] leading-relaxed", compact ? "text-[12.5px]" : "text-[13.5px]")}>{text}</div>}
      {actions && <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{actions}</div>}
    </div>
  );
}

/** Platzhalter-Zeilen (Listen/Tabellen) mit gestaffeltem Aufbau. */
export function SkelRows({ n = 6, h = "h-11", className = "" }: { n?: number; h?: string; className?: string }) {
  return (
    <div className={cx("space-y-2", className)} aria-busy="true" aria-label={t("app.laedt")}>
      {Array.from({ length: n }, (_, i) => <Skeleton key={i} className={cx(h, "w-full !rounded-xl")} style={{ opacity: 1 - i * 0.09, animationDelay: `${i * 80}ms` }} />)}
    </div>
  );
}

/** Platzhalter-Kacheln (Raster). */
export function SkelCards({ n = 6, h = "h-[120px]", min = 260, className = "" }: { n?: number; h?: string; min?: number; className?: string }) {
  return (
    <div className={cx("grid gap-3", className)} style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${min}px), 1fr))` }} aria-busy="true" aria-label={t("app.laedt")}>
      {Array.from({ length: n }, (_, i) => <Skeleton key={i} className={cx(h, "!rounded-2xl")} style={{ animationDelay: `${i * 70}ms` }} />)}
    </div>
  );
}

/** Zahl, die beim ersten Erscheinen und bei Änderungen sanft hochzählt. */
export function CountUp({ value, format = (n: number) => String(Math.round(n)), ms = 650 }: { value: number; format?: (n: number) => string; ms?: number }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setShown(value); from.current = value; return; }
    const start = performance.now(), a = from.current, b = value;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms), e = 1 - Math.pow(1 - k, 3);
      setShown(a + (b - a) * e);
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = b;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); from.current = value; };
  }, [value, ms]);
  return <>{format(shown)}</>;
}
