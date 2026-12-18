// A4-Seite im DIN-5008-Briefstil (Form B). Bewusst feste Papierfarben: das ist ein Druckdokument, kein UI-Element.
import { t as tr } from "../../i18n";
import { fileUrl } from "../../api";
import { calcDocument, lineNet } from "./calc";
import { eur, fmtDate, todayIso } from "../crm/shared";

export const KIND_TITLE: Record<string, string> = { quote: tr("crmPlus.angebot"), order_confirmation: tr("invoicesPaper.auftragsbestaetigung"), invoice: tr("invoicesDunning.rechnung"), credit_note: tr("invoicesPaper.gutschrift") };
/** Titel eines Dokuments: Storno-Gutschriften heißen „Stornorechnung“. */
export const titleOf = (doc: any) => (doc.kind === "credit_note" && /^Storno/i.test(doc.subject ?? "") ? tr("invoicesPaper.stornorechnung") : KIND_TITLE[doc.kind] ?? tr("chatutil.dokument"));

export interface PaperLayout { font?: "sans" | "serif" | "mono"; logo_align?: "left" | "right"; logo_height?: number; table_style?: "lines" | "zebra" | "minimal"; show_bank?: boolean; footer_columns?: string[]; header_text?: string; margin?: "compact" | "normal" | "wide"; title_size?: number }
const FONTS = { sans: "-apple-system, BlinkMacSystemFont, 'Inter', 'Helvetica Neue', Arial, sans-serif", serif: "Georgia, 'Times New Roman', serif", mono: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace" };

const addDays = (iso: string, n: number) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const qtyFmt = (q: number) => q.toLocaleString("de-DE", { maximumFractionDigits: 3 });

export function Paper({ doc, profile }: { doc: any; profile: any }) {
  const p = profile ?? {};
  const items = doc.items ?? [];
  const small = doc.status === "draft" ? !!p.small_business : !!doc.small_business;
  const totals = calcDocument({ items, discount_percent: doc.discount_percent, small_business: small, tax_mode: doc.tax_mode });
  const L: PaperLayout = p.layout ?? {};
  const alignRight = L.logo_align === "right" || !L.logo_align;
  const tableStyle = L.table_style ?? "lines";
  const padSide = L.margin === "compact" ? "15mm" : L.margin === "wide" ? "28mm" : "20mm";
  const issue = doc.issue_date || todayIso();
  const due = doc.due_date || (doc.kind === "quote" ? addDays(issue, p.quote_valid_days ?? 30) : doc.kind === "invoice" ? addDays(issue, p.payment_days ?? 14) : null);
  const r = doc.recipient ?? {};
  const accent = p.accent_color || "#0a84ff";
  const senderLine = [p.company_name, p.street, [p.zip, p.city].filter(Boolean).join(" ")].filter(Boolean).join(" · ");
  const hasLineDiscount = items.some((i: any) => Number(i.discount_percent) > 0);
  const service = doc.service_date && doc.service_end ? `${fmtDate(doc.service_date)} – ${fmtDate(doc.service_end)}` : doc.service_date ? fmtDate(doc.service_date) : null;
  const title = titleOf(doc);

  return (
    <div className="nx-paper" style={{
      width: "210mm", minHeight: "297mm", background: "#fff", color: "#1d1d1f", position: "relative", boxSizing: "border-box",
      fontFamily: FONTS[L.font ?? "sans"], fontSize: "9.5pt", lineHeight: 1.45,
      padding: `0 ${padSide} 34mm 25mm`,
    }}>
      {/* Falz- und Lochmarken */}
      {[105, 148.5, 210].map((t) => <div key={t} style={{ position: "absolute", left: "5mm", top: `${t}mm`, width: t === 148.5 ? "6mm" : "4mm", borderTop: "0.2mm solid #b8b8bd" }} />)}
      {doc.status === "draft" && <div style={{ position: "absolute", top: "120mm", left: 0, right: 0, textAlign: "center", fontSize: "70pt", fontWeight: 800, color: "rgba(0,0,0,.045)", transform: "rotate(-24deg)", pointerEvents: "none", letterSpacing: "4mm" }}>{tr("invoicesPaper.entwurf_2")}</div>}
      {doc.status === "canceled" && <div style={{ position: "absolute", top: "120mm", left: 0, right: 0, textAlign: "center", fontSize: "64pt", fontWeight: 800, color: "rgba(255,59,48,.10)", transform: "rotate(-24deg)", pointerEvents: "none", letterSpacing: "3mm" }}>{tr("invoicesPaper.storniert")}</div>}

      {/* Briefkopf */}
      <div style={{ height: "45mm", display: "flex", flexDirection: alignRight ? "row" : "row-reverse", alignItems: "flex-start", justifyContent: "space-between", paddingTop: "14mm", boxSizing: "border-box" }}>
        <div style={{ textAlign: alignRight ? "left" : "right" }}>
          <div style={{ fontSize: "15pt", fontWeight: 700, letterSpacing: "-0.02em", color: "#1d1d1f" }}>{p.company_name || tr("invoicesPaper.dein_firmenname")}</div>
          {(L.header_text || p.owner_name) && <div style={{ fontSize: "8.5pt", color: "#6e6e73", marginTop: "0.8mm" }}>{L.header_text || p.owner_name}</div>}
        </div>
        {p.logo_file_id ? <img src={fileUrl(p.logo_file_id)} alt="" style={{ maxHeight: `${Math.round(((L.logo_height ?? 68) / 96) * 25.4)}mm`, maxWidth: "55mm", objectFit: "contain" }} />
          : <div style={{ width: "11mm", height: "11mm", borderRadius: "3mm", background: `linear-gradient(135deg, ${accent}, ${accent}cc)`, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "14pt" }}>{(p.company_name || "N").slice(0, 1).toUpperCase()}</div>}
      </div>

      {/* Anschriftfeld (85 × 45 mm) + Infoblock */}
      <div style={{ position: "relative", height: "55mm" }}>
        <div style={{ position: "absolute", left: "-5mm", top: 0, width: "85mm", height: "45mm" }}>
          <div style={{ fontSize: "6.5pt", color: "#6e6e73", height: "5mm", paddingTop: "1mm", boxSizing: "border-box", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            <span style={{ borderBottom: "0.15mm solid #b8b8bd" }}>{senderLine || tr("invoicesPaper.absender")}</span>
          </div>
          <div style={{ paddingTop: "3mm", fontSize: "10pt", lineHeight: 1.4 }}>
            {r.company && <div>{r.company}</div>}
            {r.contact && r.contact !== r.company && <div>{r.company ? `z. Hd. ${r.contact}` : r.contact}</div>}
            {!r.company && !r.contact && r.name && <div>{r.name}</div>}
            {r.street && <div>{r.street}</div>}
            {(r.zip || r.city) && <div>{[r.zip, r.city].filter(Boolean).join(" ")}</div>}
            {r.country && <div style={{ textTransform: "uppercase" }}>{r.country}</div>}
            {!r.company && !r.contact && !r.name && <div style={{ color: "#aeaeb2" }}>{tr("invoicesPaper.empfaenger")}</div>}
          </div>
        </div>
        <div style={{ position: "absolute", left: "100mm", top: "5mm", width: "65mm", fontSize: "8.5pt" }}>
          <InfoLine label={doc.kind === "credit_note" ? (title === "Stornorechnung" ? "Storno-Nr." : "Gutschrift-Nr.") : doc.kind === "order_confirmation" ? "AB-Nr." : `${title}snr.`} value={doc.number || tr("invoicesPaper.entwurf")} strong />
          <InfoLine label={tr("calendarTimeView.datum")} value={fmtDate(issue)} />
          {doc.customer_no && <InfoLine label={tr("invoicesPaper.kundennr")} value={doc.customer_no} />}
          {doc.order_reference && <InfoLine label={tr("invoicesPaper.bestellnr")} value={doc.order_reference} />}
          {doc.buyer_reference && <InfoLine label="Leitweg-ID" value={doc.buyer_reference} />}
          {doc.kind === "invoice" && <InfoLine label={doc.service_end ? "Leistungszeitraum" : "Leistungsdatum"} value={service ?? fmtDate(issue)} />}
          {doc.kind === "quote" && due && <InfoLine label={tr("invoicesPaper.gueltig_bis")} value={fmtDate(due)} />}
          {doc.kind === "invoice" && due && <InfoLine label={tr("crmDetail.faellig_am")} value={fmtDate(due)} />}
          {r.vat_id && <InfoLine label="Ihre USt-IdNr." value={r.vat_id} />}
          {p.email && <div style={{ marginTop: "3mm", color: "#6e6e73" }}>{p.email}{p.phone ? <><br />{p.phone}</> : null}</div>}
        </div>
      </div>

      {/* Betreff + Text */}
      <div style={{ fontSize: `${(L.title_size ?? 18) * 0.7}pt`, fontWeight: 700, letterSpacing: "-0.01em", marginBottom: "5mm" }}>{doc.subject && doc.subject !== title ? doc.subject : `${title}${doc.number ? ` ${doc.number}` : ""}`}</div>
      {(doc.intro_text ?? "") && <div style={{ whiteSpace: "pre-wrap", marginBottom: "5mm" }}>{greeting(r)}<br /><br />{doc.intro_text}</div>}

      {/* Positionen */}
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "9pt" }}>
        <thead>
          <tr style={{ color: "#6e6e73", fontSize: "7.8pt", textAlign: "left" }}>
            {["Pos.", "Bezeichnung", "Menge", "Einzelpreis", ...(small ? [] : ["USt."]), "Gesamt"].map((h, i) => (
              <th key={h} style={{ padding: "1.6mm 1.5mm", fontWeight: 600, borderBottom: `0.5mm solid ${accent}`, textAlign: i >= 2 ? "right" : "left", width: i === 0 ? "9mm" : i === 1 ? undefined : i === 2 ? "21mm" : i === 3 ? "24mm" : i === 4 && !small ? "11mm" : "24mm" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((it: any, i: number) => {
            const ln = lineNet(it);
            return (
              <tr key={it.id ?? it._k ?? i} style={{ verticalAlign: "top", breakInside: "avoid", background: tableStyle === "zebra" && i % 2 === 1 ? "#f5f5f7" : undefined }}>
                <td style={{ padding: "2mm 1.5mm", borderBottom: tableStyle === "minimal" ? "none" : "0.2mm solid #e5e5ea", color: "#6e6e73" }}>{i + 1}</td>
                <td style={{ padding: "2mm 1.5mm", borderBottom: tableStyle === "minimal" ? "none" : "0.2mm solid #e5e5ea" }}>
                  <div style={{ fontWeight: 600 }}>{it.title || <span style={{ color: "#aeaeb2" }}>Position</span>}</div>
                  {it.description && <div style={{ color: "#6e6e73", whiteSpace: "pre-wrap", fontSize: "8.3pt", marginTop: "0.5mm" }}>{it.description}</div>}
                </td>
                <td style={{ padding: "2mm 1.5mm", borderBottom: tableStyle === "minimal" ? "none" : "0.2mm solid #e5e5ea", textAlign: "right", whiteSpace: "nowrap" }}>{qtyFmt(Number(it.quantity))} {it.unit}</td>
                <td style={{ padding: "2mm 1.5mm", borderBottom: tableStyle === "minimal" ? "none" : "0.2mm solid #e5e5ea", textAlign: "right", whiteSpace: "nowrap" }}>
                  {eur(it.unit_price_cents)}
                  {Number(it.discount_percent) > 0 && <div style={{ color: "#c2410c", fontSize: "7.8pt" }}>−{Number(it.discount_percent).toLocaleString("de-DE")} %</div>}
                </td>
                {!small && <td style={{ padding: "2mm 1.5mm", borderBottom: tableStyle === "minimal" ? "none" : "0.2mm solid #e5e5ea", textAlign: "right", color: "#6e6e73" }}>{it.tax_rate} %</td>}
                <td style={{ padding: "2mm 1.5mm", borderBottom: tableStyle === "minimal" ? "none" : "0.2mm solid #e5e5ea", textAlign: "right", whiteSpace: "nowrap", fontWeight: 500 }}>{eur(ln.net_cents)}</td>
              </tr>
            );
          })}
          {!items.length && <tr><td colSpan={6} style={{ padding: "6mm 1.5mm", color: "#aeaeb2", textAlign: "center", borderBottom: tableStyle === "minimal" ? "none" : "0.2mm solid #e5e5ea" }}>{tr("invoicesPaper.noch_keine_positionen")}</td></tr>}
        </tbody>
      </table>
      {hasLineDiscount && <div style={{ fontSize: "7.5pt", color: "#8e8e93", marginTop: "1mm" }}>{tr("invoicesPaper.gesamtpreise_verstehen_sich_nach_positionsrabatt")}</div>}

      {/* Summen */}
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "4mm", breakInside: "avoid" }}>
        <div style={{ width: "78mm", fontSize: "9pt" }}>
          {totals.discount_cents !== 0 && <>
            <SumLine label={tr("invoicesPaper.zwischensumme")} value={eur(totals.subtotal_cents)} />
            <SumLine label={`Rabatt ${Number(doc.discount_percent).toLocaleString("de-DE")} %`} value={`−${eur(totals.discount_cents)}`} />
          </>}
          <SumLine label={small ? tr("calendarTimeExtras.summe") : tr("invoicesPaper.summe_netto")} value={eur(totals.net_cents)} />
          {!small && totals.tax_groups.filter((g) => g.rate > 0).map((g) => <SumLine key={g.rate} label={`zzgl. ${g.rate} % USt. auf ${eur(g.net_cents)}`} value={eur(g.tax_cents)} muted />)}
          <div style={{ display: "flex", justifyContent: "space-between", padding: "2mm 0 1.5mm", marginTop: "1mm", borderTop: `0.5mm solid ${accent}`, fontWeight: 700, fontSize: "11pt" }}>
            <span>{doc.kind === "quote" ? tr("invoicesPaper.angebotssumme") : doc.kind === "order_confirmation" ? tr("invoicesPaper.auftragssumme") : tr("invoicesPaper.gesamtbetrag")}</span><span>{eur(totals.gross_cents)}</span>
          </div>
          {doc.kind === "invoice" && Number(doc.paid_cents) > 0 && doc.paid_cents < totals.gross_cents && <>
            <SumLine label={tr("invoicesPaper.bereits_bezahlt")} value={`−${eur(doc.paid_cents)}`} muted />
            <SumLine label={tr("invoicesPaper.offener_betrag")} value={eur(totals.gross_cents - doc.paid_cents)} />
          </>}
        </div>
      </div>
      {totals.tax_note && <div style={{ marginTop: "3mm", fontSize: "8.5pt" }}>{totals.tax_note}</div>}
      {!small && !doc.tax_mode?.replace("standard", "") && totals.tax_groups.some((g) => g.rate === 0 && g.net_cents !== 0) && <div style={{ marginTop: "2mm", fontSize: "8pt", color: "#6e6e73" }}>Positionen mit 0 % USt.: Bitte den Grund der Steuerbefreiung angeben (z. B. Reverse-Charge, § 13b UStG).</div>}

      <div style={{ marginTop: "6mm", whiteSpace: "pre-wrap", breakInside: "avoid" }}>
        {doc.kind === "invoice" && doc.status === "paid" && <div style={{ marginBottom: "3mm" }}>Den Rechnungsbetrag haben wir{doc.paid_at ? ` am ${fmtDate(doc.paid_at)}` : ""} dankend erhalten.</div>}
        {doc.kind === "invoice" && due && !["paid", "canceled"].includes(doc.status) && <div style={{ marginBottom: "3mm" }}>Bitte überweisen Sie den Betrag von <b>{eur(totals.gross_cents - Number(doc.paid_cents ?? 0))}</b> bis zum <b>{fmtDate(due)}</b> ohne Abzug{p.iban ? " auf das unten genannte Konto" : ""}.</div>}
        {doc.outro_text}
        <div style={{ marginTop: "5mm" }}>Mit freundlichen Grüßen<br />{p.owner_name || p.company_name}</div>
      </div>

      {/* Fußzeile: 3 Spalten */}
      <div style={{ position: "absolute", left: "25mm", right: "20mm", bottom: "10mm", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "5mm", fontSize: "6.8pt", lineHeight: 1.45, color: "#6e6e73", borderTop: "0.2mm solid #d2d2d7", paddingTop: "2.5mm" }}>
        <div>
          <b style={{ color: "#3a3a3c" }}>{p.company_name}</b><br />{p.street}<br />{[p.zip, p.city].filter(Boolean).join(" ")}
          {p.footer && <><br />{p.footer}</>}
          {L.footer_columns?.[0] && <div style={{ whiteSpace: "pre-wrap" }}>{L.footer_columns[0]}</div>}
        </div>
        <div>
          {p.phone && <>Tel. {p.phone}<br /></>}{p.email && <>{p.email}<br /></>}{p.website}
          {p.tax_number && <><br />Steuernr. {p.tax_number}</>}{p.vat_id && <><br />USt-IdNr. {p.vat_id}</>}
          {L.footer_columns?.[1] && <div style={{ whiteSpace: "pre-wrap" }}>{L.footer_columns[1]}</div>}
        </div>
        <div>
          {L.show_bank !== false && <>{p.bank_name && <>{p.bank_name}<br /></>}{p.iban && <>IBAN {p.iban.replace(/(.{4})/g, "$1 ").trim()}<br /></>}{p.bic && <>BIC {p.bic}</>}</>}
          {L.footer_columns?.[2] && <div style={{ whiteSpace: "pre-wrap" }}>{L.footer_columns[2]}</div>}
        </div>
      </div>
    </div>
  );
}

function greeting(r: any) {
  const n = r.contact || (!r.company ? r.name : "");
  return n ? `Guten Tag ${n},` : "Sehr geehrte Damen und Herren,";
}
function InfoLine({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <div style={{ display: "flex", gap: "2mm", padding: "0.35mm 0" }}><span style={{ width: "28mm", color: "#6e6e73", flexShrink: 0 }}>{label}</span><span style={{ fontWeight: strong ? 700 : 500 }}>{value}</span></div>;
}
function SumLine({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return <div style={{ display: "flex", justifyContent: "space-between", padding: "0.9mm 0", color: muted ? "#6e6e73" : undefined }}><span>{label}</span><span style={{ whiteSpace: "nowrap" }}>{value}</span></div>;
}

/** Verkleinerte Vorschau (feste Breite in px). */
export function ScaledPaper({ doc, profile, width }: { doc: any; profile: any; width: number }) {
  const scale = width / 793.7; // 210mm bei 96 dpi
  return (
    <div style={{ width, height: 1122.5 * scale, position: "relative" }} className="shrink-0">
      <div style={{ transform: `scale(${scale})`, transformOrigin: "top left", position: "absolute", left: 0, top: 0, borderRadius: 4 / scale, overflow: "hidden", boxShadow: "0 1px 2px rgb(0 0 0 / .12), 0 18px 50px -18px rgb(0 0 0 / .45)" }}>
        <Paper doc={doc} profile={profile} />
      </div>
    </div>
  );
}

/** Druckversion: nur die Seite wird gedruckt (lokales Print-CSS). */
export function PrintStyles() {
  return <style>{`
    @media screen { #nx-print-root { display: none; } }
    @media print {
      @page { size: A4; margin: 0; }
      html, body { background: #fff !important; }
      body > *:not(#nx-print-root) { display: none !important; }
      #nx-print-root { display: block !important; }
      #nx-print-root .nx-paper { box-shadow: none !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }`}</style>;
}
