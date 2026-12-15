/**
 * Reine, getestete Logik für CRM & Rechnungen (keine DB, kein I/O).
 * Geld immer als Cent-Integer. Rundung: kaufmännisch (half away from zero) auf ganze Cent.
 * Spiegelkopie fürs Web: apps/web/src/modules/invoices/calc.ts – bei Änderungen beide anpassen.
 */

// ------------------------------------------------------------------ Rundung
/** Ganzzahlige Division mit kaufmännischer Rundung (0,5 → weg von 0). */
export function roundDiv(a: bigint, b: bigint): bigint {
  if (b === 0n) throw new Error("Division durch 0");
  if (b < 0n) { a = -a; b = -b; }
  const neg = a < 0n;
  const abs = neg ? -a : a;
  const q = (abs * 2n + b) / (2n * b);
  return neg ? -q : q;
}

/** Dezimalzahl (z. B. 1,5 Std. oder 12,5 %) exakt auf Tausendstel skalieren. */
export function toMilli(x: number | string): bigint {
  const n = typeof x === "string" ? Number(x.replace(",", ".")) : x;
  if (!Number.isFinite(n)) return 0n;
  return BigInt(Math.round(n * 1000));
}

// ------------------------------------------------------------------ Rechnungs-Berechnung
export type TaxRate = 0 | 7 | 19;
export const TAX_RATES: TaxRate[] = [19, 7, 0];

export interface CalcItem {
  quantity: number | string;
  unit_price_cents: number;
  tax_rate: number;
  discount_percent?: number | string | null;
}

export interface TaxGroup { rate: number; net_cents: number; tax_cents: number }

export interface CalcResult {
  lines: { net_cents: number; gross_list_cents: number; discount_cents: number }[];
  subtotal_cents: number;       // Summe der Zeilen-Netto (nach Positionsrabatt)
  discount_cents: number;       // Gesamtrabatt (Belegrabatt) – positiv
  net_cents: number;            // Netto nach Belegrabatt
  tax_groups: TaxGroup[];       // je Steuersatz, absteigend
  tax_cents: number;
  gross_cents: number;
  small_business: boolean;
  tax_note: string | null;      // Pflichthinweis (z. B. §19 UStG)
}

export const SMALL_BUSINESS_NOTE = "Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.";
export type TaxMode = "standard" | "reverse_charge" | "eu_delivery" | "export";
/** Hinweistexte bei steuerfreien/ausländischen Umsätzen (Orientierung, keine Steuerberatung). */
export const TAX_MODE_NOTES: Record<Exclude<TaxMode, "standard">, string> = {
  reverse_charge: "Steuerschuldnerschaft des Leistungsempfängers (Reverse-Charge, § 13b UStG).",
  eu_delivery: "Steuerfreie innergemeinschaftliche Lieferung gemäß § 4 Nr. 1b i. V. m. § 6a UStG.",
  export: "Steuerfreie Ausfuhrlieferung gemäß § 4 Nr. 1a i. V. m. § 6 UStG.",
};
export const TAX_MODE_LABEL: Record<TaxMode, string> = { standard: "Normal (mit USt)", reverse_charge: "Reverse-Charge (§ 13b)", eu_delivery: "EU-Lieferung steuerfrei", export: "Ausfuhr steuerfrei" };

/** Netto einer Position in Cent: Menge × Einzelpreis, abzüglich Positionsrabatt, auf Cent gerundet. */
export function lineNet(item: CalcItem): { net_cents: number; gross_list_cents: number; discount_cents: number } {
  const q = toMilli(item.quantity);                       // Menge × 1000
  const price = BigInt(Math.round(item.unit_price_cents || 0));
  const disc = toMilli(item.discount_percent ?? 0);       // Prozent × 1000
  const list = roundDiv(q * price, 1000n);                // Listenbetrag ohne Rabatt
  const net = roundDiv(q * price * (100000n - disc), 1000n * 100000n);
  return { net_cents: Number(net), gross_list_cents: Number(list), discount_cents: Number(list - net) };
}

export function normalizeRate(r: number): TaxRate {
  const n = Number(r);
  return n === 19 || n === 7 || n === 0 ? (n as TaxRate) : 19;
}

/**
 * Belegsummen: Positionen netto → je Steuersatz gruppieren → Belegrabatt je Gruppe → USt je Gruppe (auf Cent) → Summen.
 * Kleinunternehmer (§ 19 UStG): keine USt, Hinweistext.
 */
export function calcDocument(input: { items: CalcItem[]; discount_percent?: number | string | null; small_business?: boolean; tax_mode?: string | null }): CalcResult {
  const small = !!input.small_business;
  const mode = input.tax_mode && input.tax_mode in TAX_MODE_NOTES ? (input.tax_mode as Exclude<TaxMode, "standard">) : null;
  const lines = input.items.map(lineNet);
  const docDisc = toMilli(input.discount_percent ?? 0);
  const groups = new Map<number, bigint>();
  input.items.forEach((it, i) => {
    const rate = small || mode ? 0 : normalizeRate(it.tax_rate);
    groups.set(rate, (groups.get(rate) ?? 0n) + BigInt(lines[i].net_cents));
  });
  let subtotal = 0n, net = 0n, tax = 0n;
  const tax_groups: TaxGroup[] = [];
  for (const rate of [...groups.keys()].sort((a, b) => b - a)) {
    const gNet = groups.get(rate)!;
    subtotal += gNet;
    const after = roundDiv(gNet * (100000n - docDisc), 100000n);
    const gTax = roundDiv(after * BigInt(rate), 100n);
    net += after; tax += gTax;
    tax_groups.push({ rate, net_cents: Number(after), tax_cents: Number(gTax) });
  }
  return {
    lines,
    subtotal_cents: Number(subtotal),
    discount_cents: Number(subtotal - net),
    net_cents: Number(net),
    tax_groups,
    tax_cents: Number(tax),
    gross_cents: Number(net + tax),
    small_business: small,
    tax_note: small ? SMALL_BUSINESS_NOTE : mode ? TAX_MODE_NOTES[mode] : null,
  };
}

// ------------------------------------------------------------------ Nummern & Status
/** RE-2026-0001 */
export function formatDocNumber(prefix: string, year: number, seq: number, opts: { digits?: number; withYear?: boolean } = {}): string {
  const digits = Math.min(10, Math.max(1, opts.digits ?? 4));
  return `${prefix}${opts.withYear === false ? "" : year + "-"}${String(seq).padStart(digits, "0")}`;
}
/** Kundennummer mit optionalem Präfix, z. B. K-10001. */
export const formatCustomerNo = (prefix: string, n: number) => `${prefix}${n}`;

export type DocKind = "quote" | "order_confirmation" | "invoice" | "credit_note";
export const KIND_LABEL: Record<DocKind, string> = { quote: "Angebot", order_confirmation: "Auftragsbestätigung", invoice: "Rechnung", credit_note: "Gutschrift" };
export const QUOTE_STATUSES = ["draft", "sent", "accepted", "declined"] as const;
export const INVOICE_STATUSES = ["draft", "sent", "paid", "overdue", "canceled"] as const;

/** YYYY-MM-DD in lokaler Zeit (für Vergleiche von date-Spalten). */
export function isoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** Effektiver Status einer Rechnung: offen + Fälligkeit überschritten → überfällig. */
export function effectiveStatus(doc: { kind: string; status: string; due_date?: string | null; paid_cents?: number; gross_cents?: number }, todayIso: string): string {
  if (doc.kind !== "invoice") return doc.status;
  if ((doc.status === "sent" || doc.status === "overdue") && doc.due_date) {
    const open = (doc.gross_cents ?? 0) - (doc.paid_cents ?? 0);
    if (open <= 0) return "paid";
    return doc.due_date < todayIso ? "overdue" : "sent";
  }
  return doc.status;
}

/** Zahlung verbuchen: neue Summe + Status (Teilzahlung bleibt offen). */
export function applyPayment(doc: { gross_cents: number; paid_cents: number; status: string }, amount: number): { paid_cents: number; status: string; fully_paid: boolean } {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Betrag muss positiv sein");
  const paid = doc.paid_cents + Math.round(amount);
  const fully = paid >= doc.gross_cents;
  return { paid_cents: paid, status: fully ? "paid" : doc.status === "draft" ? "sent" : doc.status, fully_paid: fully };
}

// ------------------------------------------------------------------ Geld formatieren / parsen
const EUR = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
export function formatCents(cents: number, currency = "EUR"): string {
  if (currency === "EUR") return EUR.format(cents / 100);
  return new Intl.NumberFormat("de-DE", { style: "currency", currency }).format(cents / 100);
}
/** „1.234,56“, „1234.5“, „12 €“ → Cent. Ungültig → null. */
export function parseMoney(s: string | number): number | null {
  if (typeof s === "number") return Number.isFinite(s) ? Math.round(s * 100) : null;
  let t = s.replace(/[€\s]/g, "").replace(/EUR/i, "");
  if (!t) return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

// ------------------------------------------------------------------ Deals
export const STAGES = ["lead", "qualifiziert", "angebot", "verhandlung", "gewonnen", "verloren"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_PROBABILITY: Record<Stage, number> = { lead: 10, qualifiziert: 25, angebot: 50, verhandlung: 75, gewonnen: 100, verloren: 0 };
export const OPEN_STAGES: Stage[] = ["lead", "qualifiziert", "angebot", "verhandlung"];
export const isOpenStage = (s: string) => s !== "gewonnen" && s !== "verloren";

export function weightedCents(value: number, probability: number): number {
  return Number(roundDiv(BigInt(Math.round(value)) * BigInt(Math.round(probability)), 100n));
}

export interface DealLike { stage: string; value_cents: number; probability: number; won_at?: string | Date | null }
/** Pipeline-Kennzahlen gemäß Vertrag /deals/summary. `monthStart` = Beginn des aktuellen Monats. */
export function dealSummary(deals: DealLike[], monthStart: Date, stageKeys: readonly string[] = STAGES) {
  const open = deals.filter((d) => isOpenStage(d.stage));
  const won = deals.filter((d) => d.stage === "gewonnen" && d.won_at && new Date(d.won_at) >= monthStart);
  return {
    openCount: open.length,
    pipelineCents: open.reduce((s, d) => s + Number(d.value_cents), 0),
    weightedCents: open.reduce((s, d) => s + weightedCents(Number(d.value_cents), d.probability), 0),
    wonThisMonthCount: won.length,
    wonThisMonthCents: won.reduce((s, d) => s + Number(d.value_cents), 0),
    stages: stageKeys.map((stage) => {
      const ds = deals.filter((d) => d.stage === stage);
      return { stage, count: ds.length, cents: ds.reduce((s, d) => s + Number(d.value_cents), 0) };
    }),
  };
}

/** Neue Reihenfolge einer Spalte: `ids` ohne das bewegte Element, eingefügt an `index`. */
export function reorder(ids: string[], movedId: string, index: number): string[] {
  const rest = ids.filter((x) => x !== movedId);
  const i = Math.max(0, Math.min(rest.length, Math.floor(index)));
  return [...rest.slice(0, i), movedId, ...rest.slice(i)];
}

// ------------------------------------------------------------------ CSV
/** CSV parsen (RFC 4180, Trennzeichen ; oder , oder Tab automatisch, BOM wird entfernt). */
export function parseCsv(text: string, delimiter?: string): string[][] {
  text = text.replace(/^﻿/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const d = delimiter ?? detectDelimiter(firstLine);
  const rows: string[][] = [];
  let row: string[] = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"' && field === "") q = true;
    else if (c === d) { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}
function detectDelimiter(line: string): string {
  const counts = [";", ",", "\t"].map((d) => [d, line.split(d).length] as const);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 1 ? counts[0][0] : ";";
}

const csvCell = (v: unknown, d: string) => {
  let s = v == null ? "" : Array.isArray(v) ? v.join(", ") : String(v);
  // Formel-Schutz für Excel: Text, der mit = + - @ beginnt (und keine Zahl ist), wird entschärft
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s) && !/^[+-]?[\d.,]+$/.test(s)) s = "'" + s;
  return /["\r\n]/.test(s) || s.includes(d) ? `"${s.replace(/"/g, '""')}"` : s;
};
/** CSV schreiben (Standard „;“ für deutsches Excel, mit BOM). */
export function toCsv(header: string[], rows: unknown[][], d = ";"): string {
  return "﻿" + [header, ...rows].map((r) => r.map((v) => csvCell(v, d)).join(d)).join("\r\n") + "\r\n";
}

export type ImportField = "name" | "first_name" | "last_name" | "email" | "phone" | "company" | "position";
export const IMPORT_FIELDS: ImportField[] = ["name", "first_name", "last_name", "email", "phone", "company", "position"];
const GUESS: Record<ImportField, RegExp> = {
  first_name: /^(vorname|first.?name|given.?name)$/i,
  last_name: /^(nachname|last.?name|surname|family.?name|familienname)$/i,
  name: /^(name|voller.?name|full.?name|kontakt|ansprechpartner)$/i,
  email: /(e-?mail|mail)/i,
  phone: /(telefon|phone|tel\.?|mobil|handy)/i,
  company: /(firma|company|unternehmen|organi[sz]ation|organisation)/i,
  position: /(position|rolle|funktion|title|titel|job)/i,
};
/** Spalten-Zuordnung anhand der Kopfzeile raten. Ergebnis: Feld → Spaltenindex. */
export function guessMapping(headers: string[]): Partial<Record<ImportField, number>> {
  const m: Partial<Record<ImportField, number>> = {};
  const used = new Set<number>();
  for (const f of ["first_name", "last_name", "email", "phone", "company", "position", "name"] as ImportField[]) {
    const idx = headers.findIndex((h, i) => !used.has(i) && GUESS[f].test(h.trim()));
    if (idx >= 0) { m[f] = idx; used.add(idx); }
  }
  return m;
}

export interface ImportedContact { first_name: string; last_name: string; email: string; phone: string; company: string; position: string }
/** Name in Vor-/Nachname teilen: „Müller, Anna“ oder „Anna Maria Müller“. */
export function splitName(full: string): { first_name: string; last_name: string } {
  const s = full.trim().replace(/\s+/g, " ");
  if (!s) return { first_name: "", last_name: "" };
  if (s.includes(",")) { const [l, f] = s.split(",", 2).map((x) => x.trim()); return { first_name: f ?? "", last_name: l }; }
  const parts = s.split(" ");
  if (parts.length === 1) return { first_name: parts[0], last_name: "" };
  return { first_name: parts.slice(0, -1).join(" "), last_name: parts[parts.length - 1] };
}
export function mapRow(row: string[], m: Partial<Record<ImportField, number>>): ImportedContact | null {
  const g = (f: ImportField) => (m[f] != null ? (row[m[f]!] ?? "").trim() : "");
  let first = g("first_name"), last = g("last_name");
  if (!first && !last && g("name")) ({ first_name: first, last_name: last } = splitName(g("name")));
  const c = { first_name: first, last_name: last, email: g("email").toLowerCase(), phone: g("phone"), company: g("company"), position: g("position") };
  if (!c.first_name && !c.last_name && !c.email) return null;
  if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) c.email = "";
  return c;
}
