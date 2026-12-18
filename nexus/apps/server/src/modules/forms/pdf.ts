/** Minimaler PDF-Schreiber (Helvetica, WinAnsi) für Belege im Kundenportal – ohne zusätzliche Pakete. */
import zlib from "node:zlib";

// Zeichenbreiten Helvetica / Helvetica-Bold für ASCII 32..126 (1/1000 em)
const W_REG = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015,
  667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333,
  556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const W_BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975,
  722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333,
  556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

const CP1252: Record<string, number> = { "−": 0x2d, "\u00a0": 32, "\u202f": 32, "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97 };
/** Zeichen → WinAnsi-Byte (unbekannte → „?“). */
function toByte(ch: string): number {
  const c = ch.codePointAt(0)!;
  if (c === 0x09) return 32;
  if (c >= 32 && c < 127) return c;
  if (c >= 0xa0 && c <= 0xff) return c;
  return CP1252[ch] ?? 63;
}
const BASE: Record<string, string> = { ä: "a", ö: "o", ü: "u", Ä: "A", Ö: "O", Ü: "U", é: "e", è: "e", á: "a", à: "a", ç: "c" };
export function textWidth(s: string, size: number, bold = false): number {
  const T = bold ? W_BOLD : W_REG;
  let w = 0;
  for (const ch of s) {
    const b = toByte(ch);
    if (b >= 32 && b < 127) w += T[b - 32];
    else if (ch === "€") w += 556;
    else if (ch === "ß") w += bold ? 611 : 611;
    else { const base = BASE[ch]; w += base ? T[base.charCodeAt(0) - 32] : 556; }
  }
  return (w * size) / 1000;
}
function pdfString(s: string): string {
  let out = "(";
  for (const ch of s) {
    const b = toByte(ch);
    if (b === 0x28 || b === 0x29 || b === 0x5c) out += "\\" + String.fromCharCode(b);
    else if (b < 32 || b > 126) out += "\\" + b.toString(8).padStart(3, "0");
    else out += String.fromCharCode(b);
  }
  return out + ")";
}
/** Bricht Text in Zeilen mit maximaler Breite um (berücksichtigt vorhandene Zeilenumbrüche). */
export function wrap(text: string, size: number, maxW: number, bold = false): string[] {
  const out: string[] = [];
  for (const para of String(text ?? "").replace(/\r/g, "").split("\n")) {
    if (!para.trim()) { out.push(""); continue; }
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      let w = word;
      while (textWidth(w, size, bold) > maxW && w.length > 1) { // sehr lange Wörter hart trennen
        let n = w.length - 1; while (n > 1 && textWidth(w.slice(0, n), size, bold) > maxW) n--;
        if (line) { out.push(line); line = ""; }
        out.push(w.slice(0, n)); w = w.slice(n);
      }
      const cand = line ? `${line} ${w}` : w;
      if (textWidth(cand, size, bold) <= maxW) line = cand; else { if (line) out.push(line); line = w; }
    }
    out.push(line);
  }
  return out;
}

export const PAGE = { w: 595.28, h: 841.89, m: 50 };
export type Align = "left" | "right";
interface Page { ops: string[] }

export class PdfDoc {
  pages: Page[] = [];
  cur!: Page;
  constructor(public title = "Dokument") { this.addPage(); }
  addPage() { this.cur = { ops: [] }; this.pages.push(this.cur); }
  text(x: number, y: number, s: string, o: { size?: number; bold?: boolean; align?: Align; gray?: number; color?: [number, number, number] } = {}) {
    if (!s) return;
    const size = o.size ?? 10;
    const w = o.align === "right" ? textWidth(s, size, o.bold) : 0;
    const col = o.color ? `${o.color.map((c) => c.toFixed(3)).join(" ")} rg` : `${(o.gray ?? 0).toFixed(2)} g`;
    this.cur.ops.push(`BT ${col} /${o.bold ? "F2" : "F1"} ${size} Tf ${(x - w).toFixed(2)} ${y.toFixed(2)} Td ${pdfString(s)} Tj ET`);
  }
  line(x1: number, y1: number, x2: number, y2: number, gray = 0.8, width = 0.6) {
    this.cur.ops.push(`${gray.toFixed(2)} G ${width} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  }
  rect(x: number, y: number, w: number, h: number, gray: number) {
    this.cur.ops.push(`${gray.toFixed(3)} g ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  }
  /** Fußzeile auf jeder Seite (nach dem Aufbau aufrufen). */
  footers(draw: (doc: PdfDoc, page: number, total: number) => void) {
    const keep = this.cur;
    this.pages.forEach((p, i) => { this.cur = p; draw(this, i + 1, this.pages.length); });
    this.cur = keep;
  }
  build(): Buffer {
    const chunks: Buffer[] = [];
    const offsets: number[] = [];
    let len = 0;
    const push = (b: Buffer | string) => { const buf = typeof b === "string" ? Buffer.from(b, "latin1") : b; chunks.push(buf); len += buf.length; };
    const obj = (n: number, body: Buffer | string) => { offsets[n] = len; push(`${n} 0 obj\n`); push(body); push("\nendobj\n"); };
    push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    const nPages = this.pages.length;
    // 1 Katalog, 2 Seitenbaum, 3/4 Schriften, 5 Info, dann je Seite (Seite, Inhalt)
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    const kids = this.pages.map((_, i) => `${6 + i * 2} 0 R`).join(" ");
    obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${nPages} >>`);
    obj(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    obj(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    obj(5, `<< /Title ${pdfString(this.title)} /Producer (Nexus) >>`);
    this.pages.forEach((p, i) => {
      const pageN = 6 + i * 2, contentN = pageN + 1;
      obj(pageN, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.w} ${PAGE.h}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentN} 0 R >>`);
      const z = zlib.deflateSync(Buffer.from(p.ops.join("\n"), "latin1"));
      offsets[contentN] = len;
      push(`${contentN} 0 obj\n<< /Length ${z.length} /Filter /FlateDecode >>\nstream\n`); push(z); push("\nendstream\nendobj\n");
    });
    const total = 6 + nPages * 2;
    const xref = len;
    push(`xref\n0 ${total}\n0000000000 65535 f \n`);
    for (let n = 1; n < total; n++) push(`${String(offsets[n]).padStart(10, "0")} 00000 n \n`);
    push(`trailer\n<< /Size ${total} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return Buffer.concat(chunks);
  }
}

// ------------------------------------------------------------------ Beleg
export interface PdfDocData {
  kind_label: string; number: string; status_label?: string; currency: string; issue_date?: string | null; due_date?: string | null; service_date?: string | null; customer_no?: string;
  subject?: string; intro_text?: string; outro_text?: string;
  recipient: { company?: string; name?: string; street?: string; zip?: string; city?: string; country?: string };
  seller: { company_name?: string; owner_name?: string; street?: string; zip?: string; city?: string; email?: string; phone?: string; website?: string; tax_number?: string; vat_id?: string; bank_name?: string; iban?: string; bic?: string; footer?: string };
  items: { title: string; description?: string; quantity: number; unit?: string; unit_price_cents: number; tax_rate: number; discount_percent?: number; net_cents: number }[];
  totals: { subtotal_cents: number; discount_cents: number; net_cents: number; tax_groups: { rate: number; net_cents: number; tax_cents: number }[]; tax_cents: number; gross_cents: number; tax_note?: string | null };
  paid_cents?: number; payment_info?: boolean;
}

const eur = (c: number, cur = "EUR") => new Intl.NumberFormat("de-DE", { style: "currency", currency: cur }).format(c / 100).replace(/ /g, " ");
const de = (d?: string | null) => (d ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : "");
const num = (n: number) => new Intl.NumberFormat("de-DE", { maximumFractionDigits: 3 }).format(n);

export function buildDocumentPdf(d: PdfDocData): Buffer {
  const { w, h, m } = PAGE;
  const doc = new PdfDoc(`${d.kind_label} ${d.number}`);
  const R = w - m;
  const S = d.seller;
  const sellerLine = [S.company_name, S.street, [S.zip, S.city].filter(Boolean).join(" ")].filter(Boolean).join(" · ");
  const header = () => {
    doc.text(m, h - 56, S.company_name || "", { size: 15, bold: true });
    doc.text(R, h - 52, [S.owner_name, S.email, S.phone].filter(Boolean).join("  ·  "), { size: 8.5, gray: 0.4, align: "right" });
    doc.line(m, h - 66, R, h - 66, 0.85);
  };
  header();
  // Anschrift
  let y = h - 112;
  doc.text(m, y + 14, sellerLine, { size: 7.5, gray: 0.45 });
  const rl = [d.recipient.company, d.recipient.name, d.recipient.street, [d.recipient.zip, d.recipient.city].filter(Boolean).join(" "), d.recipient.country && d.recipient.country !== "Deutschland" ? d.recipient.country : ""].filter(Boolean) as string[];
  rl.slice(0, 6).forEach((l, i) => doc.text(m, y - i * 13, l, { size: 10.5, bold: i === 0 }));
  // Eckdaten rechts
  const meta: [string, string][] = [[`${d.kind_label}-Nr.`, d.number], ["Datum", de(d.issue_date)], [d.kind_label === "Rechnung" ? "Fällig am" : "Gültig bis", de(d.due_date)], ["Leistungsdatum", de(d.service_date)], ["Kundennr.", d.customer_no ?? ""]].filter((x) => x[1]) as [string, string][];
  meta.forEach(([k, v], i) => { doc.text(R - 150, y - i * 13, k, { size: 9, gray: 0.4 }); doc.text(R, y - i * 13, v, { size: 9.5, bold: i === 0, align: "right" }); });
  y -= Math.max(rl.length, meta.length) * 13 + 34;
  doc.text(m, y, `${d.kind_label} ${d.number}`, { size: 16, bold: true });
  y -= 22;
  const para = (t: string | undefined, size = 10) => { for (const l of wrap(t ?? "", size, R - m)) { if (y < 90) { doc.addPage(); header(); y = h - 100; } if (l) doc.text(m, y, l, { size }); y -= size + 4; } };
  if (d.subject) { for (const l of wrap(d.subject, 11, R - m, true)) { doc.text(m, y, l, { size: 11, bold: true }); y -= 15; } y -= 2; }
  if (d.intro_text) { para(d.intro_text); y -= 6; }

  // Tabelle
  const cx = { pos: m, title: m + 28, qty: R - 190, unit: R - 168, price: R - 62, total: R };
  const head = () => {
    doc.rect(m, y - 5, R - m, 18, 0.94);
    doc.text(cx.pos + 3, y, "Pos.", { size: 8.5, bold: true, gray: 0.3 });    doc.text(cx.title, y, "Bezeichnung", { size: 8.5, bold: true, gray: 0.3 });
    doc.text(cx.qty, y, "Menge", { size: 8.5, bold: true, gray: 0.3, align: "right" });
    doc.text(cx.price, y, "Einzelpreis", { size: 8.5, bold: true, gray: 0.3, align: "right" });
    doc.text(cx.total, y, "Netto", { size: 8.5, bold: true, gray: 0.3, align: "right" });
    y -= 22;
  };
  head();
  d.items.forEach((it, i) => {
    const tl = wrap(it.title, 10, cx.qty - cx.title - 50, true);
    const dl = it.description ? wrap(it.description, 8.5, cx.qty - cx.title - 50) : [];
    const rows = tl.length + dl.length;
    if (y - rows * 12 < 110) { doc.addPage(); header(); y = h - 100; head(); }
    doc.text(cx.pos + 3, y, String(i + 1), { size: 9.5, gray: 0.4 });
    tl.forEach((l, k) => doc.text(cx.title, y - k * 12, l, { size: 10, bold: true }));
    dl.forEach((l, k) => doc.text(cx.title, y - (tl.length + k) * 12, l, { size: 8.5, gray: 0.35 }));
    doc.text(cx.qty, y, `${num(it.quantity)} ${it.unit ?? ""}`.trim(), { size: 9.5, align: "right" });
    doc.text(cx.price, y, eur(it.unit_price_cents, d.currency), { size: 9.5, align: "right" });
    doc.text(cx.total, y, eur(it.net_cents, d.currency), { size: 9.5, align: "right" });
    if (it.discount_percent) doc.text(cx.price, y - 12, `−${num(it.discount_percent)} %`, { size: 8, gray: 0.4, align: "right" });
    y -= Math.max(rows, it.discount_percent ? 2 : 1) * 12 + 6;
    doc.line(m, y + 7, R, y + 7, 0.9, 0.4);
  });
  // Summen
  if (y < 190) { doc.addPage(); header(); y = h - 100; }
  y -= 8;
  const sum = (k: string, v: string, bold = false, size = 10) => { doc.text(R - 170, y, k, { size, bold }); doc.text(R, y, v, { size, bold, align: "right" }); y -= size + 5; };
  const T = d.totals;
  if (T.discount_cents) { sum("Zwischensumme", eur(T.subtotal_cents, d.currency)); sum("Rabatt", "−" + eur(T.discount_cents, d.currency)); }
  sum("Nettobetrag", eur(T.net_cents, d.currency));
  for (const g of T.tax_groups) if (g.rate > 0 || T.tax_groups.length > 1) sum(`USt. ${g.rate} %`, eur(g.tax_cents, d.currency), false, 9.5);
  doc.line(R - 170, y + 8, R, y + 8, 0.5, 0.8); y -= 2;
  sum("Gesamtbetrag", eur(T.gross_cents, d.currency), true, 12);
  if (d.paid_cents) { sum("Bereits bezahlt", "−" + eur(d.paid_cents, d.currency), false, 9.5); sum("Offener Betrag", eur(T.gross_cents - d.paid_cents, d.currency), true, 10.5); }
  y -= 8;
  if (T.tax_note) { para(T.tax_note, 9); y -= 4; }
  if (d.outro_text) { para(d.outro_text); y -= 4; }
  if (d.payment_info && (S.iban || S.bank_name)) {
    para(["Bankverbindung", [S.bank_name, S.iban ? `IBAN ${S.iban}` : "", S.bic ? `BIC ${S.bic}` : ""].filter(Boolean).join("  ·  "), `Verwendungszweck: ${d.number}`].join("\n"), 9);
  }
  doc.footers((p, n, total) => {
    p.line(m, 52, R, 52, 0.85);
    const foot = S.footer?.trim() || [S.company_name, S.tax_number ? `Steuernr. ${S.tax_number}` : "", S.vat_id ? `USt-IdNr. ${S.vat_id}` : "", S.website].filter(Boolean).join("  ·  ");
    p.text(m, 38, wrap(foot, 7.5, R - m - 60)[0] ?? "", { size: 7.5, gray: 0.45 });
    p.text(R, 38, `Seite ${n} von ${total}`, { size: 7.5, gray: 0.45, align: "right" });
  });
  return doc.build();
}
