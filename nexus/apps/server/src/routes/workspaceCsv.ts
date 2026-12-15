/** CSV lesen/schreiben für Tabellen-Import und -Export (reine Logik). Export mit Schutz vor Formel-Injektion (Excel/Sheets). */

/** Erkennt das Trennzeichen (; , Tab) anhand der ersten Zeile außerhalb von Anführungszeichen. */
export function detectDelimiter(text: string): string {
  const first = text.replace(/^﻿/, "").split(/\r?\n/)[0] ?? "";
  let best = ";", bestN = -1;
  for (const d of [";", ",", "\t", "|"]) {
    let n = 0, q = false;
    for (const c of first) { if (c === '"') q = !q; else if (!q && c === d) n++; }
    if (n > bestN) { best = d; bestN = n; }
  }
  return best;
}

export function parseCsv(text: string, delimiter?: string): string[][] {
  const t = text.replace(/^﻿/, "");
  const d = delimiter ?? detectDelimiter(t);
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false, i = 0;
  while (i < t.length) {
    const c = t[i];
    if (q) {
      if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i += 2; continue; } q = false; i++; continue; }
      cell += c; i++; continue;
    }
    if (c === '"' && cell === "") { q = true; i++; continue; }
    if (c === d) { row.push(cell); cell = ""; i++; continue; }
    if (c === "\r") { i++; continue; }
    if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; i++; continue; }
    cell += c; i++;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

/** Zellen, die in Tabellenkalkulationen als Formel gelesen würden, mit ' entschärfen. Zahlen (auch negative) bleiben unberührt. */
export function guardCell(s: string, isNumber = false): string {
  if (isNumber) return s;
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

export function csvEscape(s: string, delimiter = ";"): string {
  return s.includes(delimiter) || /["\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: { text: string; isNumber?: boolean }[][], delimiter = ";"): string {
  const lines = [header.map((h) => csvEscape(guardCell(h), delimiter)).join(delimiter)];
  for (const r of rows) lines.push(r.map((c) => csvEscape(guardCell(c.text, c.isNumber), delimiter)).join(delimiter));
  return "﻿" + lines.join("\r\n");
}

/** Ordnet CSV-Spalten den Feldern zu (Name, ohne Groß-/Kleinschreibung). Gibt je Spalte die Feld-ID oder null. */
export function guessMapping(header: string[], fields: { id: string; name: string; type: string }[]): (string | null)[] {
  const used = new Set<string>();
  return header.map((h) => {
    const l = h.trim().toLowerCase();
    const f = fields.find((x) => !used.has(x.id) && !["formula", "rollup"].includes(x.type) && (x.name.toLowerCase() === l || x.id.toLowerCase() === l));
    if (f) used.add(f.id);
    return f?.id ?? null;
  });
}

/** Wandelt deutsche Zahlen- und Datumsschreibweisen in das interne Format. */
export function normalizeImportValue(type: string, raw: string): string | boolean | null {
  const s = raw.trim();
  if (s === "") return null;
  switch (type) {
    case "number": {
      let n = s.replace(/\s/g, "").replace(/[€$%]/g, "");
      if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(n)) n = n.replace(/\./g, "").replace(",", ".");
      else n = n.replace(",", ".");
      return n;
    }
    case "date": {
      const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s);
      if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
      const iso = /^(\d{4}-\d{2}-\d{2})/.exec(s);
      return iso ? iso[1] : s;
    }
    case "checkbox": return /^(1|ja|yes|true|wahr|x|✓)$/i.test(s);
    default: return s;
  }
}
