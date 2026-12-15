import { describe, expect, it } from "vitest";
import { parseFormula, computeRow, validateFields, summarize, rollup, FormulaError, type FField } from "../src/routes/workspaceFormula.js";
import { parseCsv, toCsv, guardCell, detectDelimiter, guessMapping, normalizeImportValue } from "../src/routes/workspaceCsv.js";
import { extractWikiLinks, snippet, likeEsc } from "../src/routes/workspaceText.js";
import { cleanFolder, hashPassword, verifyPassword, shareProblem, storageKind, isTextual } from "../src/routes/workspaceFiles.js";
import { checkWebhookUrl, sign } from "../src/routes/workspaceHooks.js";

const F = (id: string, name: string, type: string, extra: Partial<FField> = {}): FField => ({ id, name, type, ...extra });
const NOW = new Date("2026-03-10T12:00:00Z");
const calc = (formula: string, data: Record<string, unknown> = {}, fields: FField[] = []) => {
  const fs = [F("preis", "Preis", "number"), F("menge", "Menge", "number"), F("titel", "Titel", "text"), F("status", "Status", "select", { options: ["Offen", "Erledigt"] }), F("faellig", "Fällig", "date"), F("ok", "OK", "checkbox"), ...fields, F("f", "Ergebnis", "formula", { formula })];
  return computeRow(fs, data, {}, NOW).f;
};

describe("Formeln", () => {
  it("Arithmetik mit Punkt vor Strich und Klammern", () => {
    expect(calc("2 + 3 * 4")).toBe(14);
    expect(calc("(2 + 3) * 4")).toBe(20);
    expect(calc("2 ^ 3 ^ 2")).toBe(512);
    expect(calc("-3 + 5")).toBe(2);
    expect(calc("10 % 4")).toBe(2);
  });
  it("Feldverweise (Name ohne Beachtung der Schreibweise)", () => {
    expect(calc("{Preis} * {menge}", { preis: 19.99, menge: 3 })).toBe(59.97);
    expect(calc("{Preis} * 1.19", { preis: 100 })).toBe(119);
  });
  it("leere Felder zählen als 0 / leerer Text", () => {
    expect(calc("{Preis} + 5")).toBe(5);
    expect(calc('{Titel} & "!"')).toBe("!");
  });
  it("IF, Vergleiche, AND/OR/NOT", () => {
    expect(calc('IF({Status} = "Erledigt", "ja", "nein")', { status: "Erledigt" })).toBe("ja");
    expect(calc('IF({Preis} > 10, "teuer", "ok")', { preis: 12 })).toBe("teuer");
    expect(calc("AND({Preis} > 1, {Menge} < 5)", { preis: 2, menge: 3 })).toBe(true);
    expect(calc("OR({OK}, {Preis} > 100)", { ok: false, preis: 1 })).toBe(false);
    expect(calc("NOT({OK})", { ok: false })).toBe(true);
    expect(calc("{Preis} >= 5 && {Preis} <= 10", { preis: 7 })).toBe(true);
  });
  it("IF wertet nur den gewählten Zweig aus (kein Fehler durch Division durch 0)", () => {
    expect(calc("IF({Menge} = 0, 0, {Preis} / {Menge})", { preis: 10, menge: 0 })).toBe(0);
  });
  it("Text: CONCAT, UPPER, LEFT, LEN, REPLACE, CONTAINS", () => {
    expect(calc('CONCAT({Titel}, " (", {Status}, ")")', { titel: "Relaunch", status: "Offen" })).toBe("Relaunch (Offen)");
    expect(calc("UPPER({Titel})", { titel: "abc" })).toBe("ABC");
    expect(calc("LEFT({Titel}, 3)", { titel: "Angebot" })).toBe("Ang");
    expect(calc("LEN({Titel})", { titel: "Angebot" })).toBe(7);
    expect(calc('REPLACE({Titel}, "a", "b")', { titel: "banana" })).toBe("bbnbnb");
    expect(calc('CONTAINS({Titel}, "ANG")', { titel: "Angebot" })).toBe(true);
  });
  it("Zahlen: ROUND, SUM, AVG, MIN, MAX, ABS", () => {
    expect(calc("ROUND(2.345, 2)")).toBe(2.35);
    expect(calc("ROUND(-2.5)")).toBe(-3);
    expect(calc("SUM(1, 2, 3, {Preis})", { preis: 4 })).toBe(10);
    expect(calc("AVG(2, 4)")).toBe(3);
    expect(calc("MAX(1, 9, 3)")).toBe(9);
    expect(calc("ABS(-4)")).toBe(4);
  });
  it("Datum: TODAY, DATEDIFF, DATEADD, YEAR", () => {
    expect(calc("TODAY()")).toBe("2026-03-10");
    expect(calc('DATEDIFF({Fällig}, TODAY(), "days")', { faellig: "2026-03-15" })).toBe(5);
    expect(calc('DATEDIFF(TODAY(), {Fällig})', { faellig: "2026-03-08" })).toBe(2);
    expect(calc('DATEADD({Fällig}, 1, "months")', { faellig: "2026-01-31" })).toBe("2026-03-03");
    expect(calc("YEAR({Fällig})", { faellig: "2026-03-15" })).toBe(2026);
    expect(calc("{Fällig} < TODAY()", { faellig: "2026-03-01" })).toBe(true);
  });
  it("Fehler werden als Fehlerwert pro Feld gemeldet, nicht geworfen", () => {
    expect(calc("{Preis} / 0", { preis: 1 })).toEqual({ error: "Division durch 0" });
    expect(calc("{Titel} * 2", { titel: "abc" })).toEqual({ error: "„abc“ ist keine Zahl" });
    expect(calc("{Fällig} + 1", { faellig: "kein Datum" })).toEqual({ error: "„kein Datum“ ist keine Zahl" });
  });
  it("Syntaxfehler und unbekannte Funktionen werden abgelehnt", () => {
    expect(() => parseFormula("1 +")).toThrow(FormulaError);
    expect(() => parseFormula("FOO(1)")).toThrow(/Unbekannte Funktion/);
    expect(() => parseFormula("{Preis")).toThrow(/Klammer/);
    expect(() => parseFormula("preis * 2")).toThrow(/Unbekannter Name/);
    expect(() => parseFormula("1 $ 2")).toThrow(/Unerwartetes Zeichen/);
  });
  it("kein Code-Ausführen: JavaScript-Syntax wird nicht interpretiert", () => {
    expect(() => parseFormula("constructor.constructor('return 1')()")).toThrow();
    expect(() => parseFormula("process.exit()")).toThrow();
    expect(() => parseFormula("__proto__")).toThrow();
  });
  it("begrenzt Länge und Verschachtelung", () => {
    expect(() => parseFormula("1+".repeat(1500) + "1")).toThrow(/zu lang/);
    expect(() => parseFormula("(".repeat(100) + "1" + ")".repeat(100))).toThrow(/verschachtelt/);
  });
  it("Formeln dürfen auf andere Formeln verweisen, Zirkel werden erkannt", () => {
    const fs = [F("a", "A", "number"), F("b", "B", "formula", { formula: "{A} * 2" }), F("c", "C", "formula", { formula: "{B} + 1" })];
    expect(computeRow(fs, { a: 5 }).c).toBe(11);
    const cyc = [F("x", "X", "formula", { formula: "{Y} + 1" }), F("y", "Y", "formula", { formula: "{X} + 1" })];
    const r = computeRow(cyc, {});
    expect(JSON.stringify(r)).toMatch(/Zirkul/);
    expect(validateFields(cyc)).toMatch(/Zirkul/);
  });
});

describe("validateFields", () => {
  it("meldet doppelte Namen, fehlende Felder, leere Formeln, fehlende Relation", () => {
    expect(validateFields([F("a", "A", "text"), F("b", "a", "text")])).toMatch(/doppelt/);
    expect(validateFields([F("a", "A", "formula", { formula: "{Nix}" })])).toMatch(/gibt es nicht/);
    expect(validateFields([F("a", "A", "formula", { formula: "" })])).toMatch(/leer/);
    expect(validateFields([F("a", "A", "formula", { formula: "{A}" })])).toMatch(/sich selbst/);
    expect(validateFields([F("a", "A", "relation")])).toMatch(/Tabelle/);
    expect(validateFields([F("a", "A", "rollup", { rollupRelation: "nope" })])).toMatch(/Verknüpfungsfeld/);
    expect(validateFields([F("t", "Titel", "text"), F("p", "Preis", "number"), F("f", "Brutto", "formula", { formula: "{Preis} * 1.19" })])).toBeNull();
  });
});

describe("Rollups", () => {
  const items = [10, 20, null, 30] as any[];
  it("Funktionen", () => {
    expect(rollup("count", items)).toBe(4);
    expect(rollup("countValues", items)).toBe(3);
    expect(rollup("sum", items)).toBe(60);
    expect(rollup("avg", items)).toBe(20);
    expect(rollup("min", items)).toBe(10);
    expect(rollup("max", items)).toBe(30);
    expect(rollup("percentChecked", [true, false, true, true])).toBe(75);
    expect(rollup("list", ["b", "a", "b"])).toBe("b, a");
    expect(rollup("earliest", ["2026-05-01", "2026-01-02"])).toBe("2026-01-02");
    expect(() => rollup("nope", [])).toThrow();
  });
  it("Rollup über verknüpfte Zeilen und Formel-Feld im Ziel", () => {
    const target = [F("t", "Titel", "text"), F("n", "Betrag", "number"), F("brutto", "Brutto", "formula", { formula: "{Betrag} * 2" })];
    const fs = [F("rel", "Posten", "relation", { relationTable: "x" }), F("sum", "Summe", "rollup", { rollupRelation: "rel", rollupField: "n", rollupFn: "sum" }), F("sb", "Summe brutto", "rollup", { rollupRelation: "rel", rollupField: "brutto", rollupFn: "sum" }), F("cnt", "Anzahl", "rollup", { rollupRelation: "rel", rollupFn: "count" })];
    const linked = { rel: [{ id: "1", title: "A", data: { n: 5 }, fields: target }, { id: "2", title: "B", data: { n: 7 }, fields: target }] };
    const r = computeRow(fs, {}, linked);
    expect(r.sum).toBe(12); expect(r.sb).toBe(24); expect(r.cnt).toBe(2);
  });
});

describe("summarize (Gruppierung)", () => {
  const fields = [F("t", "Titel", "text"), F("s", "Status", "select", { options: ["Offen", "In Arbeit", "Erledigt"] }), F("n", "Betrag", "number")];
  const rows = [
    { id: "1", data: { s: "Erledigt", n: 10 } }, { id: "2", data: { s: "Offen", n: 5 } }, { id: "3", data: { s: "Erledigt", n: 20 } }, { id: "4", data: { n: 1 } },
  ];
  it("gruppiert in Optionsreihenfolge, leere Gruppe zuletzt, mit Summen", () => {
    const r = summarize(rows, fields, { groupBy: "s" });
    expect(r.groups.map((g) => g.label)).toEqual(["Offen", "Erledigt", "(leer)"]);
    expect(r.groups[1].values.n).toBe(30);
    expect(r.total.values.n).toBe(36);
    expect(r.total.count).toBe(4);
  });
  it("Durchschnitt, Minimum, Anzahl", () => {
    const r = summarize(rows, fields, { aggs: { n: "avg" } });
    expect(r.total.values.n).toBe(9);
    expect(summarize(rows, fields, { aggs: { n: "max" } }).total.values.n).toBe(20);
    expect(summarize(rows, fields, { aggs: { s: "countValues" } }).total.values.s).toBe(3);
  });
});

describe("CSV", () => {
  it("erkennt Trennzeichen", () => {
    expect(detectDelimiter("a;b;c")).toBe(";");
    expect(detectDelimiter("a,b,c")).toBe(",");
    expect(detectDelimiter('"a;b",c,d')).toBe(",");
    expect(detectDelimiter("a\tb\tc")).toBe("\t");
  });
  it("liest Anführungszeichen, Zeilenumbrüche in Zellen, doppelte Quotes und BOM", () => {
    const rows = parseCsv('﻿Name;Notiz\r\n"Müller; Max";"Zeile 1\nZeile 2"\r\nA;"sagt ""Hi"""\r\n\r\n');
    expect(rows).toEqual([["Name", "Notiz"], ["Müller; Max", "Zeile 1\nZeile 2"], ["A", 'sagt "Hi"']]);
  });
  it("schützt Zellen gegen Formel-Injektion, Zahlen bleiben", () => {
    expect(guardCell("=HYPERLINK(\"http://evil\")")).toBe("'=HYPERLINK(\"http://evil\")");
    expect(guardCell("+49 170")).toBe("'+49 170");
    expect(guardCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(guardCell("-1+1")).toBe("'-1+1");
    expect(guardCell("-12,5", true)).toBe("-12,5");
    expect(guardCell("normal")).toBe("normal");
  });
  it("toCsv: Kopf, Escapes, BOM, Schutz", () => {
    const csv = toCsv(["Titel", "Betrag"], [[{ text: '=cmd|"/c calc"!A1' }, { text: "-5,5", isNumber: true }], [{ text: "a;b" }, { text: "1", isNumber: true }]]);
    expect(csv.startsWith("﻿Titel;Betrag\r\n")).toBe(true);
    expect(csv).toContain(`"'=cmd|""/c calc""!A1";-5,5`);
    expect(csv).toContain('"a;b";1');
  });
  it("ordnet Spalten Feldern zu und normalisiert deutsche Werte", () => {
    const fs = [F("t", "Titel", "text"), F("n", "Betrag", "number"), F("f", "Formel", "formula")];
    expect(guessMapping(["titel", "Betrag", "Formel", "Rest"], fs)).toEqual(["t", "n", null, null]);
    expect(normalizeImportValue("number", "1.234,56 €")).toBe("1234.56");
    expect(normalizeImportValue("number", "12,5")).toBe("12.5");
    expect(normalizeImportValue("date", "05.03.2026")).toBe("2026-03-05");
    expect(normalizeImportValue("checkbox", "Ja")).toBe(true);
    expect(normalizeImportValue("text", "  ")).toBeNull();
  });
});

describe("Wiki-Hilfen", () => {
  it("findet [[Wikilinks]] außerhalb von Codeblöcken", () => {
    expect(extractWikiLinks("Siehe [[Handbuch]] und [[Handbuch/Onboarding|Start]].\n```\n[[Ignoriert]]\n```")).toEqual(["Handbuch", "Handbuch/Onboarding"]);
  });
  it("Textausschnitt und LIKE-Escape", () => {
    expect(snippet("a".repeat(100) + "Nadel" + "b".repeat(100), "nadel", 5)).toBe("…aaaaaNadelbbbbb…");
    expect(likeEsc("100%_x\\")).toBe("100\\%\\_x\\\\");
  });
});

describe("Dateien", () => {
  it("cleanFolder: normalisiert, verhindert Pfad-Traversal und reservierte Namen", () => {
    expect(cleanFolder("a//b/")).toBe("/a/b");
    expect(cleanFolder("../../etc")).toBe("/etc");
    expect(cleanFolder("/a/../b")).toBe("/b");
    expect(() => cleanFolder("/_assets")).toThrow();
    expect(() => cleanFolder("/_trash/x")).toThrow();
    expect(() => cleanFolder("a\u0000b")).toThrow();
    expect(() => cleanFolder("/" + Array(20).fill("x").join("/"))).toThrow();
  });
  it("Passwort-Hash: richtig/falsch, Salt je Aufruf", () => {
    const h = hashPassword("geheim123");
    expect(verifyPassword("geheim123", h)).toBe(true);
    expect(verifyPassword("falsch", h)).toBe(false);
    expect(hashPassword("geheim123")).not.toBe(h);
    expect(verifyPassword("x", "kaputt")).toBe(false);
  });
  it("shareProblem: Ablauf, Limit, Sperre, Datei weg", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    const base = { expires_at: null, max_downloads: null, downloads: 0, locked_until: null };
    expect(shareProblem(base, true, now)).toBeNull();
    expect(shareProblem({ ...base, expires_at: "2025-12-31T00:00:00Z" }, true, now)).toBe("expired");
    expect(shareProblem({ ...base, max_downloads: 3, downloads: 3 }, true, now)).toBe("limit");
    expect(shareProblem({ ...base, max_downloads: 3, downloads: 2 }, true, now)).toBeNull();
    expect(shareProblem({ ...base, locked_until: "2026-01-01T00:10:00Z" }, true, now)).toBe("locked");
    expect(shareProblem(base, false, now)).toBe("gone");
  });
  it("Dateiarten und Textdateien", () => {
    expect(storageKind("a.png", "image/png")).toBe("images");
    expect(storageKind("a.mp4", "video/mp4")).toBe("video");
    expect(storageKind("a.zip", "application/zip")).toBe("archives");
    expect(storageKind("a.pdf", "application/pdf")).toBe("documents");
    expect(storageKind("a.bin", "application/octet-stream")).toBe("other");
    expect(isTextual("x.md", "application/octet-stream")).toBe(true);
    expect(isTextual("x.png", "image/png")).toBe(false);
  });
});

describe("Webhooks", () => {
  it("lehnt interne Ziele ab (SSRF) und erlaubt öffentliche", () => {
    for (const u of ["http://localhost/x", "http://127.0.0.1:8080/", "http://10.0.0.5/", "http://169.254.169.254/latest", "http://[::1]/", "ftp://example.com/", "http://user:pw@example.com/", "http://192.168.1.1/", "http://foo.internal/"]) {
      expect(() => checkWebhookUrl(u), u).toThrow();
    }
    expect(() => checkWebhookUrl("https://example.com/hook")).not.toThrow();
  });
  it("signiert deterministisch", () => {
    expect(sign("s", "body")).toBe(sign("s", "body"));
    expect(sign("s", "body")).not.toBe(sign("t", "body"));
    expect(sign("s", "body")).toMatch(/^sha256=[0-9a-f]{64}$/);
  });
});
