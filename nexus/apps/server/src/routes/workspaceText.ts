/** Kleine Textfunktionen für Suche und Wikilinks (rein, ohne Abhängigkeiten). */

/** Escape für LIKE/ILIKE-Muster. */
export const likeEsc = (s: string) => s.replace(/[\\%_]/g, (c) => "\\" + c);

/** Titel eines Wikilinks `[[Seite]]` bzw. `[[Seite|Text]]` (Codeblöcke werden ignoriert). */
export function extractWikiLinks(md: string): string[] {
  const out = new Set<string>();
  let fence = false;
  for (const line of md.split("\n")) {
    if (/^\s*```/.test(line)) { fence = !fence; continue; }
    if (fence) continue;
    for (const m of line.matchAll(/\[\[([^\]\n|]{1,200})(?:\|[^\]\n]*)?\]\]/g)) out.add(m[1].trim());
  }
  return [...out];
}

/** Textausschnitt um den ersten Treffer. */
export function snippet(text: string, q: string, radius = 60): string {
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text.slice(0, radius * 2).replace(/\s+/g, " ");
  const a = Math.max(0, i - radius), b = Math.min(text.length, i + q.length + radius);
  return (a > 0 ? "…" : "") + text.slice(a, b).replace(/\s+/g, " ") + (b < text.length ? "…" : "");
}
