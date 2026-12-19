// Kleiner CSV-Leser für die Import-Vorschau (Trennzeichen automatisch, Anführungszeichen, BOM).
export function detectDelimiter(text: string): string {
  const first = text.replace(/^﻿/, "").split(/\r?\n/)[0] ?? "";
  let best = ";", n0 = -1;
  for (const d of [";", ",", "\t", "|"]) { let n = 0, q = false; for (const c of first) { if (c === '"') q = !q; else if (!q && c === d) n++; } if (n > n0) { best = d; n0 = n; } }
  return best;
}
export function parseCsv(text: string): string[][] {
  const t = text.replace(/^﻿/, ""), d = detectDelimiter(t);
  const rows: string[][] = []; let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"' && cell === "") q = true;
    else if (c === d) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}
