// Nexus-Logo: ein „N“ aus vier verbundenen Knoten (Netzwerk/Knotenpunkt), auf einer Verlaufs-Kachel.
import { useId, type CSSProperties } from "react";

type LogoProps = {
  size?: number;
  /** tile = farbige Kachel (App-Icon), mark = nur das Zeichen im Verlauf, mono = einfarbig (currentColor) */
  variant?: "tile" | "mark" | "mono";
  className?: string;
  style?: CSSProperties;
  title?: string;
};

// Geometrie im 64er-Raster
const P = { bl: [21, 43], tl: [21, 21], br: [43, 43], tr: [43, 21] } as const;
const PATH = `M${P.bl} L${P.tl} L${P.br} L${P.tr}`;

export function Logo({ size = 32, variant = "tile", className = "", style, title = "Nexus" }: LogoProps) {
  const id = useId().replace(/:/g, "");
  const g = `nx-g-${id}`, s = `nx-s-${id}`, h = `nx-h-${id}`;
  const nodes = (fill: string, r = 4.6) => [P.bl, P.tl, P.br, P.tr].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={r} fill={fill} />);
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={title} className={className} style={style}>
      <defs>
        <linearGradient id={g} x1="8" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8a6cff" />
          <stop offset="0.55" stopColor="#5b6cf6" />
          <stop offset="1" stopColor="#25c3f2" />
        </linearGradient>
        <linearGradient id={s} x1="16" y1="16" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8a6cff" />
          <stop offset="1" stopColor="#25c3f2" />
        </linearGradient>
        <radialGradient id={h} cx="18" cy="8" r="52" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity="0.42" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {variant === "tile" && (
        <>
          <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${g})`} />
          <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${h})`} />
          <rect x="2.5" y="2.5" width="59" height="59" rx="15.5" fill="none" stroke="#fff" strokeOpacity="0.28" />
          <path d={PATH} fill="none" stroke="#fff" strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" />
          {nodes("#fff")}
          <circle cx={P.tr[0]} cy={P.tr[1]} r="2" fill="#5b6cf6" />
        </>
      )}
      {variant === "mark" && (
        <>
          <path d={PATH} fill="none" stroke={`url(#${s})`} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          {nodes(`url(#${s})`, 5.4)}
        </>
      )}
      {variant === "mono" && (
        <>
          <path d={PATH} fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          {nodes("currentColor", 5.4)}
        </>
      )}
    </svg>
  );
}

/** Logo + Schriftzug */
export function Wordmark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Logo size={size} />
      <span className="font-semibold tracking-[-0.02em] text-fg-strong" style={{ fontSize: size * 0.62, fontFamily: "var(--font-display)" }}>Nexus</span>
    </span>
  );
}

/** Statisches SVG (z. B. Favicon, Manifest, Desktop-Icon) */
export const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="8" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#8a6cff"/><stop offset=".55" stop-color="#5b6cf6"/><stop offset="1" stop-color="#25c3f2"/></linearGradient><radialGradient id="h" cx="18" cy="8" r="52" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect x="2" y="2" width="60" height="60" rx="16" fill="url(#g)"/><rect x="2" y="2" width="60" height="60" rx="16" fill="url(#h)"/><path d="${PATH}" fill="none" stroke="#fff" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/><g fill="#fff"><circle cx="21" cy="43" r="4.6"/><circle cx="21" cy="21" r="4.6"/><circle cx="43" cy="43" r="4.6"/><circle cx="43" cy="21" r="4.6"/></g><circle cx="43" cy="21" r="2" fill="#5b6cf6"/></svg>`;
