/** Reine Hilfsfunktionen für Admin-Funktionen (unit-getestet). */

/** CSV-Zelle: Anführungszeichen verdoppeln und Formel-Injection verhindern (=, +, -, @, Tab, CR am Anfang). */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : typeof v === "string" ? v : typeof v === "object" ? JSON.stringify(v) : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export const csvRow = (cells: unknown[]) => cells.map(csvCell).join(",");

/** Entfernt offensichtliche Geheimnisse aus Audit-Details (Tokens, Passwörter, Schlüssel). */
export function redactSecrets(v: unknown, depth = 0): unknown {
  if (depth > 6) return "…";
  if (Array.isArray(v)) return v.slice(0, 100).map((x) => redactSecrets(x, depth + 1));
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) =>
      [k, /pass(word)?|secret|token|api[_-]?key|authorization|header/i.test(k) ? "[verborgen]" : redactSecrets(x, depth + 1)]));
  }
  if (typeof v === "string" && /^(sk-ant-|nx_|abo_|Bearer\s)/i.test(v)) return "[verborgen]";
  return v;
}

/** Berechnet den Status einer Einladung. */
export function inviteState(i: { uses: number; max_uses: number | null; expires_at: string | Date | null }, now = Date.now()): "active" | "expired" | "exhausted" {
  if (i.expires_at && new Date(i.expires_at).getTime() <= now) return "expired";
  if (i.max_uses !== null && i.uses >= i.max_uses) return "exhausted";
  return "active";
}

/** Prüft Kanal-Overrides: nur bekannte Rechte-Bits, und man vergibt/verweigert nur, was man selbst hat. */
export function overrideProblem(myPerms: number, owner: boolean, allMask: number, o: { allow: number; deny: number }): string | null {
  if (o.allow < 0 || o.deny < 0 || o.allow > allMask || o.deny > allMask || (o.allow & ~allMask) || (o.deny & ~allMask)) return "Ungültige Rechte";
  if (o.allow & o.deny) return "Ein Recht kann nicht gleichzeitig erlaubt und verweigert sein";
  if (!owner && ((o.allow | o.deny) & ~myPerms)) return "Du kannst keine Rechte festlegen, die du selbst nicht hast";
  return null;
}
