/**
 * Formeln, Rollups und Zusammenfassungen für Datenbank-Tabellen (reine Logik, ohne Datenbankzugriff, voll testbar).
 * Kein eval: eigener Tokenizer + Parser + Auswerter mit Schritt- und Tiefenlimit.
 *
 * Syntax (Excel/Notion-ähnlich, Feldverweise in geschweiften Klammern):
 *   {Preis} * {Menge}        IF({Status} = "Erledigt", 1, 0)      CONCAT({Vorname}, " ", {Nachname})
 *   DATEDIFF({Fällig}, TODAY(), "days")      ROUND({Summe} * 1.19, 2)      {Titel} & " (" & {Status} & ")"
 */
export interface FField {
  id: string; name: string; type: string; options?: string[];
  relationTable?: string; formula?: string;
  rollupRelation?: string; rollupField?: string; rollupFn?: string;
}
export type Val = string | number | boolean | null | Val[];
export type Computed = Val | { error: string };

export class FormulaError extends Error {}

// ------------------------------------------------------------------ Tokenizer
type Tok =
  | { t: "num"; v: number } | { t: "str"; v: string } | { t: "ref"; v: string } | { t: "id"; v: string }
  | { t: "op"; v: string } | { t: "(" } | { t: ")" } | { t: "," } | { t: "end" };

export function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === "{") {
      const j = src.indexOf("}", i + 1);
      if (j < 0) throw new FormulaError("Fehlende schließende Klammer „}“");
      const name = src.slice(i + 1, j).trim();
      if (!name) throw new FormulaError("Leerer Feldverweis „{}“");
      out.push({ t: "ref", v: name }); i = j + 1; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1, s = "";
      while (j < src.length && src[j] !== c) { if (src[j] === "\\" && j + 1 < src.length) { s += src[j + 1]; j += 2; } else s += src[j++]; }
      if (j >= src.length) throw new FormulaError("Text nicht abgeschlossen");
      out.push({ t: "str", v: s }); i = j + 1; continue;
    }
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      let j = i; while (j < src.length && /[0-9.]/.test(src[j])) j++;
      const n = Number(src.slice(i, j));
      if (Number.isNaN(n)) throw new FormulaError(`Ungültige Zahl „${src.slice(i, j)}“`);
      out.push({ t: "num", v: n }); i = j; continue;
    }
    if (/[\p{L}_]/u.test(c)) {
      let j = i; while (j < src.length && /[\p{L}\p{N}_.]/u.test(src[j])) j++;
      out.push({ t: "id", v: src.slice(i, j) }); i = j; continue;
    }
    const two = src.slice(i, i + 2);
    if (["<=", ">=", "<>", "!=", "&&", "||", "=="].includes(two)) { out.push({ t: "op", v: two }); i += 2; continue; }
    if ("+-*/%^&=<>!".includes(c)) { out.push({ t: "op", v: c }); i++; continue; }
    if (c === "(") { out.push({ t: "(" }); i++; continue; }
    if (c === ")") { out.push({ t: ")" }); i++; continue; }
    if (c === "," || c === ";") { out.push({ t: "," }); i++; continue; }
    throw new FormulaError(`Unerwartetes Zeichen „${c}“`);
  }
  out.push({ t: "end" });
  return out;
}

// ------------------------------------------------------------------ Parser
export type Node =
  | { k: "num"; v: number } | { k: "str"; v: string } | { k: "bool"; v: boolean } | { k: "ref"; name: string }
  | { k: "un"; op: string; a: Node } | { k: "bin"; op: string; a: Node; b: Node } | { k: "call"; fn: string; args: Node[] };

const MAX_DEPTH = 40;
const MAX_LEN = 2000;

export function parseFormula(src: string): Node {
  if (src.length > MAX_LEN) throw new FormulaError("Formel zu lang");
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const next = () => toks[p++];
  const isOp = (...ops: string[]) => { const t = peek(); return t.t === "op" && ops.includes(t.v); };
  const bin = (sub: () => Node, ops: string[], depth: number): Node => {
    let a = sub();
    while (isOp(...ops)) { const op = (next() as any).v as string; a = { k: "bin", op, a, b: sub() }; if (depth > MAX_DEPTH) throw new FormulaError("Formel zu verschachtelt"); }
    return a;
  };
  let depth = 0;
  const or = (): Node => bin(and, ["||"], depth);
  const and = (): Node => bin(cmp, ["&&"], depth);
  const cmp = (): Node => bin(concat, ["=", "==", "!=", "<>", "<", ">", "<=", ">="], depth);
  const concat = (): Node => bin(add, ["&"], depth);
  const add = (): Node => bin(mul, ["+", "-"], depth);
  const mul = (): Node => bin(pow, ["*", "/", "%"], depth);
  const pow = (): Node => { const a = unary(); if (isOp("^")) { next(); return { k: "bin", op: "^", a, b: pow() }; } return a; };
  const unary = (): Node => {
    if (isOp("-", "+", "!")) { const op = (next() as any).v; return { k: "un", op, a: unary() }; }
    return primary();
  };
  const primary = (): Node => {
    if (++depth > MAX_DEPTH) throw new FormulaError("Formel zu verschachtelt");
    try {
      const t = next();
      switch (t.t) {
        case "num": return { k: "num", v: t.v };
        case "str": return { k: "str", v: t.v };
        case "ref": return { k: "ref", name: t.v };
        case "(": { const e = or(); if (next().t !== ")") throw new FormulaError("Fehlende schließende Klammer „)“"); return e; }
        case "id": {
          const up = t.v.toUpperCase();
          if (peek().t === "(") {
            next();
            const args: Node[] = [];
            if (peek().t !== ")") { for (;;) { args.push(or()); if (peek().t === ",") { next(); continue; } break; } }
            if (next().t !== ")") throw new FormulaError(`Fehlende schließende Klammer bei ${up}(`);
            if (!FUNCS[up]) throw new FormulaError(`Unbekannte Funktion „${t.v}“`);
            return { k: "call", fn: up, args };
          }
          if (up === "TRUE" || up === "WAHR") return { k: "bool", v: true };
          if (up === "FALSE" || up === "FALSCH") return { k: "bool", v: false };
          throw new FormulaError(`Unbekannter Name „${t.v}“ – Felder schreibst du als {Feldname}`);
        }
        default: throw new FormulaError(t.t === "end" ? "Formel ist unvollständig" : "Unerwartetes Zeichen");
      }
    } finally { depth--; }
  };
  const ast = or();
  if (peek().t !== "end") throw new FormulaError("Unerwartete Eingabe nach dem Ausdruck");
  return ast;
}

/** Namen aller verwendeten Felder (für Abhängigkeiten und Validierung). */
export function referencedFields(ast: Node, acc = new Set<string>()): Set<string> {
  if (ast.k === "ref") acc.add(ast.name);
  else if (ast.k === "un") referencedFields(ast.a, acc);
  else if (ast.k === "bin") { referencedFields(ast.a, acc); referencedFields(ast.b, acc); }
  else if (ast.k === "call") ast.args.forEach((a) => referencedFields(a, acc));
  return acc;
}

// ------------------------------------------------------------------ Hilfsfunktionen für Werte
const isBlank = (v: Val) => v === null || v === "" || (Array.isArray(v) && v.length === 0);
export function toNum(v: Val): number {
  if (v === null || v === "") return 0;
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (Array.isArray(v)) return v.length ? toNum(v[0]) : 0;
  const n = Number(String(v).replace(",", "."));
  if (Number.isNaN(n)) throw new FormulaError(`„${v}“ ist keine Zahl`);
  return n;
}
export function toStr(v: Val): string {
  if (v === null) return "";
  if (Array.isArray(v)) return v.map(toStr).join(", ");
  if (typeof v === "boolean") return v ? "Ja" : "Nein";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Math.round(v * 1e10) / 1e10).replace(".", ",");
  return v;
}
const truthy = (v: Val) => (Array.isArray(v) ? v.length > 0 : v === true || (typeof v === "number" ? v !== 0 : typeof v === "string" ? v !== "" && v.toLowerCase() !== "false" : false));
const num = (n: number): number => { if (!Number.isFinite(n)) throw new FormulaError("Ungültiges Ergebnis (Division durch 0?)"); return Math.round(n * 1e12) / 1e12; };
const flat = (args: Val[]): Val[] => args.flatMap((a) => (Array.isArray(a) ? flat(a) : [a]));
const nums = (args: Val[]) => flat(args).filter((v) => !isBlank(v)).map(toNum);

function parseDate(v: Val): Date {
  if (typeof v === "number") return new Date(v);
  const s = toStr(v);
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
  if (!m) throw new FormulaError(`„${s}“ ist kein Datum (Format JJJJ-MM-TT)`);
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)));
  if (Number.isNaN(+d)) throw new FormulaError(`„${s}“ ist kein gültiges Datum`);
  return d;
}
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const UNIT_MS: Record<string, number> = { days: 86400000, tage: 86400000, d: 86400000, hours: 3600000, stunden: 3600000, h: 3600000, minutes: 60000, minuten: 60000, weeks: 604800000, wochen: 604800000 };

export interface Ctx { now: Date }

const FUNCS: Record<string, (a: Val[], ctx: Ctx) => Val> = {
  IF: (a) => { if (a.length < 2) throw new FormulaError("IF braucht Bedingung und Wert"); return truthy(a[0]) ? a[1] : (a[2] ?? null); },
  IFS: (a) => { for (let i = 0; i + 1 < a.length; i += 2) if (truthy(a[i])) return a[i + 1]; return a.length % 2 ? a[a.length - 1] : null; },
  AND: (a) => a.every(truthy), OR: (a) => a.some(truthy), NOT: (a) => !truthy(a[0] ?? null),
  SUM: (a) => num(nums(a).reduce((s, n) => s + n, 0)),
  AVG: (a) => { const n = nums(a); return n.length ? num(n.reduce((s, x) => s + x, 0) / n.length) : null; },
  MIN: (a) => { const n = nums(a); return n.length ? Math.min(...n) : null; },
  MAX: (a) => { const n = nums(a); return n.length ? Math.max(...n) : null; },
  COUNT: (a) => flat(a).filter((v) => !isBlank(v)).length,
  ROUND: (a) => { const d = a[1] == null ? 0 : toNum(a[1]); const f = 10 ** Math.max(0, Math.min(10, d)); const x = toNum(a[0] ?? null); return num(Math.sign(x) * Math.round(Math.abs(x) * f + 1e-9) / f); },
  FLOOR: (a) => Math.floor(toNum(a[0] ?? null)), CEIL: (a) => Math.ceil(toNum(a[0] ?? null)), ABS: (a) => Math.abs(toNum(a[0] ?? null)),
  SQRT: (a) => { const x = toNum(a[0] ?? null); if (x < 0) throw new FormulaError("Wurzel aus negativer Zahl"); return num(Math.sqrt(x)); },
  POW: (a) => num(Math.pow(toNum(a[0] ?? null), toNum(a[1] ?? null))),
  MOD: (a) => { const d = toNum(a[1] ?? null); if (!d) throw new FormulaError("Modulo durch 0"); return num(toNum(a[0] ?? null) % d); },
  CONCAT: (a) => flat(a).map(toStr).join(""),
  JOIN: (a) => { const sep = a.length > 1 ? toStr(a[a.length - 1]) : ", "; const items = Array.isArray(a[0]) ? a[0] : a.slice(0, -1); return flat(items).map(toStr).join(sep); },
  LEN: (a) => (Array.isArray(a[0]) ? a[0].length : toStr(a[0] ?? null).length),
  UPPER: (a) => toStr(a[0] ?? null).toUpperCase(), LOWER: (a) => toStr(a[0] ?? null).toLowerCase(), TRIM: (a) => toStr(a[0] ?? null).trim(),
  LEFT: (a) => toStr(a[0] ?? null).slice(0, Math.max(0, toNum(a[1] ?? 1))),
  RIGHT: (a) => { const s = toStr(a[0] ?? null); const n = Math.max(0, toNum(a[1] ?? 1)); return n ? s.slice(-n) : ""; },
  REPLACE: (a) => toStr(a[0] ?? null).split(toStr(a[1] ?? null)).join(toStr(a[2] ?? null)),
  CONTAINS: (a) => (Array.isArray(a[0]) ? a[0].map(toStr).includes(toStr(a[1] ?? null)) : toStr(a[0] ?? null).toLowerCase().includes(toStr(a[1] ?? null).toLowerCase())),
  ISBLANK: (a) => isBlank(a[0] ?? null), COALESCE: (a) => a.find((v) => !isBlank(v)) ?? null,
  TEXT: (a) => toStr(a[0] ?? null), NUMBER: (a) => toNum(a[0] ?? null),
  TODAY: (_a, c) => isoDay(c.now), NOW: (_a, c) => c.now.toISOString(),
  YEAR: (a) => parseDate(a[0] ?? null).getUTCFullYear(), MONTH: (a) => parseDate(a[0] ?? null).getUTCMonth() + 1, DAY: (a) => parseDate(a[0] ?? null).getUTCDate(),
  WEEKDAY: (a) => (parseDate(a[0] ?? null).getUTCDay() + 6) % 7 + 1,
  DATEADD: (a) => {
    const d = parseDate(a[0] ?? null), n = toNum(a[1] ?? null), unit = toStr(a[2] ?? "days").toLowerCase();
    if (unit === "months" || unit === "monate") d.setUTCMonth(d.getUTCMonth() + n);
    else if (unit === "years" || unit === "jahre") d.setUTCFullYear(d.getUTCFullYear() + n);
    else { const ms = UNIT_MS[unit]; if (!ms) throw new FormulaError(`Unbekannte Einheit „${unit}“`); d.setTime(d.getTime() + n * ms); }
    return isoDay(d);
  },
  DATEDIFF: (a) => {
    const unit = toStr(a[2] ?? "days").toLowerCase();
    const x = parseDate(a[0] ?? null), y = parseDate(a[1] ?? null);
    if (unit === "months" || unit === "monate") return (x.getUTCFullYear() - y.getUTCFullYear()) * 12 + x.getUTCMonth() - y.getUTCMonth();
    if (unit === "years" || unit === "jahre") return x.getUTCFullYear() - y.getUTCFullYear();
    const ms = UNIT_MS[unit]; if (!ms) throw new FormulaError(`Unbekannte Einheit „${unit}“`);
    return Math.floor((+x - +y) / ms);
  },
};
export const FORMULA_FUNCTIONS = Object.keys(FUNCS).sort();

// ------------------------------------------------------------------ Auswertung
function cmpVals(a: Val, b: Val): number {
  if (a === null && b === null) return 0;
  if (typeof a === "number" || typeof b === "number") {
    try { return toNum(a) - toNum(b); } catch { /* Text-Vergleich */ }
  }
  return toStr(a).localeCompare(toStr(b), "de", { numeric: true, sensitivity: "base" });
}

export function evalNode(n: Node, lookup: (name: string) => Val, ctx: Ctx, budget = { steps: 5000 }): Val {
  if (--budget.steps < 0) throw new FormulaError("Formel zu aufwendig");
  switch (n.k) {
    case "num": case "str": case "bool": return n.v;
    case "ref": return lookup(n.name);
    case "un": { const a = evalNode(n.a, lookup, ctx, budget); return n.op === "-" ? -toNum(a) : n.op === "+" ? toNum(a) : !truthy(a); }
    case "call": {
      // IF/IFS/COALESCE werten faul aus, damit ein Fehler im nicht gewählten Zweig nichts kaputt macht
      if (n.fn === "IF") {
        if (n.args.length < 2) throw new FormulaError("IF braucht Bedingung und Wert");
        return truthy(evalNode(n.args[0], lookup, ctx, budget)) ? evalNode(n.args[1], lookup, ctx, budget) : n.args[2] ? evalNode(n.args[2], lookup, ctx, budget) : null;
      }
      return FUNCS[n.fn](n.args.map((a) => evalNode(a, lookup, ctx, budget)), ctx);
    }
    case "bin": {
      if (n.op === "&&") return truthy(evalNode(n.a, lookup, ctx, budget)) && truthy(evalNode(n.b, lookup, ctx, budget));
      if (n.op === "||") return truthy(evalNode(n.a, lookup, ctx, budget)) || truthy(evalNode(n.b, lookup, ctx, budget));
      const a = evalNode(n.a, lookup, ctx, budget), b = evalNode(n.b, lookup, ctx, budget);
      switch (n.op) {
        case "+": return num(toNum(a) + toNum(b));
        case "-": return num(toNum(a) - toNum(b));
        case "*": return num(toNum(a) * toNum(b));
        case "/": { const d = toNum(b); if (!d) throw new FormulaError("Division durch 0"); return num(toNum(a) / d); }
        case "%": { const d = toNum(b); if (!d) throw new FormulaError("Modulo durch 0"); return num(toNum(a) % d); }
        case "^": return num(Math.pow(toNum(a), toNum(b)));
        case "&": return toStr(a) + toStr(b);
        case "=": case "==": return cmpVals(a, b) === 0;
        case "!=": case "<>": return cmpVals(a, b) !== 0;
        case "<": return cmpVals(a, b) < 0;
        case ">": return cmpVals(a, b) > 0;
        case "<=": return cmpVals(a, b) <= 0;
        case ">=": return cmpVals(a, b) >= 0;
      }
      throw new FormulaError(`Unbekannter Operator ${n.op}`);
    }
  }
}

/** Rohwert eines gespeicherten Feldes für Formeln (Datum bleibt Text, Checkbox bool, Mehrfachauswahl Liste). */
export function fieldValue(f: FField, raw: unknown): Val {
  if (raw === undefined || raw === null || raw === "") return f.type === "checkbox" ? false : null;
  switch (f.type) {
    case "number": return typeof raw === "number" ? raw : Number(raw);
    case "checkbox": return raw === true || raw === "true";
    case "multiselect": case "relation": return Array.isArray(raw) ? raw.map(String) : [String(raw)];
    default: return typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean" ? raw : JSON.stringify(raw);
  }
}

/** Findet ein Feld per Name (ohne Beachtung der Groß-/Kleinschreibung) oder ID. */
export function findField(fields: FField[], ref: string): FField | undefined {
  const l = ref.toLowerCase();
  return fields.find((f) => f.name.toLowerCase() === l) ?? fields.find((f) => f.id.toLowerCase() === l);
}

export interface LinkedRows { [relationFieldId: string]: { id: string; title: string; data: Record<string, unknown>; fields: FField[] }[] }

/** Rollup über verknüpfte Zeilen. */
export function rollup(fn: string, items: Val[]): Val {
  const present = items.filter((v) => !isBlank(v));
  switch (fn) {
    case "count": return items.length;
    case "countValues": return present.length;
    case "sum": return num(present.map(toNum).reduce((s, n) => s + n, 0));
    case "avg": return present.length ? num(present.map(toNum).reduce((s, n) => s + n, 0) / present.length) : null;
    case "min": return present.length ? Math.min(...present.map(toNum)) : null;
    case "max": return present.length ? Math.max(...present.map(toNum)) : null;
    case "checked": return items.filter((v) => v === true).length;
    case "percentChecked": return items.length ? num((items.filter((v) => v === true).length / items.length) * 100) : null;
    case "earliest": return present.length ? present.map(toStr).sort()[0] : null;
    case "latest": return present.length ? present.map(toStr).sort().slice(-1)[0] : null;
    case "list": return [...new Set(present.flatMap((v) => (Array.isArray(v) ? v : [v])).map(toStr))].join(", ");
    default: throw new FormulaError(`Unbekannte Rollup-Funktion „${fn}“`);
  }
}
export const ROLLUP_FNS: [string, string][] = [
  ["count", "Anzahl Verknüpfungen"], ["countValues", "Anzahl ausgefüllt"], ["sum", "Summe"], ["avg", "Durchschnitt"], ["min", "Minimum"], ["max", "Maximum"],
  ["checked", "Anzahl abgehakt"], ["percentChecked", "Prozent abgehakt"], ["earliest", "Frühestes Datum"], ["latest", "Spätestes Datum"], ["list", "Liste der Werte"],
];

/** Berechnet alle Formel- und Rollup-Felder einer Zeile. `linked` enthält je Relationsfeld die verknüpften Zeilen. */
export function computeRow(fields: FField[], data: Record<string, unknown>, linked: LinkedRows = {}, now = new Date()): Record<string, Computed> {
  const out: Record<string, Computed> = {};
  const done = new Map<string, Val>();
  const stack = new Set<string>();
  const ctx: Ctx = { now };
  const resolve = (f: FField): Val => {
    if (f.type !== "formula" && f.type !== "rollup") return fieldValue(f, data[f.id]);
    if (done.has(f.id)) return done.get(f.id)!;
    if (stack.has(f.id)) throw new FormulaError(`Zirkulärer Bezug über „${f.name}“`);
    stack.add(f.id);
    try {
      let v: Val;
      if (f.type === "formula") {
        if (!f.formula?.trim()) v = null;
        else v = evalNode(parseFormula(f.formula), (name) => { const t = findField(fields, name); if (!t) throw new FormulaError(`Feld „${name}“ gibt es nicht`); return resolve(t); }, ctx);
      } else {
        const rel = fields.find((x) => x.id === f.rollupRelation && x.type === "relation");
        if (!rel) throw new FormulaError("Rollup: Verknüpfungsfeld fehlt");
        const rows = linked[rel.id] ?? [];
        const items = rows.map((r) => {
          if (!f.rollupField) return r.title;
          const tf = r.fields.find((x) => x.id === f.rollupField);
          if (!tf) return null;
          if (tf.type === "formula") { const c = computeRow(r.fields, r.data, {}, now)[tf.id]; return typeof c === "object" && c && !Array.isArray(c) ? null : (c as Val); }
          return fieldValue(tf, r.data[tf.id]);
        });
        v = rollup(f.rollupFn || "count", items);
      }
      done.set(f.id, v);
      out[f.id] = v;
      return v;
    } catch (e: any) {
      if (!(e instanceof FormulaError)) throw e;
      out[f.id] = { error: e.message };
      done.set(f.id, null);
      return null;
    } finally { stack.delete(f.id); }
  };
  for (const f of fields) if (f.type === "formula" || f.type === "rollup") resolve(f);
  return out;
}

/** Prüft Felddefinitionen (Formelsyntax, Verweise, Rollup-Konfiguration). Gibt eine deutsche Fehlermeldung oder null. */
export function validateFields(fields: FField[]): string | null {
  const names = new Set<string>();
  for (const f of fields) {
    const key = f.name.trim().toLowerCase();
    if (names.has(key)) return `Feldname „${f.name}“ kommt doppelt vor`;
    names.add(key);
  }
  for (const f of fields) {
    if (f.type === "formula") {
      if (!f.formula?.trim()) return `Formel in „${f.name}“ ist leer`;
      try {
        const ast = parseFormula(f.formula);
        for (const r of referencedFields(ast)) { const t = findField(fields, r); if (!t) return `Formel in „${f.name}“: Feld „${r}“ gibt es nicht`; if (t.id === f.id) return `Formel in „${f.name}“ verweist auf sich selbst`; }
      } catch (e: any) { return `Formel in „${f.name}“: ${e.message}`; }
    }
    if (f.type === "rollup") {
      const rel = fields.find((x) => x.id === f.rollupRelation && x.type === "relation");
      if (!rel) return `Rollup „${f.name}“: wähle ein Verknüpfungsfeld`;
      if (!ROLLUP_FNS.some(([k]) => k === (f.rollupFn || "count"))) return `Rollup „${f.name}“: unbekannte Funktion`;
    }
    if (f.type === "relation" && !f.relationTable) return `Verknüpfung „${f.name}“: wähle die Tabelle, auf die sie zeigt`;
  }
  // Zirkel zwischen Formeln früh melden
  const probe = computeRow(fields, {}, {}, new Date(0));
  for (const f of fields) { const c = probe[f.id]; if (c && typeof c === "object" && !Array.isArray(c) && /Zirkul/.test(c.error)) return `Formel in „${f.name}“: ${c.error}`; }
  return null;
}

// ------------------------------------------------------------------ Zusammenfassungen / Gruppierung
export type Agg = "count" | "sum" | "avg" | "min" | "max" | "countValues" | "percentChecked";
export interface SummaryGroup { key: string; label: string; count: number; values: Record<string, number | null> }

/** Gruppiert Zeilen nach einem Feld und aggregiert Zahlenfelder. `valueOf` liefert den Anzeigewert (inkl. berechneter Felder). */
export function summarize(rows: { id: string; data: Record<string, unknown>; computed?: Record<string, Computed> }[], fields: FField[],
  opts: { groupBy?: string; aggs?: Record<string, Agg> }): { total: SummaryGroup; groups: SummaryGroup[] } {
  const val = (r: { data: any; computed?: any }, f: FField): Val => {
    if (f.type === "formula" || f.type === "rollup") { const c = r.computed?.[f.id]; return c && typeof c === "object" && !Array.isArray(c) ? null : (c ?? null); }
    return fieldValue(f, r.data[f.id]);
  };
  const aggs = opts.aggs ?? Object.fromEntries(fields.filter((f) => f.type === "number").map((f) => [f.id, "sum" as Agg]));
  const calc = (list: typeof rows): Record<string, number | null> => {
    const o: Record<string, number | null> = {};
    for (const [fid, agg] of Object.entries(aggs)) {
      const f = fields.find((x) => x.id === fid); if (!f) continue;
      const vs = list.map((r) => val(r, f));
      const r = agg === "count" ? list.length : agg === "countValues" ? vs.filter((v) => !isBlank(v)).length : agg === "percentChecked" ? rollup("percentChecked", vs) : rollup(agg, vs.map((v) => (typeof v === "string" && v !== "" && !Number.isNaN(Number(v)) ? Number(v) : v)));
      o[fid] = typeof r === "number" ? r : null;
    }
    return o;
  };
  const g = opts.groupBy ? fields.find((f) => f.id === opts.groupBy) : undefined;
  const buckets = new Map<string, typeof rows>();
  if (g) {
    for (const r of rows) {
      const v = val(r, g);
      const keys = Array.isArray(v) ? (v.length ? v.map(toStr) : [""]) : [toStr(v)];
      for (const k of keys) { if (!buckets.has(k)) buckets.set(k, []); buckets.get(k)!.push(r); }
    }
  }
  const groups = [...buckets.entries()].map(([key, list]) => ({ key, label: key || "(leer)", count: list.length, values: calc(list) }));
  if (g?.type === "select" && g.options) groups.sort((a, b) => { const i = g.options!.indexOf(a.key), j = g.options!.indexOf(b.key); return (i < 0 ? 999 : i) - (j < 0 ? 999 : j); });
  else groups.sort((a, b) => (a.key === "" ? 1 : b.key === "" ? -1 : a.key.localeCompare(b.key, "de", { numeric: true })));
  return { total: { key: "*", label: "Gesamt", count: rows.length, values: calc(rows) }, groups };
}
