import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { CollabPeer } from "./useCollab";

const COPY = ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "tabSize", "textIndent", "wordBreak", "overflowWrap", "whiteSpace",
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft"] as const;

/**
 * Farbige Cursor und Auswahlen der anderen über einer <textarea>. Pro Person eine unsichtbare Spiegel-Ebene mit
 * demselben Umbruch wie das Textfeld; Auswahl = farbige Hinterlegung, Cursor = Strich mit Namensfahne.
 */
export function RemoteCarets({ taRef, text, peers }: { taRef: RefObject<HTMLTextAreaElement | null>; text: string; peers: CollabPeer[] }) {
  const [box, setBox] = useState<{ w: number; h: number; top: number; style: Partial<CSSStyleDeclaration> } | null>(null);
  const raf = useRef(0);
  const measure = () => {
    const ta = taRef.current; if (!ta) return;
    const cs = getComputedStyle(ta);
    const style: Record<string, string> = {};
    for (const k of COPY) style[k] = cs[k] as string;
    setBox({ w: ta.clientWidth, h: ta.clientHeight, top: ta.scrollTop, style: style as any });
  };
  useLayoutEffect(measure, [text, peers.length]);
  useEffect(() => {
    const ta = taRef.current; if (!ta) return;
    const on = () => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(measure); };
    ta.addEventListener("scroll", on, { passive: true });
    const ro = new ResizeObserver(on); ro.observe(ta);
    return () => { ta.removeEventListener("scroll", on); ro.disconnect(); cancelAnimationFrame(raf.current); };
  }, [taRef.current]);
  if (!box) return null;
  const withCursor = peers.filter((p) => p.cursor && p.editing);
  if (!withCursor.length) return null;
  return (
    <div className="absolute left-0 top-0 pointer-events-none overflow-hidden" style={{ width: box.w, height: box.h }} aria-hidden data-testid="collab-carets">
      {withCursor.map((p) => {
        const a = Math.min(p.cursor!.a, p.cursor!.b, text.length), b = Math.min(Math.max(p.cursor!.a, p.cursor!.b), text.length);
        return (
          <div key={p.sid} data-caret={p.name} style={{ ...(box.style as any), position: "absolute", left: 0, top: -box.top, width: box.w, boxSizing: "border-box", color: "transparent", whiteSpace: "pre-wrap", overflowWrap: "break-word" }}>
            {text.slice(0, a)}
            {b > a && <span style={{ background: p.color + "33", borderRadius: 2 }}>{text.slice(a, b)}</span>}
            <span style={{ position: "relative", display: "inline-block", width: 0, height: "1.2em", verticalAlign: "text-bottom" }}>
              <span style={{ position: "absolute", left: -1, top: 0, bottom: 0, width: 2, background: p.color, borderRadius: 1 }} />
              <span style={{ position: "absolute", left: -1, top: -17, background: p.color, color: "#fff", fontSize: 10.5, lineHeight: "15px", fontFamily: "var(--font-sans, system-ui)", fontWeight: 600, padding: "0 5px", borderRadius: "4px 4px 4px 0", whiteSpace: "nowrap", letterSpacing: 0 }}>{p.name}</span>
            </span>
            {text.slice(b > a ? b : a)}
          </div>
        );
      })}
    </div>
  );
}
