import { describe, expect, it } from "vitest";
import { calcDocument, formatDocNumber } from "../src/modules/crm/calc.js";
import {
  normalizeStages, forecastByMonth, renderTemplate, addMonthsIso, occurrence, dueOccurrences, daysBetween, suggestDunning, interestCents, DEFAULT_DUNNING, normalizeDunning,
  vatReport, datevRows, datevCsv, datevDefaults, buildXRechnungUbl, ibanValid, unitCode, countryCode, normName, companyDuplicates, contactDuplicates, ddmm, type XrInput,
} from "../src/modules/crm/plus.js";

describe("Nummernkreise", () => {
  it("Standard mit Jahr", () => expect(formatDocNumber("RE-", 2026, 7)).toBe("RE-2026-0007"));
  it("ohne Jahr, 6 Stellen", () => expect(formatDocNumber("R", 2026, 42, { digits: 6, withYear: false })).toBe("R000042"));
});

describe("Steuermodus", () => {
  const items = [{ quantity: 10, unit_price_cents: 8500, tax_rate: 19 }];
  it("Reverse-Charge: keine USt, Hinweis", () => {
    const c = calcDocument({ items, tax_mode: "reverse_charge" });
    expect(c.tax_cents).toBe(0); expect(c.gross_cents).toBe(85000); expect(c.tax_note).toMatch(/13b/);
  });
  it("Standard: 19 % von 850 € = 161,50 €", () => expect(calcDocument({ items }).tax_cents).toBe(16150));
});

describe("Pipelines & Prognose", () => {
  it("normalisiert Phasen, feste Gewonnen/Verloren am Ende", () => {
    const s = normalizeStages([{ label: "Erstgespräch", probability: 20 }, { label: "Angebot", probability: 60 }, { key: "verloren", label: "Abgesagt" }]);
    expect(s.map((x) => x.key)).toEqual(["erstgespraech", "angebot", "gewonnen", "verloren"]);
    expect(s[3].label).toBe("Abgesagt"); expect(s[2].probability).toBe(100);
  });
  it("doppelte Schlüssel werden eindeutig", () => expect(normalizeStages([{ label: "A" }, { label: "A" }]).map((x) => x.key).slice(0, 2)).toEqual(["a", "a-2"]));
  it("ohne offene Phase → Fehler", () => expect(() => normalizeStages([])).toThrow());
  it("gewichtete Prognose je Monat", () => {
    const f = forecastByMonth([
      { value_cents: 1_000_00, probability: 50, expected_close: "2026-12-15" },
      { value_cents: 2_000_00, probability: 25, expected_close: "2026-12-31" },
      { value_cents: 333_33, probability: 10, expected_close: "2027-01-02" },
      { value_cents: 500_00, probability: 75, expected_close: null },
    ]);
    expect(f).toEqual([
      { month: "2026-12", count: 2, cents: 300000, weighted: 50000 + 50000 },
      { month: "2027-01", count: 1, cents: 33333, weighted: 3333 },
      { month: "none", count: 1, cents: 50000, weighted: 37500 },
    ]);
  });
});

describe("Vorlagen", () => {
  it("ersetzt Platzhalter, meldet fehlende", () => {
    const r = renderTemplate("Hallo {{ vorname }}, Rechnung {{rechnungsnummer}} über {{betrag}} {{unbekannt}}", { vorname: "Anna", rechnungsnummer: "RE-2026-0001", betrag: "119,00 €" });
    expect(r.text).toBe("Hallo Anna, Rechnung RE-2026-0001 über 119,00 € {{unbekannt}}");
    expect(r.missing).toEqual(["unbekannt"]);
  });
});

describe("Wiederholung", () => {
  it("Monatsende wird gekürzt, ohne Drift", () => {
    expect(addMonthsIso("2026-01-31", 1)).toBe("2026-02-28");
    expect(occurrence("2026-01-31", "month", 1, 2)).toBe("2026-03-31");
    expect(addMonthsIso("2024-01-31", 1)).toBe("2024-02-29");
  });
  it("Quartal, Jahr, Woche", () => {
    expect(occurrence("2026-02-15", "quarter", 1, 1)).toBe("2026-05-15");
    expect(occurrence("2026-02-15", "year", 1, 1)).toBe("2027-02-15");
    expect(occurrence("2026-12-28", "week", 2, 1)).toBe("2027-01-11");
  });
  it("fällige Läufe bis heute, begrenzt durch Ende", () => {
    expect(dueOccurrences({ start: "2026-01-15", unit: "month", count: 1, runCount: 0, today: "2026-04-20" })).toEqual(["2026-01-15", "2026-02-15", "2026-03-15", "2026-04-15"]);
    expect(dueOccurrences({ start: "2026-01-15", unit: "month", count: 1, runCount: 2, end: "2026-03-31", today: "2026-12-31" })).toEqual(["2026-03-15"]);
    expect(dueOccurrences({ start: "2026-05-01", unit: "month", count: 1, runCount: 0, today: "2026-04-20" })).toEqual([]);
  });
});

describe("Mahnwesen", () => {
  const lv = normalizeDunning(DEFAULT_DUNNING);
  it("Tage zwischen", () => expect(daysBetween("2026-03-01", "2026-03-15")).toBe(14));
  it("noch nicht überfällig → nichts", () => expect(suggestDunning(lv, { due_date: "2026-03-10", dunning_level: 0 }, "2026-03-10").level).toBeNull());
  it("1 Tag überfällig → Zahlungserinnerung", () => expect(suggestDunning(lv, { due_date: "2026-03-10", dunning_level: 0 }, "2026-03-11").level?.name).toBe("Zahlungserinnerung"));
  it("nach Erinnerung erst ab Tag 15 die 1. Mahnung", () => {
    expect(suggestDunning(lv, { due_date: "2026-03-10", dunning_level: 1 }, "2026-03-20")).toMatchObject({ level: null, next_in_days: 5, days_overdue: 10 });
    expect(suggestDunning(lv, { due_date: "2026-03-10", dunning_level: 1 }, "2026-03-25").level?.fee_cents).toBe(500);
  });
  it("höchste Stufe erreicht → nichts mehr", () => expect(suggestDunning(lv, { due_date: "2026-01-01", dunning_level: 3 }, "2026-06-01").level).toBeNull());
  it("Verzugszinsen 9 % auf 1.000 € für 30 Tage = 7,40 €", () => expect(interestCents(100000, 9, 30)).toBe(740));
  it("Zinsen: 0 % oder 0 Tage → 0", () => { expect(interestCents(100000, 0, 30)).toBe(0); expect(interestCents(100000, 9, 0)).toBe(0); });
});

describe("USt-Auswertung", () => {
  const bd = (rate: number, net: number) => [{ rate, net_cents: net, tax_cents: Math.round((net * rate) / 100) }];
  it("gruppiert nach Satz, Gutschrift mindert, Entwurf zählt nicht", () => {
    const r = vatReport([
      { kind: "invoice", status: "paid", tax_breakdown: bd(19, 100000) },
      { kind: "invoice", status: "sent", tax_breakdown: bd(19, 50000) },
      { kind: "invoice", status: "sent", tax_breakdown: bd(7, 20000) },
      { kind: "credit_note", status: "sent", tax_breakdown: bd(19, -10000) },
      { kind: "invoice", status: "draft", tax_breakdown: bd(19, 999999) },
      { kind: "quote", status: "sent", tax_breakdown: bd(19, 999999) },
    ]);
    expect(r.rows.map((x) => [x.key, x.net_cents, x.tax_cents])).toEqual([["r19", 140000, 26600], ["r7", 20000, 1400]]);
    expect(r.rows[0].kz).toBe("81");
    expect(r.gross_cents).toBe(188000);
    expect(r.doc_count).toBe(4);
  });
  it("EU-Lieferung und Kleinunternehmer getrennt", () => {
    const r = vatReport([{ kind: "invoice", status: "sent", tax_mode: "eu_delivery", tax_breakdown: bd(0, 5000) }, { kind: "invoice", status: "sent", small_business: true, tax_breakdown: bd(0, 3000) }]);
    expect(r.rows.map((x) => x.key)).toEqual(["eu", "small"]);
    expect(r.rows[0].kz).toBe("41");
  });
});

describe("DATEV", () => {
  const cfg = datevDefaults("03");
  const doc = { kind: "invoice", status: "sent", number: "RE-2026-0001", issue_date: "2026-03-05", customer_no: "10042", subject: "x", recipient: { company: "Muster GmbH" },
    tax_breakdown: [{ rate: 19, net_cents: 100000, tax_cents: 19000 }, { rate: 7, net_cents: 10000, tax_cents: 700 }] };
  it("Buchungen je Steuersatz: Debitor an Erlöse, brutto", () => {
    const rows = datevRows([doc], [], cfg);
    expect(rows.map((r) => [r.amount, r.sh, r.konto, r.gegenkonto])).toEqual([["1190,00", "S", 10042, 8400], ["107,00", "S", 10042, 8300]]);
  });
  it("Gutschrift dreht Soll/Haben, Entwurf wird ignoriert, Zahlung bucht Bank an Debitor", () => {
    const cn = { ...doc, kind: "credit_note", number: "GS-2026-0001", tax_breakdown: [{ rate: 19, net_cents: -10000, tax_cents: -1900 }] };
    const rows = datevRows([cn, { ...doc, status: "draft" }], [{ amount_cents: 59500, paid_on: "2026-03-20", doc_number: "RE-2026-0001", customer_no: "10042", recipient_name: "Muster" }, { amount_cents: 1000, paid_on: "2026-03-21", kind: "credit", doc_number: "x", customer_no: "", recipient_name: "" }], cfg);
    expect(rows.map((r) => [r.amount, r.sh, r.konto, r.gegenkonto])).toEqual([["119,00", "H", 10042, 8400], ["595,00", "S", 1200, 10042]]);
  });
  it("Kunde ohne gültige Nummer → Sammeldebitor", () => expect(datevRows([{ ...doc, customer_no: "" }], [], cfg)[0].konto).toBe(10000));
  it("CSV: EXTF-Kopf, Spaltenzeile, Datum als TTMM", () => {
    const csv = datevCsv(datevRows([doc], [], cfg), cfg, { from: "2026-03-01", to: "2026-03-31", now: new Date("2026-04-01T10:00:00Z") });
    const lines = csv.replace(/^﻿/, "").trim().split("\r\n");
    expect(lines[0].startsWith('"EXTF";700;21;"Buchungsstapel";12;20260401100000000')).toBe(true);
    expect(lines[1].startsWith("Umsatz (ohne Soll/Haben-Kz);Soll/Haben-Kennzeichen")).toBe(true);
    expect(lines[2]).toBe('1190,00;S;EUR;;;;10042;8400;;0503;"RE-2026-0001";;;"RE-2026-0001 Muster GmbH"');
    expect(ddmm("2026-12-31")).toBe("3112");
  });
});

describe("XRechnung", () => {
  const base: XrInput = {
    kind: "invoice", number: "RE-2026-0001", issue_date: "2026-03-05", due_date: "2026-03-19", service_date: "2026-03-01", service_end: "2026-03-04", currency: "EUR", subject: "Beratung",
    buyer_reference: "04011000-12345-34", order_reference: "", tax_mode: "standard", small_business: false, discount_percent: 0,
    recipient: { company: "Muster GmbH", street: "Hauptstr. 1", zip: "10115", city: "Berlin", country: "", email: "buchhaltung@muster.example", vat_id: "DE111111125" },
    items: [{ title: "Beratung", quantity: 1.5, unit: "Std.", unit_price_cents: 8500, tax_rate: 19, discount_percent: 0 }, { title: "Lizenz", quantity: 2, unit: "Stk.", unit_price_cents: 2990, tax_rate: 7, discount_percent: 10 }],
    seller: { company_name: "Beispiel UG", owner_name: "Eva Beispiel", street: "Weg 2", zip: "20095", city: "Hamburg", country: "Deutschland", email: "eva@beispiel.example", phone: "040 123456", tax_number: "27/123/45678", vat_id: "DE123456789", bank_name: "Testbank", iban: "DE89370400440532013000", bic: "COBADEFFXXX" },
  };
  it("IBAN-Prüfung", () => { expect(ibanValid("DE89 3704 0044 0532 0130 00")).toBe(true); expect(ibanValid("DE89370400440532013001")).toBe(false); });
  it("Einheiten & Länder", () => { expect(unitCode("Std.")).toBe("HUR"); expect(unitCode("Tag")).toBe("DAY"); expect(unitCode("xyz")).toBe("C62"); expect(countryCode("Deutschland")).toBe("DE"); expect(countryCode("fr")).toBe("FR"); });
  it("vollständiger Fall: keine Fehler, Summen stimmen", () => {
    const { xml, issues } = buildXRechnungUbl(base);
    expect(issues.filter((x) => x.level === "error")).toEqual([]);
    // 1,5 × 85 = 127,50 (19 %) ; 2 × 29,90 − 10 % = 53,82 (7 %) ; USt 24,225→24,23 + 3,7674→3,77
    expect(xml).toContain('<cbc:LineExtensionAmount currencyID="EUR">127.50</cbc:LineExtensionAmount>');
    expect(xml).toContain('<cbc:LineExtensionAmount currencyID="EUR">53.82</cbc:LineExtensionAmount>');
    expect(xml).toContain('<cbc:TaxAmount currencyID="EUR">28.00</cbc:TaxAmount>');
    expect(xml).toContain('<cbc:PayableAmount currencyID="EUR">209.32</cbc:PayableAmount>');
    expect(xml).toContain("<cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>");
    expect(xml).toContain('unitCode="HUR">1.5<');
    expect(xml).toContain("xrechnung_3.0");
    expect(xml).toContain("<cbc:BuyerReference>04011000-12345-34</cbc:BuyerReference>");
  });
  it("Validierungshinweise bei fehlenden Angaben", () => {
    const { issues } = buildXRechnungUbl({ ...base, buyer_reference: "", number: null, seller: { ...base.seller, iban: "DE00", phone: "", vat_id: "", tax_number: "" } });
    const f = issues.filter((x) => x.level === "error").map((x) => x.field);
    expect(f).toEqual(expect.arrayContaining(["Nummer", "Leitweg-ID", "IBAN", "Verkäufer-Telefon", "Steuer-ID"]));
    expect(issues.some((x) => x.level === "info" && /nicht gegen/.test(x.text))).toBe(true);
  });
  it("Kleinunternehmer: Kategorie E mit Grund", () => {
    const { xml } = buildXRechnungUbl({ ...base, small_business: true });
    expect(xml).toContain("<cbc:ID>E</cbc:ID>"); expect(xml).toContain("§ 19 UStG");
  });
  it("Gutschrift: Typ 381, positive Beträge, Bezug auf Original", () => {
    const neg = base.items.map((i) => ({ ...i, quantity: -i.quantity }));
    const { xml } = buildXRechnungUbl({ ...base, kind: "credit_note", items: neg, original_number: "RE-2026-0001" });
    expect(xml).toContain("<cbc:InvoiceTypeCode>381</cbc:InvoiceTypeCode>");
    expect(xml).toContain('<cbc:PayableAmount currencyID="EUR">209.32</cbc:PayableAmount>');
    expect(xml).toContain("<cbc:ID>RE-2026-0001</cbc:ID>");
  });
  it("escaped Sonderzeichen", () => expect(buildXRechnungUbl({ ...base, recipient: { ...base.recipient, company: "A & B <GmbH>" } }).xml).toContain("A &amp; B &lt;GmbH&gt;"));
});

describe("Duplikate", () => {
  it("normName entfernt Rechtsform, Umlaute, Satzzeichen", () => { expect(normName("Müller & Söhne GmbH")).toBe("mullersohne"); expect(normName("Müller Söhne")).toBe("mullersohne"); });
  it("Firmen: Name, USt-ID, Website, Tippfehler", () => {
    const g = companyDuplicates([
      { id: "1", name: "Muster GmbH", vat_id: "DE1" }, { id: "2", name: "muster gmbh" }, { id: "3", name: "Anders AG", vat_id: "DE 1" },
      { id: "4", name: "Schmidt Elektrotechnik" }, { id: "5", name: "Schmidt Elektrotechnic" }, { id: "6", name: "Ganz Neu", website: "https://www.neu.de/x" }, { id: "7", name: "Neu Ltd", website: "neu.de" },
    ]);
    const sets = g.map((x) => x.ids.sort().join(","));
    expect(sets).toEqual(expect.arrayContaining(["1,2,3", "4,5", "6,7"]));
  });
  it("Kontakte: E-Mail, Telefon, Name+Firma", () => {
    const c = (id: string, f: string, l: string, email = "", phone = "", co: string | null = null) => ({ id, first_name: f, last_name: l, email, phone, company_id: co });
    const g = contactDuplicates([c("1", "Anna", "Bauer", "a@x.de"), c("2", "A.", "B.", "A@x.de"), c("3", "Tom", "Lee", "", "+49 30 1234567"), c("4", "T", "L", "", "030/1234567"), c("5", "Eva", "Roth", "", "", "c1"), c("6", "Eva", "Roth", "", "", "c1"), c("7", "Eva", "Roth", "", "", "c2")]);
    const sets = g.map((x) => x.ids.sort().join(","));
    expect(sets).toEqual(expect.arrayContaining(["1,2", "3,4", "5,6"]));
    expect(sets.some((s) => s.includes("7"))).toBe(false);
  });
});
