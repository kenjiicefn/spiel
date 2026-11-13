// Zeichnet die Tastenbilder als SVG (144x144). Keine Abhaengigkeiten.
export interface Face {
  label: string;      // kleine Ueberschrift oben
  value: string;      // grosse Zahl
  sub?: string;       // Zeile unten
  color?: string;     // Akzentfarbe
  dim?: boolean;      // ausgegraut (nicht verbunden)
  dot?: string;       // Statuspunkt (Farbe) oben rechts
  tag?: string;       // Account-Name ganz unten, klein
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function faceSvg(f: Face): string {
  const accent = f.color || "#25f4ee";
  const fs = f.value.length <= 4 ? 52 : f.value.length <= 6 ? 40 : f.value.length <= 8 ? 31 : 25;
  const op = f.dim ? 0.45 : 1;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#16161d"/><stop offset="1" stop-color="#0a0a0f"/></linearGradient></defs>
<rect width="144" height="144" rx="14" fill="url(#g)"/>
<rect x="0" y="0" width="144" height="5" fill="${accent}" opacity="${op}"/>
<text x="72" y="30" text-anchor="middle" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="16" font-weight="600" fill="#9aa0ad" opacity="${op}">${esc(f.label)}</text>
<text x="72" y="${80 + fs / 3}" text-anchor="middle" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="${fs}" font-weight="800" fill="${accent}" opacity="${op}">${esc(f.value)}</text>
${f.sub ? `<text x="72" y="119" text-anchor="middle" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="15" fill="#c9ccd4" opacity="${op}">${esc(f.sub)}</text>` : ""}
${f.tag ? `<text x="72" y="137" text-anchor="middle" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="12" fill="#7d8494" opacity="${op}">@${esc(f.tag)}</text>` : ""}
${f.dot ? `<circle cx="134" cy="17" r="5" fill="${f.dot}"/>` : ""}
</svg>`;
}

export function faceUri(f: Face): string {
  return "data:image/svg+xml;charset=utf8," + encodeURIComponent(faceSvg(f));
}
