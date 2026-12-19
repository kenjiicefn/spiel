/**
 * Reine Logik für CRM & Rechnungen „Plus“ (keine DB, kein I/O): Pipelines, Prognose, Vorlagen, Wiederholung,
 * Mahnwesen, USt-Auswertung, DATEV-Buchungsstapel, XRechnung (UBL), Duplikat-Erkennung.
 * Alle Formate sind „Export-Hilfen“ – nicht gegen offizielle Validatoren geprüft, keine Steuerberatung.
 */
import { calcDocument, roundDiv, type TaxGroup } from "./calc.js";

// ------------------------------------------------------------------ Pipelines & Prognose
export interface StageDef { key: string; label: string; probability: number; kind: "open" | "won" | "lost" }
export const DEFAULT_STAGES: StageDef[] = [
  { key: "lead", label: "Lead", probability: 10, kind: "open" },
  { key: "qualifiziert", label: "Qualifiziert", probability: 25, kind: "open" },
  { key: "angebot", label: "Angebot", probability: 50, kind: "open" },
  { key: "verhandlung", label: "Verhandlung", probability: 75, kind: "open" },
  { key: "gewonnen", label: "Gewonnen", probability: 100, kind: "won" },
  { key: "verloren", label: "Verloren", probability: 0, kind: "lost" },
];

export const slugKey = (s: string) =>
  s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30) || "phase";

/** Phasen prüfen/normalisieren: offene Phasen frei (mind. 1), „gewonnen“ und „verloren“ genau einmal am Ende (feste Schlüssel). */
export function normalizeStages(input: { key?: string; label: string; probability?: number }[]): StageDef[] {
  const open: StageDef[] = [];
  const used = new Set(["gewonnen", "verloren"]);
  for (const s of input) {
    if (s.key === "gewonnen" || s.key === "verloren") continue;
    const label = s.label.trim();
    if (!label) continue;
    let key = s.key && /^[a-z0-9-]{1,30}$/.test(s.key) ? s.key : slugKey(label);
    let n = 2; const base = key;
    while (used.has(key)) key = `${base}-${n++}`;
    used.add(key);
    open.push({ key, label, probability: Math.max(0, Math.min(99, Math.round(s.probability ?? 10))), kind: "open" });
  }
  if (!open.length) throw new Error("Mindestens eine offene Phase nötig");
  const won = input.find((s) => s.key === "gewonnen"), lost = input.find((s) => s.key === "verloren");
  return [...open, { key: "gewonnen", label: won?.label.trim() || "Gewonnen", probability: 100, kind: "won" }, { key: "verloren", label: lost?.label.trim() || "Verloren", probability: 0, kind: "lost" }];
}

export interface ForecastDeal { value_cents: number; probability: number; expected_close?: string | Date | null }
export interface ForecastRow { month: string; count: number; cents: number; weighted: number }
/** Gewichtete Prognose je Abschlussmonat (YYYY-MM); Deals ohne Termin unter „none“. Wert × Wahrscheinlichkeit, kaufmännisch gerundet. */
export function forecastByMonth(deals: ForecastDeal[]): ForecastRow[] {
  const map = new Map<string, ForecastRow>();
  for (const d of deals) {
    const m = d.expected_close ? (typeof d.expected_close === "string" ? d.expected_close : d.expected_close.toISOString()).slice(0, 7) : "none";
    const r = map.get(m) ?? { month: m, count: 0, cents: 0, weighted: 0 };
    r.count++; r.cents += Number(d.value_cents);
    r.weighted += Number(roundDiv(BigInt(Math.round(Number(d.value_cents))) * BigInt(Math.round(d.probability)), 100n));
    map.set(m, r);
  }
  return [...map.values()].sort((a, b) => (a.month === "none" ? 1 : b.month === "none" ? -1 : a.month.localeCompare(b.month)));
}

// ------------------------------------------------------------------ Vorlagen mit Platzhaltern
export const PLACEHOLDERS: { key: string; label: string }[] = [
  { key: "anrede", label: "Anrede (Sehr geehrte/r …)" }, { key: "kunde", label: "Kunde (Firma oder Name)" }, { key: "ansprechpartner", label: "Ansprechpartner" },
  { key: "vorname", label: "Vorname" }, { key: "nachname", label: "Nachname" }, { key: "firma", label: "Eigene Firma" }, { key: "absender", label: "Absender" },
  { key: "datum", label: "Heutiges Datum" }, { key: "rechnungsnummer", label: "Dokumentnummer" }, { key: "betrag", label: "Bruttobetrag" }, { key: "offen", label: "Offener Betrag" },
  { key: "faellig", label: "Fälligkeitsdatum" }, { key: "tage_ueberfaellig", label: "Tage überfällig" }, { key: "mahnstufe", label: "Mahnstufe" },
  { key: "gebuehr", label: "Mahngebühr" }, { key: "zinsen", label: "Verzugszinsen" }, { key: "gesamt", label: "Gesamtforderung" }, { key: "neue_frist", label: "Neue Zahlungsfrist" },
  { key: "iban", label: "IBAN" }, { key: "bic", label: "BIC" }, { key: "deal", label: "Deal-Titel" },
];
/** `{{platzhalter}}` ersetzen. Unbekannte/leere bleiben stehen und werden in `missing` gemeldet. */
export function renderTemplate(text: string, vars: Record<string, string | number | null | undefined>): { text: string; missing: string[] } {
  const missing = new Set<string>();
  const out = text.replace(/\{\{\s*([a-zA-Z_äöüÄÖÜ]+)\s*\}\}/g, (m, k: string) => {
    const v = vars[k.toLowerCase()];
    if (v === undefined || v === null || v === "") { missing.add(k.toLowerCase()); return m; }
    return String(v);
  });
  return { text: out, missing: [...missing] };
}
/** Briefanrede aus Kontaktname (ohne Geschlecht: neutral). */
export const salutation = (first: string, last: string) => (first || last ? `Guten Tag ${[first, last].filter(Boolean).join(" ")}` : "Guten Tag");

export const DEFAULT_TEMPLATES: { kind: "email" | "text" | "dunning"; key: string; name: string; subject: string; body: string }[] = [
  { kind: "dunning", key: "dunning_1", name: "Zahlungserinnerung", subject: "Zahlungserinnerung zu Rechnung {{rechnungsnummer}}",
    body: "{{anrede}},\n\nbei der Durchsicht unserer Buchhaltung ist uns aufgefallen, dass die Rechnung {{rechnungsnummer}} über {{betrag}} (fällig am {{faellig}}) noch nicht beglichen wurde. Vielleicht ist die Zahlung nur übersehen worden.\n\nBitte überweise den offenen Betrag von {{offen}} bis zum {{neue_frist}} auf das Konto {{iban}}. Hat sich deine Zahlung mit diesem Schreiben überschnitten, betrachte es bitte als gegenstandslos.\n\nViele Grüße\n{{absender}}\n{{firma}}" },
  { kind: "dunning", key: "dunning_2", name: "1. Mahnung", subject: "1. Mahnung zu Rechnung {{rechnungsnummer}}",
    body: "{{anrede}},\n\nleider konnten wir zu Rechnung {{rechnungsnummer}} (fällig am {{faellig}}, {{tage_ueberfaellig}} Tage überfällig) trotz Erinnerung keinen Zahlungseingang feststellen.\n\nOffener Betrag: {{offen}}\nMahngebühr: {{gebuehr}}\nVerzugszinsen: {{zinsen}}\nGesamtforderung: {{gesamt}}\n\nBitte zahle bis zum {{neue_frist}} auf das Konto {{iban}} ({{bic}}).\n\nMit freundlichen Grüßen\n{{absender}}\n{{firma}}" },
  { kind: "dunning", key: "dunning_3", name: "2. Mahnung (letzte Aufforderung)", subject: "2. Mahnung – letzte Zahlungsaufforderung zu {{rechnungsnummer}}",
    body: "{{anrede}},\n\ndie Rechnung {{rechnungsnummer}} ist trotz mehrfacher Aufforderung weiterhin offen ({{tage_ueberfaellig}} Tage überfällig).\n\nGesamtforderung inkl. Mahngebühr und Zinsen: {{gesamt}}\n\nWir bitten letztmalig um Zahlung bis zum {{neue_frist}}. Andernfalls behalten wir uns weitere rechtliche Schritte vor.\n\nMit freundlichen Grüßen\n{{absender}}\n{{firma}}" },
  { kind: "email", key: "", name: "Angebot versenden", subject: "Dein Angebot {{rechnungsnummer}}",
    body: "{{anrede}},\n\nvielen Dank für das Gespräch. Im Anhang findest du unser Angebot {{rechnungsnummer}} über {{betrag}}. Es ist bis {{faellig}} gültig.\n\nMelde dich gern, wenn du Fragen hast.\n\nViele Grüße\n{{absender}}\n{{firma}}" },
  { kind: "email", key: "", name: "Rechnung versenden", subject: "Rechnung {{rechnungsnummer}}",
    body: "{{anrede}},\n\nim Anhang findest du die Rechnung {{rechnungsnummer}} über {{betrag}}. Bitte überweise den Betrag bis zum {{faellig}} auf {{iban}}.\n\nVielen Dank für die Zusammenarbeit!\n{{absender}}\n{{firma}}" },
  { kind: "email", key: "", name: "Nachfassen nach Angebot", subject: "Kurze Rückfrage zu unserem Angebot",
    body: "{{anrede}},\n\nich wollte kurz nachfragen, ob du unser Angebot schon ansehen konntest und ob es noch offene Fragen gibt.\n\nViele Grüße\n{{absender}}" },
  { kind: "text", key: "", name: "Danke nach Termin", subject: "", body: "Danke für das Gespräch heute, {{vorname}}! Ich melde mich wie besprochen mit den nächsten Schritten. – {{absender}}" },
];

// ------------------------------------------------------------------ Datum & Wiederholung
export const parseIso = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return { y, m, d }; };
export const daysBetween = (fromIso: string, toIso: string) => {
  const a = parseIso(fromIso), b = parseIso(toIso);
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86400000);
};
/** Monate addieren; Tag bleibt erhalten, am Monatsende wird auf den letzten Tag gekürzt (31.01. + 1 Monat = 28.02.). */
export function addMonthsIso(iso: string, months: number): string {
  const { y, m, d } = parseIso(iso);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12), nm = total % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${ny}-${String(nm + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}
export type IntervalUnit = "week" | "month" | "quarter" | "year";
/** k-ter Termin (k = 0 → Startdatum). Rechnet immer vom Startdatum, damit der Tag nicht „driftet“. */
export function occurrence(start: string, unit: IntervalUnit, count: number, k: number): string {
  const n = count * k;
  if (unit === "week") { const { y, m, d } = parseIso(start); return new Date(Date.UTC(y, m - 1, d + 7 * n)).toISOString().slice(0, 10); }
  return addMonthsIso(start, unit === "month" ? n : unit === "quarter" ? 3 * n : 12 * n);
}
/** Alle fälligen Läufe (≤ heute), höchstens `max` auf einmal, ab Lauf Nr. `runCount`. Endet vor/an end_date. */
export function dueOccurrences(o: { start: string; unit: IntervalUnit; count: number; runCount: number; end?: string | null; today: string; max?: number }): string[] {
  const out: string[] = [];
  for (let k = o.runCount; out.length < (o.max ?? 12); k++) {
    const dt = occurrence(o.start, o.unit, o.count, k);
    if (dt > o.today || (o.end && dt > o.end)) break;
    out.push(dt);
  }
  return out;
}
export const INTERVAL_LABEL: Record<IntervalUnit, string> = { week: "Woche", month: "Monat", quarter: "Quartal", year: "Jahr" };

// ------------------------------------------------------------------ Mahnwesen
export interface DunningLevel { level: number; name: string; after_days: number; fee_cents: number; deadline_days: number }
export const DEFAULT_DUNNING: DunningLevel[] = [
  { level: 1, name: "Zahlungserinnerung", after_days: 1, fee_cents: 0, deadline_days: 7 },
  { level: 2, name: "1. Mahnung", after_days: 15, fee_cents: 500, deadline_days: 7 },
  { level: 3, name: "2. Mahnung", after_days: 29, fee_cents: 1000, deadline_days: 5 },
];
export function normalizeDunning(levels: any): DunningLevel[] {
  const arr = Array.isArray(levels) && levels.length ? levels : DEFAULT_DUNNING;
  return arr.slice(0, 6).map((l: any, i: number) => ({
    level: i + 1, name: String(l.name ?? `Stufe ${i + 1}`).slice(0, 60), after_days: Math.max(0, Math.round(Number(l.after_days) || 0)),
    fee_cents: Math.max(0, Math.round(Number(l.fee_cents) || 0)), deadline_days: Math.max(1, Math.round(Number(l.deadline_days) || 7)),
  }));
}
/** Nächste mögliche Mahnstufe: Stufe > bisher erreichte, deren Karenz (Tage nach Fälligkeit) erreicht ist. Null = nichts fällig. */
export function suggestDunning(levels: DunningLevel[], doc: { due_date?: string | null; dunning_level?: number }, today: string): { level: DunningLevel | null; days_overdue: number; next_in_days: number | null } {
  if (!doc.due_date) return { level: null, days_overdue: 0, next_in_days: null };
  const over = daysBetween(doc.due_date, today);
  const cur = doc.dunning_level ?? 0;
  const next = levels.find((l) => l.level > cur);
  if (!next || over < 0) return { level: null, days_overdue: Math.max(0, over), next_in_days: next ? Math.max(0, next.after_days - over) : null };
  return over >= next.after_days ? { level: next, days_overdue: over, next_in_days: 0 } : { level: null, days_overdue: over, next_in_days: next.after_days - over };
}
/** Einfache Verzugszinsen: Betrag × Satz p. a. × Tage / 365, kaufmännisch gerundet. Satz in Prozent (z. B. 9,12). */
export function interestCents(openCents: number, ratePercent: number, days: number): number {
  if (openCents <= 0 || ratePercent <= 0 || days <= 0) return 0;
  return Number(roundDiv(BigInt(Math.round(openCents)) * BigInt(Math.round(ratePercent * 100)) * BigInt(Math.round(days)), 36500n * 100n));
}

// ------------------------------------------------------------------ USt-Auswertung (Soll-Versteuerung nach Rechnungsdatum)
export interface VatDoc { kind: string; status: string; issue_date?: string | null; tax_breakdown: TaxGroup[]; tax_mode?: string; small_business?: boolean }
export interface VatRow { key: string; label: string; kz: string; rate: number; net_cents: number; tax_cents: number; count: number }
/** Gruppiert Umsätze nach Steuersatz/Art. Gutschriften/Stornos haben bereits negative Beträge und wirken mindernd. Entwürfe zählen nicht. */
export function vatReport(docs: VatDoc[]): { rows: VatRow[]; net_cents: number; tax_cents: number; gross_cents: number; doc_count: number } {
  const map = new Map<string, VatRow>();
  let docCount = 0;
  for (const d of docs) {
    if (d.status === "draft" || !["invoice", "credit_note"].includes(d.kind)) continue;
    docCount++;
    for (const g of d.tax_breakdown) {
      let key: string, label: string, kz: string;
      if (d.small_business) { key = "small"; label = "Kleinunternehmer (§ 19 UStG), ohne USt"; kz = "–"; }
      else if (d.tax_mode === "reverse_charge") { key = "rc"; label = "Reverse-Charge (§ 13b UStG)"; kz = "–"; }
      else if (d.tax_mode === "eu_delivery") { key = "eu"; label = "Steuerfreie innergemeinschaftliche Lieferungen"; kz = "41"; }
      else if (d.tax_mode === "export") { key = "export"; label = "Steuerfreie Ausfuhrlieferungen"; kz = "43"; }
      else if (g.rate === 19) { key = "r19"; label = "Umsätze 19 %"; kz = "81"; }
      else if (g.rate === 7) { key = "r7"; label = "Umsätze 7 %"; kz = "86"; }
      else { key = "r0"; label = "Umsätze 0 % / steuerfrei"; kz = "–"; }
      const r = map.get(key) ?? { key, label, kz, rate: g.rate, net_cents: 0, tax_cents: 0, count: 0 };
      r.net_cents += g.net_cents; r.tax_cents += g.tax_cents; r.count++;
      map.set(key, r);
    }
  }
  const order = ["r19", "r7", "r0", "eu", "export", "rc", "small"];
  const rows = [...map.values()].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  const net = rows.reduce((s, r) => s + r.net_cents, 0), tax = rows.reduce((s, r) => s + r.tax_cents, 0);
  return { rows, net_cents: net, tax_cents: tax, gross_cents: net + tax, doc_count: docCount };
}

// ------------------------------------------------------------------ DATEV-Buchungsstapel (Export-Hilfe)
export interface DatevConfig {
  skr: "03" | "04"; berater: number; mandant: number; fiscal_year_start: number; debitor_default: number; bank: number;
  erloes19: number; erloes7: number; erloes0: number; erloes_eu: number; erloes_export: number; erloes_rc: number; erloes_small: number; pad_to_account_length: number;
}
export const datevDefaults = (skr: "03" | "04" = "03"): DatevConfig => skr === "03"
  ? { skr, berater: 1001, mandant: 1, fiscal_year_start: 1, debitor_default: 10000, bank: 1200, erloes19: 8400, erloes7: 8300, erloes0: 8120, erloes_eu: 8125, erloes_export: 8120, erloes_rc: 8337, erloes_small: 8195, pad_to_account_length: 4 }
  : { skr, berater: 1001, mandant: 1, fiscal_year_start: 1, debitor_default: 10000, bank: 1800, erloes19: 4400, erloes7: 4300, erloes0: 4120, erloes_eu: 4125, erloes_export: 4120, erloes_rc: 4337, erloes_small: 4200, pad_to_account_length: 4 };
export const normalizeDatev = (raw: any): DatevConfig => {
  const base = datevDefaults(raw?.skr === "04" ? "04" : "03");
  const out: any = { ...base };
  for (const k of Object.keys(base)) if (k !== "skr" && raw && Number.isFinite(Number(raw[k])) && Number(raw[k]) >= 0) out[k] = Math.round(Number(raw[k]));
  return out;
};

export interface DatevDoc { kind: string; status: string; number: string | null; issue_date: string | null; customer_no: string; subject: string; recipient?: any; tax_breakdown: TaxGroup[]; tax_mode?: string; small_business?: boolean }
export interface DatevPayment { amount_cents: number; paid_on: string; kind?: string; doc_number: string | null; customer_no: string; recipient_name: string }
export interface DatevRow { amount: string; sh: "S" | "H"; konto: number; gegenkonto: number; date: string; beleg: string; text: string }
const de2 = (cents: number) => `${cents < 0 ? "-" : ""}${Math.floor(Math.abs(cents) / 100)},${String(Math.abs(cents) % 100).padStart(2, "0")}`;
export const ddmm = (iso: string) => iso.slice(8, 10) + iso.slice(5, 7);
const debitorOf = (customerNo: string, cfg: DatevConfig) => { const n = Number((customerNo.match(/\d+/) ?? [""])[0]); return n >= 10000 && n <= 69999 ? n : cfg.debitor_default; };
const clean = (s: string, n: number) => s.replace(/[;"\r\n]+/g, " ").trim().slice(0, n);

/** Je Beleg und Steuersatz eine Buchung: Debitor an Erlöskonto (brutto; USt über Automatikkonto). Gutschriften drehen S/H. */
export function datevRows(docs: DatevDoc[], payments: DatevPayment[], cfg: DatevConfig): DatevRow[] {
  const rows: DatevRow[] = [];
  for (const d of docs) {
    if (d.status === "draft" || !d.number || !d.issue_date || !["invoice", "credit_note"].includes(d.kind)) continue;
    const who = clean(d.recipient?.company || d.recipient?.name || "", 30);
    for (const g of d.tax_breakdown) {
      const gross = g.net_cents + g.tax_cents;
      if (gross === 0) continue;
      const gegen = d.small_business ? cfg.erloes_small : d.tax_mode === "eu_delivery" ? cfg.erloes_eu : d.tax_mode === "export" ? cfg.erloes_export : d.tax_mode === "reverse_charge" ? cfg.erloes_rc
        : g.rate === 19 ? cfg.erloes19 : g.rate === 7 ? cfg.erloes7 : cfg.erloes0;
      rows.push({ amount: de2(Math.abs(gross)), sh: gross < 0 ? "H" : "S", konto: debitorOf(d.customer_no, cfg), gegenkonto: gegen, date: d.issue_date, beleg: d.number, text: clean(`${d.number} ${who}`, 60) });
    }
  }
  for (const p of payments) {
    if (p.kind === "credit" || p.amount_cents === 0) continue;   // Gutschrift-Verrechnung ist bereits als Beleg gebucht
    rows.push({ amount: de2(Math.abs(p.amount_cents)), sh: p.amount_cents > 0 ? "S" : "H", konto: cfg.bank, gegenkonto: debitorOf(p.customer_no, cfg), date: p.paid_on, beleg: p.doc_number ?? "", text: clean(`Zahlung ${p.doc_number ?? ""} ${p.recipient_name}`, 60) });
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}
/** EXTF-Kopfzeile + Spaltenüberschriften + Buchungen. Latin-1/UTF-8-Problematik: Datei wird UTF-8 geliefert, bei Import ggf. Zeichensatz einstellen. */
export function datevCsv(rows: DatevRow[], cfg: DatevConfig, o: { from: string; to: string; now?: Date; label?: string }): string {
  const ts = (o.now ?? new Date()).toISOString().replace(/[-:T]/g, "").slice(0, 14) + "000";
  const year = o.from.slice(0, 4);
  const fy = `${year}${String(cfg.fiscal_year_start).padStart(2, "0")}01`;
  const head = ["EXTF", 700, 21, "Buchungsstapel", 12, ts, "", "NX", "", "", cfg.berater, cfg.mandant, fy, cfg.pad_to_account_length, o.from.replace(/-/g, ""), o.to.replace(/-/g, ""), `"${(o.label ?? "Nexus Export").replace(/"/g, "")}"`, "", 1, 0, 0, "EUR", "", "", "", "", "", "", ""]
    .map((v, i) => (i === 0 || i === 3 || i === 7 ? `"${v}"` : String(v))).join(";");
  const cols = ["Umsatz (ohne Soll/Haben-Kz)", "Soll/Haben-Kennzeichen", "WKZ Umsatz", "Kurs", "Basis-Umsatz", "WKZ Basis-Umsatz", "Konto", "Gegenkonto (ohne BU-Schlüssel)", "BU-Schlüssel", "Belegdatum", "Belegfeld 1", "Belegfeld 2", "Skonto", "Buchungstext"].join(";");
  const body = rows.map((r) => [r.amount, r.sh, "EUR", "", "", "", r.konto, r.gegenkonto, "", ddmm(r.date), `"${r.beleg}"`, "", "", `"${r.text}"`].join(";"));
  return "﻿" + [head, cols, ...body].join("\r\n") + "\r\n";
}

// ------------------------------------------------------------------ XRechnung (UBL 2.1) – Export-Hilfe
export interface XrIssue { level: "error" | "warn" | "info"; field: string; text: string }
export const xmlEsc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const amt = (cents: number) => `${cents < 0 ? "-" : ""}${Math.floor(Math.abs(cents) / 100)}.${String(Math.abs(cents) % 100).padStart(2, "0")}`;
/** Menge mit bis zu 3 Nachkommastellen (ohne überflüssige Nullen). */
export const qtyStr = (q: number) => String(Math.round(q * 1000) / 1000);
const UNIT_CODES: Record<string, string> = { "stk": "C62", "stk.": "C62", "stück": "C62", "std": "HUR", "std.": "HUR", "h": "HUR", "stunde": "HUR", "stunden": "HUR", "tag": "DAY", "tage": "DAY", "t": "DAY", "monat": "MON", "mon": "MON",
  "jahr": "ANN", "woche": "WEE", "kg": "KGM", "g": "GRM", "m": "MTR", "km": "KMT", "m²": "MTK", "qm": "MTK", "m2": "MTK", "l": "LTR", "pauschal": "C62", "psch.": "C62", "pausch.": "C62", "set": "SET", "paar": "PR", "karton": "CT" };
export const unitCode = (u: string) => UNIT_CODES[u.trim().toLowerCase()] ?? "C62";

/** IBAN-Prüfsumme (ISO 7064 mod 97). */
export function ibanValid(iban: string): boolean {
  const s = iban.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
  const r = s.slice(4) + s.slice(0, 4);
  let rem = 0;
  for (const ch of r) { const v = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55); for (const c of v) rem = (rem * 10 + Number(c)) % 97; }
  return rem === 1;
}
const COUNTRY: Record<string, string> = { "": "DE", deutschland: "DE", germany: "DE", österreich: "AT", austria: "AT", schweiz: "CH", switzerland: "CH", frankreich: "FR", france: "FR", italien: "IT", italy: "IT",
  spanien: "ES", spain: "ES", niederlande: "NL", netherlands: "NL", belgien: "BE", belgium: "BE", polen: "PL", poland: "PL", luxemburg: "LU", dänemark: "DK", denmark: "DK", tschechien: "CZ", schweden: "SE", usa: "US", "vereinigtes königreich": "GB", uk: "GB" };
export const countryCode = (c: string) => (/^[A-Za-z]{2}$/.test(c.trim()) ? c.trim().toUpperCase() : COUNTRY[c.trim().toLowerCase()] ?? "");

export interface XrInput {
  kind: string; number: string | null; issue_date: string | null; due_date: string | null; service_date: string | null; service_end: string | null; currency: string;
  subject: string; intro_text?: string; outro_text?: string; buyer_reference: string; order_reference: string; tax_mode: string; small_business: boolean; discount_percent: number;
  recipient: { name?: string; company?: string; contact?: string; street?: string; zip?: string; city?: string; country?: string; email?: string; vat_id?: string };
  items: { title: string; description?: string; quantity: number; unit: string; unit_price_cents: number; tax_rate: number; discount_percent: number }[];
  seller: { company_name: string; owner_name: string; street: string; zip: string; city: string; country: string; email: string; phone: string; tax_number: string; vat_id: string; bank_name: string; iban: string; bic: string; payment_days?: number };
  original_number?: string | null;
}

function taxCat(rate: number, o: { small: boolean; mode: string }) {
  if (o.small) return { id: "E", percent: 0, reason: "Kleinunternehmer gemäß § 19 UStG" };
  if (o.mode === "reverse_charge") return { id: "AE", percent: 0, reason: "Steuerschuldnerschaft des Leistungsempfängers (§ 13b UStG)" };
  if (o.mode === "eu_delivery") return { id: "K", percent: 0, reason: "Steuerfreie innergemeinschaftliche Lieferung" };
  if (o.mode === "export") return { id: "G", percent: 0, reason: "Steuerfreie Ausfuhrlieferung" };
  return rate > 0 ? { id: "S", percent: rate, reason: "" } : { id: "Z", percent: 0, reason: "" };
}

export function validateXr(i: XrInput): XrIssue[] {
  const out: XrIssue[] = [];
  const e = (field: string, text: string) => out.push({ level: "error", field, text });
  const w = (field: string, text: string) => out.push({ level: "warn", field, text });
  const s = i.seller, r = i.recipient;
  if (!i.number) e("Nummer", "Das Dokument hat noch keine Nummer – erst finalisieren.");
  if (!i.issue_date) e("Rechnungsdatum", "Rechnungsdatum fehlt.");
  if (!s.company_name) e("Verkäufer", "Firmenname im Profil fehlt (BT-27).");
  if (!s.street || !s.zip || !s.city) e("Verkäufer-Adresse", "Straße, PLZ und Ort im Profil fehlen (BT-35/37/38).");
  if (!countryCode(s.country)) e("Verkäufer-Land", `Land „${s.country}“ nicht als ISO-Code erkannt – bitte zweistelligen Code (z. B. DE) im Profil eintragen.`);
  if (!s.owner_name) e("Verkäufer-Kontakt", "Ansprechpartner im Profil fehlt (BT-41, XRechnung Pflicht).");
  if (!s.phone) e("Verkäufer-Telefon", "Telefon im Profil fehlt (BT-42, XRechnung Pflicht).");
  if (!s.email) e("Verkäufer-E-Mail", "E-Mail im Profil fehlt (BT-43, XRechnung Pflicht).");
  if (!s.vat_id && !s.tax_number) e("Steuer-ID", "USt-IdNr. oder Steuernummer im Profil fehlt (BT-31/32).");
  if (!i.buyer_reference) e("Leitweg-ID", "Käuferreferenz (Leitweg-ID, BT-10) fehlt – für Behörden Pflicht, bei Unternehmen ersatzweise z. B. Bestellnummer eintragen.");
  if (!(r.company || r.name)) e("Käufer", "Empfängername fehlt (BT-44).");
  if (!r.street || !r.zip || !r.city) e("Käufer-Adresse", "Straße, PLZ und Ort des Empfängers fehlen (BT-50/52/53).");
  if (!countryCode(r.country ?? "")) e("Käufer-Land", `Land „${r.country}“ nicht erkannt – ISO-Code nötig.`);
  if (!r.email) w("Käufer-E-Mail", "E-Mail des Empfängers fehlt (BT-49 Endpunkt-ID) – wird als Platzhalter nicht ausgegeben; Validatoren melden das als Fehler.");
  if (!s.iban) e("IBAN", "IBAN im Profil fehlt (BT-84).");
  else if (!ibanValid(s.iban)) e("IBAN", "IBAN ist ungültig (Prüfsumme).");
  if (i.kind === "invoice" && !i.due_date) w("Fälligkeit", "Kein Fälligkeitsdatum (BT-9) – Zahlungsbedingungen angeben.");
  if (!i.items.length) e("Positionen", "Keine Positionen.");
  if (i.tax_mode === "reverse_charge" || i.tax_mode === "eu_delivery") { if (!r.vat_id) e("USt-IdNr. Käufer", "Bei Reverse-Charge/EU-Lieferung ist die USt-IdNr. des Käufers Pflicht (BT-48)."); }
  if (!s.vat_id && i.tax_mode !== "standard") e("USt-IdNr. Verkäufer", "Für diese Steuerart ist die USt-IdNr. des Verkäufers nötig (BT-31).");
  if (i.currency !== "EUR") w("Währung", "Nur EUR getestet.");
  if (i.kind === "credit_note") out.push({ level: "info", field: "Gutschrift", text: "Gutschrift wird als Dokumenttyp 381 mit positiven Beträgen ausgegeben (Vorzeichen umgekehrt)." });
  out.push({ level: "info", field: "Hinweis", text: "Export-Hilfe: nicht gegen den offiziellen KoSIT-Validator geprüft. Vor Versand an Behörden bitte mit einem Validator (z. B. KoSIT, Ihre Buchhaltungssoftware) prüfen. Keine Steuerberatung." });
  return out;
}

/** UBL-2.1-Rechnung nach XRechnung-3.0-Kennung. Gutschriften: Typ 381, Beträge positiv. */
export function buildXRechnungUbl(i: XrInput): { xml: string; issues: XrIssue[] } {
  const issues = validateXr(i);
  const credit = i.kind === "credit_note";
  const sign = credit ? -1 : 1;
  const calc = calcDocument({ items: i.items, discount_percent: i.discount_percent, small_business: i.small_business, tax_mode: i.tax_mode });
  const cur = i.currency || "EUR";
  const money = (tag: string, cents: number, extra = "") => `<cbc:${tag} currencyID="${cur}"${extra}>${amt(cents * sign)}</cbc:${tag}>`;
  const s = i.seller, r = i.recipient;
  const sName = xmlEsc(s.company_name), bName = xmlEsc(r.company || r.name || "");
  const party = (o: { name: string; street?: string; zip?: string; city?: string; country: string; email?: string; vat?: string; tax?: string; legal: string; contact?: { name: string; tel: string; mail: string } }) => `
    <cac:Party>${o.email ? `\n      <cbc:EndpointID schemeID="EM">${xmlEsc(o.email)}</cbc:EndpointID>` : ""}
      <cac:PartyName><cbc:Name>${o.name}</cbc:Name></cac:PartyName>
      <cac:PostalAddress>
        <cbc:StreetName>${xmlEsc(o.street)}</cbc:StreetName>
        <cbc:CityName>${xmlEsc(o.city)}</cbc:CityName>
        <cbc:PostalZone>${xmlEsc(o.zip)}</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>${xmlEsc(o.country)}</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>${o.vat ? `
      <cac:PartyTaxScheme><cbc:CompanyID>${xmlEsc(o.vat)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ""}${o.tax ? `
      <cac:PartyTaxScheme><cbc:CompanyID>${xmlEsc(o.tax)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>FC</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ""}
      <cac:PartyLegalEntity><cbc:RegistrationName>${o.legal}</cbc:RegistrationName></cac:PartyLegalEntity>${o.contact ? `
      <cac:Contact><cbc:Name>${xmlEsc(o.contact.name)}</cbc:Name><cbc:Telephone>${xmlEsc(o.contact.tel)}</cbc:Telephone><cbc:ElectronicMail>${xmlEsc(o.contact.mail)}</cbc:ElectronicMail></cac:Contact>` : ""}
    </cac:Party>`;
  const note = [calc.tax_note, i.outro_text].filter(Boolean).join("\n");
  const cats = calc.tax_groups.map((g) => ({ ...g, cat: taxCat(g.rate, { small: i.small_business, mode: i.tax_mode }) }));
  const catOfRate = (rate: number) => taxCat(rate, { small: i.small_business, mode: i.tax_mode });
  const effRate = (rate: number) => (i.small_business || i.tax_mode !== "standard" ? 0 : rate);
  const catXml = (rate: number) => { const c = catOfRate(effRate(rate)); return `<cac:TaxCategory><cbc:ID>${c.id}</cbc:ID><cbc:Percent>${c.percent}</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory>`; };
  const lines = i.items.map((it, idx) => {
    const ln = calc.lines[idx];
    return `
  <cac:InvoiceLine>
    <cbc:ID>${idx + 1}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="${unitCode(it.unit)}">${qtyStr(Number(it.quantity) * sign)}</cbc:InvoicedQuantity>
    ${money("LineExtensionAmount", ln.net_cents)}${ln.discount_cents ? `
    <cac:AllowanceCharge><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:AllowanceChargeReason>Rabatt</cbc:AllowanceChargeReason>${money("Amount", ln.discount_cents)}${money("BaseAmount", ln.gross_list_cents)}</cac:AllowanceCharge>` : ""}
    <cac:Item>${it.description ? `<cbc:Description>${xmlEsc(it.description)}</cbc:Description>` : ""}<cbc:Name>${xmlEsc(it.title || "Position")}</cbc:Name>
      <cac:ClassifiedTaxCategory><cbc:ID>${catOfRate(effRate(it.tax_rate)).id}</cbc:ID><cbc:Percent>${catOfRate(effRate(it.tax_rate)).percent}</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="${cur}">${amt(Math.abs(it.unit_price_cents))}</cbc:PriceAmount></cac:Price>
  </cac:InvoiceLine>`;
  }).join("");
  // Belegrabatt je Steuergruppe als Nachlass auf Dokumentebene
  const docAllow = calc.discount_cents ? (() => {
    const byRate = new Map<number, number>();
    i.items.forEach((it, idx) => byRate.set(effRate(it.tax_rate), (byRate.get(effRate(it.tax_rate)) ?? 0) + calc.lines[idx].net_cents));
    return [...byRate.entries()].map(([rate, base]) => {
      const g = calc.tax_groups.find((x) => x.rate === rate)!;
      return `
  <cac:AllowanceCharge><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:AllowanceChargeReason>Rabatt</cbc:AllowanceChargeReason>${money("Amount", base - g.net_cents)}${money("BaseAmount", base)}${catXml(rate)}</cac:AllowanceCharge>`;
    }).join("");
  })() : "";
  const allowTotal = calc.discount_cents;
  const lineTotal = calc.subtotal_cents;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Export-Hilfe: nicht gegen den offiziellen KoSIT-Validator geprüft -->
<ubl:Invoice xmlns:ubl="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poid:billing:01:1.0</cbc:ProfileID>
  <cbc:ID>${xmlEsc(i.number ?? "ENTWURF")}</cbc:ID>
  <cbc:IssueDate>${i.issue_date ?? ""}</cbc:IssueDate>${i.due_date && !credit ? `
  <cbc:DueDate>${i.due_date}</cbc:DueDate>` : ""}
  <cbc:InvoiceTypeCode>${credit ? "381" : "380"}</cbc:InvoiceTypeCode>${note ? `
  <cbc:Note>${xmlEsc(note)}</cbc:Note>` : ""}
  <cbc:DocumentCurrencyCode>${cur}</cbc:DocumentCurrencyCode>
  <cbc:BuyerReference>${xmlEsc(i.buyer_reference)}</cbc:BuyerReference>${i.service_date ? `
  <cac:InvoicePeriod><cbc:StartDate>${i.service_date}</cbc:StartDate><cbc:EndDate>${i.service_end || i.service_date}</cbc:EndDate></cac:InvoicePeriod>` : ""}${i.order_reference ? `
  <cac:OrderReference><cbc:ID>${xmlEsc(i.order_reference)}</cbc:ID></cac:OrderReference>` : ""}${credit && i.original_number ? `
  <cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>${xmlEsc(i.original_number)}</cbc:ID></cac:InvoiceDocumentReference></cac:BillingReference>` : ""}
  <cac:AccountingSupplierParty>${party({ name: sName, street: s.street, zip: s.zip, city: s.city, country: countryCode(s.country) || "DE", email: s.email, vat: s.vat_id, tax: s.vat_id ? "" : s.tax_number, legal: sName, contact: { name: s.owner_name, tel: s.phone, mail: s.email } })}
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>${party({ name: bName, street: r.street, zip: r.zip, city: r.city, country: countryCode(r.country ?? "") || "DE", email: r.email, vat: r.vat_id, legal: bName })}
  </cac:AccountingCustomerParty>
  <cac:PaymentMeans><cbc:PaymentMeansCode>58</cbc:PaymentMeansCode><cac:PayeeFinancialAccount><cbc:ID>${xmlEsc(s.iban.replace(/\s+/g, ""))}</cbc:ID>${s.bank_name ? `<cbc:Name>${xmlEsc(s.bank_name)}</cbc:Name>` : ""}${s.bic ? `<cac:FinancialInstitutionBranch><cbc:ID>${xmlEsc(s.bic)}</cbc:ID></cac:FinancialInstitutionBranch>` : ""}</cac:PayeeFinancialAccount></cac:PaymentMeans>${i.due_date && !credit ? `
  <cac:PaymentTerms><cbc:Note>Zahlbar bis ${i.due_date.split("-").reverse().join(".")} ohne Abzug.</cbc:Note></cac:PaymentTerms>` : ""}${docAllow}
  <cac:TaxTotal>${money("TaxAmount", calc.tax_cents)}${cats.map((g) => `
    <cac:TaxSubtotal>${money("TaxableAmount", g.net_cents)}${money("TaxAmount", g.tax_cents)}<cac:TaxCategory><cbc:ID>${g.cat.id}</cbc:ID><cbc:Percent>${g.cat.percent}</cbc:Percent>${g.cat.reason ? `<cbc:TaxExemptionReason>${xmlEsc(g.cat.reason)}</cbc:TaxExemptionReason>` : ""}<cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal>`).join("")}
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    ${money("LineExtensionAmount", lineTotal)}
    ${money("TaxExclusiveAmount", calc.net_cents)}
    ${money("TaxInclusiveAmount", calc.gross_cents)}${allowTotal ? `
    ${money("AllowanceTotalAmount", allowTotal)}` : ""}
    ${money("PayableAmount", calc.gross_cents)}
  </cac:LegalMonetaryTotal>${lines}
</ubl:Invoice>
`;
  return { xml, issues };
}

// ------------------------------------------------------------------ Duplikate
export const LEGAL_FORMS = /\b(gmbh\s*&\s*co\.?\s*kg|gmbh|ug\s*\(haftungsbeschränkt\)|ug|ag|kg|ohg|gbr|e\.?\s?k\.?|ek|mbh|se|ltd|inc|llc|co|und|and)\b/gi;
export function normName(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss").replace(/&/g, " ").replace(LEGAL_FORMS, " ").replace(/[^a-z0-9]+/g, "");
}
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
export const similarity = (a: string, b: string) => (a || b ? 1 - levenshtein(a, b) / Math.max(a.length, b.length) : 0);
export const digitsOnly = (s: string) => s.replace(/\D+/g, "");
const domainOf = (w: string) => w.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];

export interface DupGroup { ids: string[]; reasons: string[] }
class UF { p = new Map<string, string>(); find(x: string): string { const p = this.p.get(x) ?? x; if (p === x) return x; const r = this.find(p); this.p.set(x, r); return r; } union(a: string, b: string) { this.p.set(this.find(a), this.find(b)); } }
function cluster(ids: string[], pairs: [string, string, string][]): DupGroup[] {
  const uf = new UF();
  for (const [a, b] of pairs) uf.union(a, b);
  const groups = new Map<string, { ids: Set<string>; reasons: Set<string> }>();
  for (const [a, b, why] of pairs) { const g = groups.get(uf.find(a)) ?? { ids: new Set(), reasons: new Set() }; g.ids.add(a); g.ids.add(b); g.reasons.add(why); groups.set(uf.find(a), g); }
  void ids;
  return [...groups.values()].map((g) => ({ ids: [...g.ids], reasons: [...g.reasons] }));
}
export function companyDuplicates(list: { id: string; name: string; vat_id?: string; website?: string; email?: string }[]): DupGroup[] {
  const pairs: [string, string, string][] = [];
  const by = (key: (c: any) => string, why: string) => {
    const m = new Map<string, string[]>();
    for (const c of list) { const k = key(c); if (k) m.set(k, [...(m.get(k) ?? []), c.id]); }
    for (const ids of m.values()) for (let i = 1; i < ids.length; i++) pairs.push([ids[0], ids[i], why]);
  };
  by((c) => normName(c.name), "gleicher Name");
  by((c) => (c.vat_id ?? "").replace(/\s+/g, "").toUpperCase(), "gleiche USt-IdNr.");
  by((c) => domainOf(c.website ?? ""), "gleiche Website");
  const buckets = new Map<string, { id: string; n: string }[]>();
  for (const c of list) { const n = normName(c.name); if (n.length < 5) continue; const k = n.slice(0, 3); buckets.set(k, [...(buckets.get(k) ?? []), { id: c.id, n }]); }
  for (const arr of buckets.values()) for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
    if (arr[i].n !== arr[j].n && Math.abs(arr[i].n.length - arr[j].n.length) <= 3 && similarity(arr[i].n, arr[j].n) >= 0.86) pairs.push([arr[i].id, arr[j].id, "sehr ähnlicher Name"]);
  }
  return cluster(list.map((c) => c.id), pairs);
}
export function contactDuplicates(list: { id: string; first_name: string; last_name: string; email: string; phone: string; company_id: string | null }[]): DupGroup[] {
  const pairs: [string, string, string][] = [];
  const by = (key: (c: any) => string, why: string) => {
    const m = new Map<string, string[]>();
    for (const c of list) { const k = key(c); if (k) m.set(k, [...(m.get(k) ?? []), c.id]); }
    for (const ids of m.values()) for (let i = 1; i < ids.length; i++) pairs.push([ids[0], ids[i], why]);
  };
  by((c) => c.email.trim().toLowerCase(), "gleiche E-Mail");
  by((c) => { const d = digitsOnly(c.phone); return d.length >= 7 ? d.slice(-8) : ""; }, "gleiche Telefonnummer");
  by((c) => { const n = normName(`${c.first_name}${c.last_name}`); return n.length >= 4 ? `${n}|${c.company_id ?? ""}` : ""; }, "gleicher Name und Firma");
  return cluster(list.map((c) => c.id), pairs);
}
