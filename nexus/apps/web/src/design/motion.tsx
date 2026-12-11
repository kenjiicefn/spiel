// Nexus Bewegung: Federkurven, Varianten und kleine Wrapper um „motion“ (motion.dev).
// Alles respektiert „Bewegung reduzieren“ über <MotionProvider> (in App.tsx gesetzt).
import { forwardRef, type ComponentProps, type ReactNode } from "react";
import { AnimatePresence, LayoutGroup, MotionConfig, motion, useReducedMotion, type Transition, type Variants } from "motion/react";

export { motion, AnimatePresence, LayoutGroup, useReducedMotion };

// ---------------------------------------------------------------- Kurven
/** Standard-Feder für UI (Dialoge, Panels): schnell, kaum Überschwingen */
export const spring: Transition = { type: "spring", stiffness: 420, damping: 36, mass: 0.9 };
/** Weich und ruhig: Seitenwechsel, große Flächen */
export const springSoft: Transition = { type: "spring", stiffness: 240, damping: 30, mass: 1 };
/** Verspielt: Badges, Reaktionen, „Pop“ */
export const springBouncy: Transition = { type: "spring", stiffness: 560, damping: 22, mass: 0.7 };
/** Knackig: Schalter, Segment-Pille, Hover-Pillen */
export const springSnappy: Transition = { type: "spring", stiffness: 700, damping: 42, mass: 0.6 };

export const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const; // = var(--ease-smooth)
export const EASE_IN_SOFT = [0.4, 0, 1, 1] as const;
export const DUR = { instant: 0.09, fast: 0.15, base: 0.22, slow: 0.34, slower: 0.52 } as const;

export const tween = (duration: number = DUR.base): Transition => ({ type: "tween", ease: EASE_SMOOTH as any, duration });

// ---------------------------------------------------------------- Varianten
export const fade: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: tween(DUR.base) },
  exit: { opacity: 0, transition: tween(DUR.fast) },
};
/** Dialoge, Popover: aus leichtem Zoom einblenden */
export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 6 },
  show: { opacity: 1, scale: 1, y: 0, transition: spring },
  exit: { opacity: 0, scale: 0.97, y: 4, transition: tween(DUR.fast) },
};
export const slideUp: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: spring },
  exit: { opacity: 0, y: 6, transition: tween(DUR.fast) },
};
export const slideDown: Variants = {
  hidden: { opacity: 0, y: -10 },
  show: { opacity: 1, y: 0, transition: spring },
  exit: { opacity: 0, y: -6, transition: tween(DUR.fast) },
};
export const slideFrom = (side: "left" | "right" | "top" | "bottom", distance = 24): Variants => {
  const axis = side === "left" || side === "right" ? "x" : "y";
  const sign = side === "left" || side === "top" ? -1 : 1;
  return {
    hidden: { opacity: 0, [axis]: sign * distance } as any,
    show: { opacity: 1, [axis]: 0, transition: spring } as any,
    exit: { opacity: 0, [axis]: sign * distance * 0.6, transition: tween(DUR.fast) } as any,
  };
};
/** Container für gestaffelte Listen */
export const staggerContainer = (stagger = 0.03, delay = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: stagger, delayChildren: delay } },
  exit: {},
});
export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: spring },
  exit: { opacity: 0, transition: tween(DUR.fast) },
};

/** Für Hover/Press auf motion-Elementen: <motion.button {...pressable}> */
export const pressable = {
  whileHover: { scale: 1.02 },
  whileTap: { scale: 0.97 },
  transition: springSnappy,
} as const;

// ---------------------------------------------------------------- Komponenten
/** Einmal oben in der App: reduzierte Bewegung nach Systemeinstellung. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user" transition={spring}>{children}</MotionConfig>;
}

type DivProps = ComponentProps<typeof motion.div>;

/** Blendet beim Mounten ein. `delay` in Sekunden. */
export const FadeIn = forwardRef<HTMLDivElement, DivProps & { delay?: number }>(({ delay = 0, ...p }, ref) => (
  <motion.div ref={ref} variants={fade} initial="hidden" animate="show" exit="exit" transition={{ delay }} {...p} />
));

/** Zoom-Einblendung (Dialoge, Karten, Popover) */
export const ScaleIn = forwardRef<HTMLDivElement, DivProps>((p, ref) => (
  <motion.div ref={ref} variants={scaleIn} initial="hidden" animate="show" exit="exit" {...p} />
));

/** Panels, Seitenleisten, Drawer: von einer Seite hereinschieben */
export const SlideIn = forwardRef<HTMLDivElement, DivProps & { from?: "left" | "right" | "top" | "bottom"; distance?: number }>(
  ({ from = "bottom", distance = 16, ...p }, ref) => (
    <motion.div ref={ref} variants={slideFrom(from, distance)} initial="hidden" animate="show" exit="exit" {...p} />
  ),
);

/** Gestaffelte Liste: <Stagger><StaggerItem>…</StaggerItem></Stagger> */
export const Stagger = forwardRef<HTMLDivElement, DivProps & { stagger?: number; delay?: number }>(({ stagger = 0.03, delay = 0, ...p }, ref) => (
  <motion.div ref={ref} variants={staggerContainer(stagger, delay)} initial="hidden" animate="show" exit="exit" {...p} />
));
export const StaggerItem = forwardRef<HTMLDivElement, DivProps>((p, ref) => <motion.div ref={ref} variants={staggerItem} {...p} />);

/**
 * Seitenübergang: wechselt `id`, wird der Inhalt sanft neu eingeblendet.
 * Kein Exit (sofortiger Wechsel, keine doppelten Layouts) – fühlt sich am schnellsten an.
 */
export function PageTransition({ id, children, className = "" }: { id: string | number | null | undefined; children: ReactNode; className?: string }) {
  return (
    // Hinweis: bewusst kein `filter` – ein Filter am Vorfahren bricht position:fixed und backdrop-filter darunter.
    <motion.div key={id ?? "none"} className={className} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={tween(0.22)}>
      {children}
    </motion.div>
  );
}

/** Höhe animiert ein- und ausklappen (Kategorien, Details) */
export function Collapse({ open, children, className = "" }: { open: boolean; children: ReactNode; className?: string }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div key="c" className={className} style={{ overflow: "hidden" }}
          initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
          transition={{ height: springSoft, opacity: tween(DUR.fast) }}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Button mit Feder-Hover und -Press (für eigene Buttons ohne <Btn>) */
export const Pressable = forwardRef<HTMLButtonElement, ComponentProps<typeof motion.button>>((p, ref) => (
  <motion.button ref={ref} {...pressable} {...p} />
));
