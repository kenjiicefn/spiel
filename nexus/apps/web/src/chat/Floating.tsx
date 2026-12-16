// Schwebendes Popover, das sich an einem Anker-Element ausrichtet (per Portal, position: fixed).
// Klappt automatisch nach oben/unten und bleibt im Fenster.
import { useFocusTrap } from "../a11y/focus";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { motion, spring } from "../design/motion";

export function Floating({ anchor, children, onClose, placement = "top-end", offset = 8 }: {
  anchor: HTMLElement | null; children: ReactNode; onClose: () => void; placement?: "top-end" | "top-start" | "bottom-end" | "bottom-start"; offset?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; origin: string } | null>(null);
  const closeRef = useRef(onClose); closeRef.current = onClose;
  useFocusTrap(ref, { trap: false });

  useLayoutEffect(() => {
    const place = () => {
      if (!anchor || !ref.current) return;
      const a = anchor.getBoundingClientRect();
      const w = ref.current.offsetWidth, h = ref.current.offsetHeight;
      const vw = window.innerWidth, vh = window.innerHeight;
      let up = placement.startsWith("top");
      if (up && a.top - h - offset < 8) up = false;
      else if (!up && a.bottom + h + offset > vh - 8) up = a.top - h - offset >= 8;
      let left = placement.endsWith("end") ? a.right - w : a.left;
      left = Math.max(8, Math.min(left, vw - w - 8));
      let top = up ? a.top - h - offset : a.bottom + offset;
      top = Math.max(8, Math.min(top, vh - h - 8));
      setPos({ left, top, origin: `${placement.endsWith("end") ? "right" : "left"} ${up ? "bottom" : "top"}` });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [anchor, placement, offset]);

  useEffect(() => {
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchor?.contains(t)) return;
      closeRef.current();
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); closeRef.current(); } };
    document.addEventListener("mousedown", down);
    window.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("mousedown", down); window.removeEventListener("keydown", key, true); };
  }, [anchor]);

  return createPortal(
    <motion.div ref={ref} className="fixed z-[70]" style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999, transformOrigin: pos?.origin }}
      initial={{ opacity: 0, scale: 0.94 }} animate={pos ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.94 }} transition={spring}>
      {children}
    </motion.div>,
    document.body,
  );
}
