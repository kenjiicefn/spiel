import { describe, expect, it } from "vitest";
import {
  addDays, cleanLabels, diffTask, dueState, keyPrefix, parseDueDate, parsePriority, parseStatus, parseTaskRef, positionBetween, reminderText, todayIn, weekStart,
} from "../src/modules/work/logic.js";

describe("Status & Priorität", () => {
  it("versteht deutsche und englische Status", () => {
    expect(parseStatus("erledigt")).toBe("done");
    expect(parseStatus("In Arbeit")).toBe("in_progress");
    expect(parseStatus("in_progress")).toBe("in_progress");
    expect(parseStatus("Zur Prüfung")).toBe("review");
    expect(parseStatus("quatsch")).toBeNull();
  });
  it("versteht Prioritäten", () => {
    expect(parsePriority("dringend")).toBe(4);
    expect(parsePriority(2)).toBe(2);
    expect(parsePriority("3")).toBe(3);
    expect(parsePriority(7)).toBeNull();
    expect(parsePriority("egal")).toBeNull();
  });
});

describe("Datum", () => {
  const today = "2026-12-10"; // Donnerstag
  it("parst Fälligkeiten", () => {
    expect(parseDueDate("heute", today)).toBe(today);
    expect(parseDueDate("morgen", today)).toBe("2026-12-11");
    expect(parseDueDate("+3", today)).toBe("2026-12-13");
    expect(parseDueDate("in 2 Tagen", today)).toBe("2026-12-12");
    expect(parseDueDate("24.12.2026", today)).toBe("2026-12-24");
    expect(parseDueDate("05.01.", today)).toBe("2027-01-05");
    expect(parseDueDate("2026-02-30", today)).toBeUndefined();
    expect(parseDueDate("Freitag", today)).toBe("2026-12-11");
    expect(parseDueDate("Donnerstag", today)).toBe("2026-12-17");
    expect(parseDueDate("nächste Woche", today)).toBe("2026-12-14");
    expect(parseDueDate("", today)).toBeNull();
    expect(parseDueDate("bald", today)).toBeUndefined();
  });
  it("Wochenstart und Tage", () => {
    expect(weekStart("2026-12-10")).toBe("2026-12-07");
    expect(weekStart("2026-12-07")).toBe("2026-12-07");
    expect(weekStart("2026-12-13")).toBe("2026-12-07");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("heute in Zeitzone", () => {
    const d = new Date("2026-12-10T23:30:00Z");
    expect(todayIn("UTC", d)).toBe("2026-12-10");
    expect(todayIn("Europe/Berlin", d)).toBe("2026-12-11");
    expect(todayIn("Quatsch/Zone", d)).toBe("2026-12-10");
  });
  it("Fälligkeitszustand", () => {
    expect(dueState(null, today)).toBe("none");
    expect(dueState("2026-12-01", today)).toBe("overdue");
    expect(dueState(today, today)).toBe("today");
    expect(dueState("2026-12-12", today)).toBe("soon");
    expect(dueState("2027-01-12", today)).toBe("later");
  });
});

describe("Sortierung, Kürzel, Verlauf", () => {
  it("Position zwischen Nachbarn", () => {
    expect(positionBetween(null, null)).toBe(0);
    expect(positionBetween(null, 0)).toBe(-1024);
    expect(positionBetween(10, null)).toBe(1034);
    expect(positionBetween(1, 2)).toBe(1.5);
  });
  it("Kürzel-Präfix", () => {
    expect(keyPrefix("Nexus Studio")).toBe("NS");
    expect(keyPrefix("Agentur")).toBe("AGE");
    expect(keyPrefix("Müller & Söhne GmbH")).toBe("MSG");
    expect(keyPrefix("")).toBe("NX");
    expect(parseTaskRef("NX-12")).toBe(12);
    expect(parseTaskRef("#7")).toBe(7);
    expect(parseTaskRef("Landingpage")).toBeNull();
  });
  it("Diff erkennt nur echte Änderungen", () => {
    const old = { title: "A", status: "todo", labels: ["x", "y"], description: "alt", due_date: null };
    const d = diffTask(old, { title: "A", status: "done", labels: ["y", "x"], description: "neu", due_date: "2026-12-24", position: 5 });
    expect(d.map((x) => x.field)).toEqual(["description", "status", "due_date"]);
    expect(d[0]).toEqual({ field: "description", from: null, to: null });
  });
  it("Labels säubern", () => {
    expect(cleanLabels([" Design ", "design", "", "Web  App"])).toEqual(["Design", "Web App"]);
    expect(cleanLabels("x")).toEqual([]);
  });
  it("Erinnerungstext", () => {
    const t = reminderText([{ key: "NX-1", title: "Angebot", due_date: "2026-12-10" }, { key: "NX-2", title: "Steuer", due_date: "2026-12-01" }], "2026-12-10", "Agentur");
    expect(t).toContain("1 heute fällig");
    expect(t).toContain("1 überfällig");
    expect(t).toContain("fällig seit 01.12.");
  });
});
