import { describe, expect, it } from "vitest";
import {
  roundDiv, lineNet, calcDocument, formatDocNumber, effectiveStatus, applyPayment, parseMoney, formatCents, addDays,
  dealSummary, weightedCents, reorder, parseCsv, toCsv, guessMapping, mapRow, splitName, SMALL_BUSINESS_NOTE, STAGE_PROBABILITY,
} from "../src/modules/crm/calc.js";

describe("roundDiv (kaufmännisch)", () => {
  it("rundet 0,5 weg von 0", () => {
    expect(roundDiv(5n, 10n)).toBe(1n);
    expect(roundDiv(4n, 10n)).toBe(0n);
    expect(roundDiv(-5n, 10n)).toBe(-1n);
    expect(roundDiv(-4n, 10n)).toBe(0n);
    expect(roundDiv(15n, 10n)).toBe(2n);
    expect(roundDiv(25n, 10n)).toBe(3n);
  });
  it("negativer Divisor", () => expect(roundDiv(15n, -10n)).toBe(-2n));
  it("Division durch 0 wirft", () => expect(() => roundDiv(1n, 0n)).toThrow());
});

describe("lineNet", () => {
  it("Menge × Preis", () => expect(lineNet({ quantity: 3, unit_price_cents: 1999, tax_rate: 19 }).net_cents).toBe(5997));
  it("Dezimalmengen (1,5 Std. à 85 €)", () => expect(lineNet({ quantity: 1.5, unit_price_cents: 8500, tax_rate: 19 }).net_cents).toBe(12750));
  it("Menge als String mit Komma", () => expect(lineNet({ quantity: "2,25", unit_price_cents: 1000, tax_rate: 19 }).net_cents).toBe(2250));
  it("rundet auf Cent (0,333 × 1 €)", () => expect(lineNet({ quantity: 0.333, unit_price_cents: 100, tax_rate: 19 }).net_cents).toBe(33));
  it("rundet halbe Cent auf (0,5 × 1 Cent)", () => expect(lineNet({ quantity: 0.5, unit_price_cents: 1, tax_rate: 19 }).net_cents).toBe(1));
  it("Positionsrabatt 10 %", () => {
    const r = lineNet({ quantity: 2, unit_price_cents: 5000, tax_rate: 19, discount_percent: 10 });
    expect(r).toEqual({ net_cents: 9000, gross_list_cents: 10000, discount_cents: 1000 });
  });
  it("krummer Rabatt 12,5 % auf 19,99 €", () => expect(lineNet({ quantity: 1, unit_price_cents: 1999, tax_rate: 19, discount_percent: 12.5 }).net_cents).toBe(1749)); // 17,49125
  it("100 % Rabatt = 0", () => expect(lineNet({ quantity: 4, unit_price_cents: 1234, tax_rate: 7, discount_percent: 100 }).net_cents).toBe(0));
  it("negative Mengen (Storno) symmetrisch", () => expect(lineNet({ quantity: -0.5, unit_price_cents: 1, tax_rate: 19 }).net_cents).toBe(-1));
  it("ungültige Menge → 0", () => expect(lineNet({ quantity: "abc", unit_price_cents: 100, tax_rate: 19 }).net_cents).toBe(0));
  it("große Beträge ohne Genauigkeitsverlust", () => expect(lineNet({ quantity: 1000, unit_price_cents: 99_999_999_99, tax_rate: 19 }).net_cents).toBe(9_999_999_999_000));
});

describe("calcDocument", () => {
  const items = [
    { quantity: 10, unit_price_cents: 8500, tax_rate: 19 },   // 850,00
    { quantity: 1, unit_price_cents: 2990, tax_rate: 7 },     // 29,90
    { quantity: 2, unit_price_cents: 1000, tax_rate: 0 },     // 20,00
  ];
  it("gruppiert Steuer je Satz und summiert", () => {
    const r = calcDocument({ items });
    expect(r.subtotal_cents).toBe(89990);
    expect(r.tax_groups).toEqual([
      { rate: 19, net_cents: 85000, tax_cents: 16150 },
      { rate: 7, net_cents: 2990, tax_cents: 209 },             // 209,3 → 209
      { rate: 0, net_cents: 2000, tax_cents: 0 },
    ]);
    expect(r.net_cents).toBe(89990);
    expect(r.tax_cents).toBe(16359);
    expect(r.gross_cents).toBe(106349);
    expect(r.discount_cents).toBe(0);
    expect(r.tax_note).toBeNull();
  });
  it("Steuer wird je Gruppe gerundet, nicht je Zeile", () => {
    // 3 × 0,10 € à 19 %: je Zeile 1,9 ct → Gruppe 30 ct × 19 % = 5,7 → 6 ct
    const r = calcDocument({ items: [1, 2, 3].map(() => ({ quantity: 1, unit_price_cents: 10, tax_rate: 19 })) });
    expect(r.tax_cents).toBe(6);
    expect(r.gross_cents).toBe(36);
  });
  it("Belegrabatt je Gruppe", () => {
    const r = calcDocument({ items, discount_percent: 10 });
    expect(r.tax_groups[0]).toEqual({ rate: 19, net_cents: 76500, tax_cents: 14535 });
    expect(r.tax_groups[1]).toEqual({ rate: 7, net_cents: 2691, tax_cents: 188 });   // 26,91 × 7 % = 1,8837
    expect(r.net_cents).toBe(76500 + 2691 + 1800);
    expect(r.discount_cents).toBe(89990 - r.net_cents);
    expect(r.gross_cents).toBe(r.net_cents + r.tax_cents);
  });
  it("Positions- und Belegrabatt kombiniert", () => {
    const r = calcDocument({ items: [{ quantity: 1, unit_price_cents: 10000, tax_rate: 19, discount_percent: 20 }], discount_percent: 5 });
    expect(r.subtotal_cents).toBe(8000);
    expect(r.net_cents).toBe(7600);
    expect(r.tax_cents).toBe(1444);
    expect(r.gross_cents).toBe(9044);
  });
  it("Kleinunternehmer: keine USt + Hinweis", () => {
    const r = calcDocument({ items, small_business: true });
    expect(r.tax_cents).toBe(0);
    expect(r.gross_cents).toBe(89990);
    expect(r.tax_groups).toEqual([{ rate: 0, net_cents: 89990, tax_cents: 0 }]);
    expect(r.tax_note).toBe(SMALL_BUSINESS_NOTE);
  });
  it("leerer Beleg", () => {
    const r = calcDocument({ items: [] });
    expect(r).toMatchObject({ net_cents: 0, tax_cents: 0, gross_cents: 0, tax_groups: [] });
  });
  it("ungültiger Steuersatz → 19 %", () => {
    expect(calcDocument({ items: [{ quantity: 1, unit_price_cents: 100, tax_rate: 16 }] }).tax_groups[0].rate).toBe(19);
  });
  it("Stornorechnung = exakt negative Summen", () => {
    const pos = calcDocument({ items, discount_percent: 3 });
    const neg = calcDocument({ items: items.map((i) => ({ ...i, quantity: -i.quantity })), discount_percent: 3 });
    expect(neg.net_cents).toBe(-pos.net_cents);
    expect(neg.tax_cents).toBe(-pos.tax_cents);
    expect(neg.gross_cents).toBe(-pos.gross_cents);
  });
});

describe("Nummern, Status, Zahlungen", () => {
  it("formatDocNumber", () => {
    expect(formatDocNumber("RE-", 2026, 1)).toBe("RE-2026-0001");
    expect(formatDocNumber("AN-", 2027, 123)).toBe("AN-2027-0123");
    expect(formatDocNumber("RE-", 2026, 12345)).toBe("RE-2026-12345");
  });
  it("addDays über Monats-/Jahresgrenze", () => {
    expect(addDays("2026-12-20", 14)).toBe("2027-01-03");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
  it("überfällig, wenn Fälligkeit überschritten und offen", () => {
    const inv = { kind: "invoice", status: "sent", due_date: "2026-01-10", gross_cents: 1000, paid_cents: 0 };
    expect(effectiveStatus(inv, "2026-01-10")).toBe("sent");
    expect(effectiveStatus(inv, "2026-01-11")).toBe("overdue");
    expect(effectiveStatus({ ...inv, paid_cents: 1000 }, "2026-02-01")).toBe("paid");
    expect(effectiveStatus({ ...inv, status: "draft" }, "2026-02-01")).toBe("draft");
    expect(effectiveStatus({ ...inv, kind: "quote" }, "2026-02-01")).toBe("sent");
  });
  it("Teilzahlung bleibt offen, Rest → bezahlt", () => {
    const p1 = applyPayment({ gross_cents: 10000, paid_cents: 0, status: "sent" }, 4000);
    expect(p1).toEqual({ paid_cents: 4000, status: "sent", fully_paid: false });
    const p2 = applyPayment({ gross_cents: 10000, paid_cents: 4000, status: "overdue" }, 6000);
    expect(p2).toEqual({ paid_cents: 10000, status: "paid", fully_paid: true });
    expect(applyPayment({ gross_cents: 10000, paid_cents: 4000, status: "overdue" }, 1000).status).toBe("overdue");
  });
  it("Zahlung ≤ 0 wird abgelehnt", () => {
    expect(() => applyPayment({ gross_cents: 1, paid_cents: 0, status: "sent" }, 0)).toThrow();
  });
});

describe("Geld", () => {
  it("parseMoney de-DE", () => {
    expect(parseMoney("1.234,56")).toBe(123456);
    expect(parseMoney("1234,5")).toBe(123450);
    expect(parseMoney("12 €")).toBe(1200);
    expect(parseMoney("1.000")).toBe(100000);
    expect(parseMoney("12.5")).toBe(1250);
    expect(parseMoney("-3,10")).toBe(-310);
    expect(parseMoney("")).toBeNull();
    expect(parseMoney("abc")).toBeNull();
    expect(parseMoney(19.99)).toBe(1999);
  });
  it("formatCents de-DE", () => {
    expect(formatCents(123456).replace(/\s/g, " ")).toBe("1.234,56 €");
    expect(formatCents(-5).replace(/\s/g, " ")).toBe("-0,05 €");
  });
});

describe("Deals", () => {
  it("Standard-Wahrscheinlichkeiten", () => {
    expect(STAGE_PROBABILITY.lead).toBe(10);
    expect(STAGE_PROBABILITY.gewonnen).toBe(100);
    expect(STAGE_PROBABILITY.verloren).toBe(0);
  });
  it("gewichteter Wert", () => expect(weightedCents(333, 50)).toBe(167));
  it("Summary nach Vertrag", () => {
    const ms = new Date("2026-12-01T00:00:00Z");
    const s = dealSummary([
      { stage: "lead", value_cents: 100000, probability: 10 },
      { stage: "angebot", value_cents: 50000, probability: 50 },
      { stage: "gewonnen", value_cents: 70000, probability: 100, won_at: "2026-12-05T10:00:00Z" },
      { stage: "gewonnen", value_cents: 1000, probability: 100, won_at: "2026-11-30T10:00:00Z" },
      { stage: "verloren", value_cents: 9999, probability: 0 },
    ], ms);
    expect(s.openCount).toBe(2);
    expect(s.pipelineCents).toBe(150000);
    expect(s.weightedCents).toBe(10000 + 25000);
    expect(s.wonThisMonthCount).toBe(1);
    expect(s.wonThisMonthCents).toBe(70000);
    expect(s.stages.map((x) => x.stage)).toEqual(["lead", "qualifiziert", "angebot", "verhandlung", "gewonnen", "verloren"]);
    expect(s.stages.find((x) => x.stage === "gewonnen")).toEqual({ stage: "gewonnen", count: 2, cents: 71000 });
  });
  it("reorder", () => {
    expect(reorder(["a", "b", "c"], "x", 1)).toEqual(["a", "x", "b", "c"]);
    expect(reorder(["a", "b", "c"], "a", 2)).toEqual(["b", "c", "a"]);
    expect(reorder(["a", "b"], "x", 99)).toEqual(["a", "b", "x"]);
    expect(reorder([], "x", -3)).toEqual(["x"]);
  });
});

describe("CSV", () => {
  it("parst ; mit Anführungszeichen, Zeilenumbrüchen und BOM", () => {
    const rows = parseCsv('﻿Name;E-Mail;Notiz\r\n"Müller, Anna";anna@x.de;"Zeile 1\nZeile 2"\r\nBen Kurz;ben@y.de;"sagt ""hallo"""\r\n\r\n');
    expect(rows).toEqual([["Name", "E-Mail", "Notiz"], ["Müller, Anna", "anna@x.de", "Zeile 1\nZeile 2"], ["Ben Kurz", "ben@y.de", 'sagt "hallo"']]);
  });
  it("erkennt Komma als Trenner", () => expect(parseCsv("a,b\n1,2")).toEqual([["a", "b"], ["1", "2"]]));
  it("toCsv → parseCsv Rundreise", () => {
    const csv = toCsv(["A", "B"], [["x;y", 'q"z'], [["t1", "t2"], null]]);
    expect(parseCsv(csv)).toEqual([["A", "B"], ["x;y", 'q"z'], ["t1, t2", ""]]);
  });
  it("rät Spalten-Zuordnung", () => {
    expect(guessMapping(["Vorname", "Nachname", "E-Mail-Adresse", "Telefon", "Firma"])).toEqual({ first_name: 0, last_name: 1, email: 2, phone: 3, company: 4 });
    expect(guessMapping(["Name", "Mail", "Mobil", "Unternehmen"])).toEqual({ name: 0, email: 1, phone: 2, company: 3 });
  });
  it("teilt Namen", () => {
    expect(splitName("Anna Maria Müller")).toEqual({ first_name: "Anna Maria", last_name: "Müller" });
    expect(splitName("Müller, Anna")).toEqual({ first_name: "Anna", last_name: "Müller" });
    expect(splitName("Cher")).toEqual({ first_name: "Cher", last_name: "" });
  });
  it("mapRow: ungültige E-Mail verworfen, leere Zeilen null", () => {
    const m = { name: 0, email: 1, company: 2 };
    expect(mapRow(["Anna Müller", "ANNA@X.DE", "ACME"], m)).toMatchObject({ first_name: "Anna", last_name: "Müller", email: "anna@x.de", company: "ACME" });
    expect(mapRow(["Ben", "kaputt", ""], m)?.email).toBe("");
    expect(mapRow(["", "", "ACME"], m)).toBeNull();
  });
});
