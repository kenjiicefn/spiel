// Hover-Licht: setzt --mx/--my (in px relativ zum Element) auf `.spotlight` und `.row-interactive`,
// damit der Lichtfleck (index.css) dem Mauszeiger folgt. Läuft nur mit Maus, einmal global.
let installed = false;
export function installSpotlight() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  let raf = 0;
  let last: PointerEvent | null = null;
  const apply = () => {
    raf = 0;
    const e = last; if (!e) return;
    const el = (e.target as HTMLElement | null)?.closest?.(".spotlight, .row-interactive") as HTMLElement | null;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    last = e;
    if (!raf) raf = requestAnimationFrame(apply);
  }, { passive: true });
}
