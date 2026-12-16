// Fokus-Verwaltung für Dialoge, Schubladen und Popover: Fokusfalle (Tab/Shift+Tab bleiben im Container),
// erstes Element fokussieren und beim Schließen den Fokus an das auslösende Element zurückgeben.
import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable=true]';

export function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.closest("[inert]") && el.getAttribute("aria-hidden") !== "true" && (el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement));
}

/** Tab-Taste im Container festhalten. Reine Funktion für Tests: liefert das Element, das den Fokus bekommen soll (oder null = Browser entscheidet). */
export function nextTrapTarget(list: HTMLElement[], active: Element | null, shift: boolean): HTMLElement | null {
  if (!list.length) return null;
  const first = list[0], last = list[list.length - 1];
  if (!active || !list.includes(active as HTMLElement)) return shift ? last : first;
  if (shift && active === first) return last;
  if (!shift && active === last) return first;
  return null;
}

/** Fokusfalle + Fokus-Rückgabe. `ref` zeigt auf den Dialog-Container. */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, opts: { initialFocus?: boolean; trap?: boolean; active?: boolean } = {}) {
  const returnTo = useRef<Element | null>(null);
  useEffect(() => {
    if (opts.active === false) return;
    const root = ref.current; if (!root) return;
    returnTo.current = document.activeElement;
    if (opts.initialFocus !== false && !root.contains(document.activeElement)) {
      // Autofokus-Felder (autoFocus) haben Vorrang; sonst erstes bedienbares Element, sonst der Container selbst
      const target = root.querySelector<HTMLElement>("[autofocus], [data-autofocus]") ?? focusables(root).find((el) => !el.hasAttribute("data-dialog-close")) ?? focusables(root)[0];
      if (target) target.focus({ preventScroll: true }); else { root.tabIndex = -1; root.focus({ preventScroll: true }); }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const r = ref.current; if (!r) return;
      // nur der oberste Dialog fängt den Fokus
      const all = document.querySelectorAll("[data-focus-trap]"); if (all.length && all[all.length - 1] !== r) return;
      const next = nextTrapTarget(focusables(r), document.activeElement, e.shiftKey);
      if (next) { e.preventDefault(); next.focus(); }
    };
    if (opts.trap !== false) document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      const el = returnTo.current as HTMLElement | null;
      // Rückgabe, sofern das Element noch existiert (nach dem Schließen, wenn der Fokus sonst auf <body> fiele)
      setTimeout(() => { if (el && el.isConnected && (document.activeElement === document.body || !document.activeElement)) el.focus({ preventScroll: true }); }, 0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.active !== false]);
}
