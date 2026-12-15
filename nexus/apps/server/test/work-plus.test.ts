import { describe, expect, it } from "vitest";
import {
  csvEscape, datesFromOffset, describeRecurrence, fillTemplate, nextInstanceDates, nextOccurrence, normalizeAction, normalizeRecurrence, parseCsv, parseDuration, parseMentions,
  parseRecurrence, rowsToImport, ruleApplies, toCsv, wouldCycle,
} from "../src/modules/work/plus.js";
import { reminderText } from "../src/modules/work/logic.js";
import { tools } from "../src/modules/work/tools.js";

describe("Wiederholungen", () => {
  it("versteht Freitext", () => {
    expect(parseRecurrence("täglich")).toEqual({ freq: "daily", interval: 1 });
    expect(parseRecurrence("alle 2 Wochen")).toEqual({ freq: "weekly", interval: 2 });
    expect(parseRecurrence("werktags")).toEqual({ freq: "weekly", interval: 1, weekdays: [0, 1, 2, 3, 4] });
    expect(parseRecurrence("montags")).toEqual({ freq: "weekly", interval: 1, weekdays: [0] });
    expect(parseRecurrence("nie")).toBeNull();
    expect(parseRecurrence("irgendwann mal")).toBeUndefined();
    expect(normalizeRecurrence({ freq: "daily", interval: 0 })).toBeNull();
    expect(describeRecurrence({ freq: "weekly", interval: 2, weekdays: [0, 3] })).toBe("Alle 2 Wochen (Mo, Do)");
  });
  it("berechnet den nächsten Termin", () => {
    expect(nextOccurrence({ freq: "daily", interval: 3 }, "2026-12-30")).toBe("2027-01-02");
    expect(nextOccurrence({ freq: "weekly", interval: 1 }, "2026-12-10")).toBe("2026-12-17");
    expect(nextOccurrence({ freq: "monthly", interval: 1 }, "2026-01-31")).toBe("2026-02-28");
    expect(nextOccurrence({ freq: "monthly", interval: 1 }, "2026-12-15")).toBe("2027-01-15");
    expect(nextOccurrence({ freq: "yearly", interval: 1 }, "2028-02-29")).toBe("2029-02-28");
    // Mo/Mi/Fr: nach Freitag → Montag
    const r = { freq: "weekly" as const, interval: 1, weekdays: [0, 2, 4] };
    expect(nextOccurrence(r, "2026-12-07")).toBe("2026-12-09");
    expect(nextOccurrence(r, "2026-12-11")).toBe("2026-12-14");
    expect(nextOccurrence({ ...r, interval: 2 }, "2026-12-11")).toBe("2026-12-21");
  });
  it("nächste Instanz verschiebt Start mit und liegt nie in der Vergangenheit", () => {
    expect(nextInstanceDates({ freq: "weekly", interval: 1 }, "2026-12-10", "2026-12-08", "2026-12-10")).toEqual({ due_date: "2026-12-17", start_date: "2026-12-15" });
    expect(nextInstanceDates({ freq: "daily", interval: 1 }, "2026-12-01", null, "2026-12-10").due_date).toBe("2026-12-10");
    expect(nextInstanceDates({ freq: "daily", interval: 1 }, null, null, "2026-12-10").due_date).toBe("2026-12-11");
  });
});

describe("Erwähnungen & Dauer", () => {
  it("findet @Namen", () => {
    expect(parseMentions("Hi @Tina und @max.muster, siehe a@b.de (@Lea)")).toEqual(["tina", "max.muster", "lea"]);
    expect(parseMentions("keine")).toEqual([]);
  });
  it("parst Zeiten", () => {
    expect(parseDuration("1h 30m")).toBe(90);
    expect(parseDuration("1,5h")).toBe(90);
    expect(parseDuration("45")).toBe(45);
    expect(parseDuration("1:15")).toBe(75);
    expect(parseDuration("lang")).toBeNull();
    expect(parseDuration(0)).toBeNull();
  });
});

describe("CSV", () => {
  it("escaped Trennzeichen, Anführungszeichen und Formeln", () => {
    expect(csvEscape('a;b')).toBe('"a;b"');
    expect(csvEscape('sag "hi"')).toBe('"sag ""hi"""');
    expect(csvEscape("=SUMME(A1)")).toBe("'=SUMME(A1)");
    expect(csvEscape(-5)).toBe("-5");
  });
  it("Hin- und Rückweg mit Zeilenumbruch im Feld", () => {
    const csv = toCsv([["Titel", "Beschreibung"], ["A; B", 'Zeile 1\nZeile "2"'], ["=1+1", ""]]);
    expect(parseCsv(csv)).toEqual([["Titel", "Beschreibung"], ["A; B", 'Zeile 1\nZeile "2"'], ["=1+1", ""]]);
  });
  it("erkennt Komma und Tab", () => {
    expect(parseCsv("a,b\n1,2\n")).toEqual([["a", "b"], ["1", "2"]]);
    expect(parseCsv("a\tb\r\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("Import: Spalten, Fehler pro Zeile", () => {
    const rows = parseCsv("Titel;Status;Priorität;Fällig;Labels;Schätzung (min);Wiederholung\nAngebot;in Arbeit;hoch;24.12.2026;\"a; b\";90;wöchentlich\n;todo;;;;;\nX;kaputt;;;;;\nY;;;31.02.2026;;;");
    const r = rowsToImport(rows, "2026-12-10");
    expect(r.items).toHaveLength(1);
    expect(r.items[0]).toMatchObject({ title: "Angebot", status: "in_progress", priority: 3, due_date: "2026-12-24", estimate_minutes: 90, recurrence: { freq: "weekly", interval: 1 } });
    expect(r.errors).toHaveLength(3);
    expect(r.errors[0]).toContain("Zeile 3");
    expect(rowsToImport([["Name"], ["x"]], "2026-12-10").items[0].title).toBe("x");
    expect(rowsToImport([["Foo"], ["x"]], "2026-12-10").errors[0]).toContain("Titel");
  });
});

describe("Regeln, Abhängigkeiten, Vorlagen", () => {
  it("Regeln greifen nur bei echtem Statuswechsel", () => {
    const rule = { trigger_status: "done", project_id: null, enabled: true };
    expect(ruleApplies(rule, "todo", "done", "p1")).toBe(true);
    expect(ruleApplies(rule, "done", "done", "p1")).toBe(false);
    expect(ruleApplies({ ...rule, project_id: "p2" }, "todo", "done", "p1")).toBe(false);
    expect(ruleApplies({ ...rule, enabled: false }, "todo", "done", "p1")).toBe(false);
  });
  it("Aktionen normalisieren, Platzhalter füllen", () => {
    expect(normalizeAction({ type: "label", label: " Fertig " })).toEqual({ type: "label", label: "Fertig" });
    expect(normalizeAction({ type: "message", channel_id: "c" })).toBeNull();
    expect(normalizeAction({ type: "assign" })).toEqual({ type: "assign", user_id: null });
    expect(fillTemplate("{key} „{title}“ ist {status}{x}", { key: "NX-1", title: "A", status: "Erledigt" })).toBe("NX-1 „A“ ist Erledigt");
  });
  it("erkennt Zyklen", () => {
    const g = new Map([["b", ["a"]], ["c", ["b"]]]); // b hängt von a ab, c von b
    expect(wouldCycle(g, "a", "c")).toBe(true);
    expect(wouldCycle(g, "a", "a")).toBe(true);
    expect(wouldCycle(g, "c", "a")).toBe(false);
  });
  it("Vorlagen-Versatz", () => {
    expect(datesFromOffset("2026-12-10", 5, 2)).toEqual({ due_date: "2026-12-15", start_date: "2026-12-13" });
    expect(datesFromOffset("2026-12-10", null, null)).toEqual({ due_date: null, start_date: null });
  });
});

describe("Erinnerung & Werkzeuge", () => {
  it("zeigt Vorschau auf morgen und blockierte Aufgaben", () => {
    const t = reminderText([
      { key: "NX-1", title: "Heute", due_date: "2026-12-10" },
      { key: "NX-2", title: "Morgen", due_date: "2026-12-11", blocked: true },
    ], "2026-12-10", "Agentur");
    expect(t).toContain("1 heute fällig");
    expect(t).toContain("1 morgen");
    expect(t).toContain("blockiert");
  });
  it("Werkzeuge haben eindeutige Namen und deutsche Beschreibungen", () => {
    const names = tools.map((x) => x.name);
    expect(new Set(names).size).toBe(names.length);
    for (const n of ["log_task_time", "bulk_update_tasks", "create_from_task_template", "create_task_rule", "export_tasks_csv", "import_tasks_csv", "my_day", "save_task_view"]) expect(names).toContain(n);
    expect(tools.find((x) => x.name === "bulk_update_tasks")?.needsApproval).toBe(true);
  });
});
