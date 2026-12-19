import { describe, expect, it } from "vitest";
import {
  resolveRange, bucketKeys, grainFor, nextRun, validateTiles, kindsFor, METRICS, METRIC_BY_ID, pctChange, toCsv, resultToCsvRows, describeResult, fmtValue, spanInstants, addDays, defaultPresetFor,
} from "../src/modules/reports/logic.js";
import { tools } from "../src/modules/reports/tools.js";

describe("Zeiträume", () => {
  const today = "2026-12-16"; // Mittwoch
  it("Voreinstellungen", () => {
    expect(resolveRange("7d", undefined, today)).toMatchObject({ from: "2026-12-10", to: "2026-12-16", days: 7, grain: "day", prev: { from: "2026-12-03", to: "2026-12-09" } });
    expect(resolveRange("last_week", undefined, today)).toMatchObject({ from: "2026-12-07", to: "2026-12-13", prev: { from: "2026-11-30", to: "2026-12-06" } });
    expect(resolveRange("this_week", undefined, today)).toMatchObject({ from: "2026-12-14", to: "2026-12-16", prev: { from: "2026-12-07", to: "2026-12-09" } });
    expect(resolveRange("last_month", undefined, today)).toMatchObject({ from: "2026-11-01", to: "2026-11-30", prev: { from: "2026-10-01", to: "2026-10-31" } });
    expect(resolveRange("this_month", undefined, today)).toMatchObject({ from: "2026-12-01", to: "2026-12-16", prev: { from: "2026-11-01", to: "2026-11-16" } });
    expect(resolveRange("this_quarter", undefined, today)).toMatchObject({ from: "2026-10-01", to: "2026-12-16" });
    expect(resolveRange("last_quarter", undefined, today)).toMatchObject({ from: "2026-07-01", to: "2026-09-30", prev: { from: "2026-04-01", to: "2026-06-30" } });
    expect(resolveRange("last_year", undefined, today)).toMatchObject({ from: "2025-01-01", to: "2025-12-31", grain: "month" });
  });
  it("Monatsende: 31. März → Vormonat nur bis Monatsende", () => {
    expect(resolveRange("this_month", undefined, "2026-03-31").prev).toEqual({ from: "2026-02-01", to: "2026-02-28" });
  });
  it("eigener Zeitraum: Tausch, Prüfung, Obergrenze", () => {
    expect(resolveRange("custom", { from: "2026-02-10", to: "2026-02-01" }, today)).toMatchObject({ from: "2026-02-01", to: "2026-02-10", days: 10 });
    expect(() => resolveRange("custom", { from: "x", to: "2026-02-01" }, today)).toThrow();
    expect(() => resolveRange("custom", { from: "2026-02-30", to: "2026-03-01" }, today)).toThrow();
    expect(() => resolveRange("custom", { from: "2020-01-01", to: "2026-01-01" }, today)).toThrow(/zu lang/);
  });
  it("Raster nach Länge", () => {
    expect([grainFor(7), grainFor(35), grainFor(36), grainFor(140), grainFor(141)]).toEqual(["day", "day", "week", "week", "month"]);
  });
  it("Raster-Schlüssel lückenlos", () => {
    expect(bucketKeys({ from: "2026-12-30", to: "2027-01-02" }, "day")).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
    expect(bucketKeys({ from: "2026-12-16", to: "2026-12-29" }, "week")).toEqual(["2026-12-14", "2026-12-21", "2026-12-28"]);
    expect(bucketKeys({ from: "2026-10-15", to: "2026-12-16" }, "month")).toEqual(["2026-10-01", "2026-11-01", "2026-12-01"]);
  });
  it("Zeitpunkte in Berlin (Sommer-/Winterzeit)", () => {
    const w = spanInstants({ from: "2026-12-16", to: "2026-12-16" });
    expect(w.from.toISOString()).toBe("2026-12-15T23:00:00.000Z");
    expect(w.to.toISOString()).toBe("2026-12-16T23:00:00.000Z");
    expect(spanInstants({ from: "2026-07-01", to: "2026-07-01" }).from.toISOString()).toBe("2026-06-30T22:00:00.000Z");
  });
  it("Veränderung in Prozent", () => {
    expect(pctChange(150, 100)).toBe(50);
    expect(pctChange(50, 100)).toBe(-50);
    expect(pctChange(5, 0)).toBeNull();
    expect(pctChange(0, 0)).toBe(0);
    expect(pctChange(5, null)).toBeNull();
  });
});

describe("Versandplan", () => {
  it("wöchentlich: nächster Montag 08:00 Berlin", () => {
    const n = nextRun({ frequency: "weekly", weekday: 1, day_of_month: 1, hour: 8 }, new Date("2026-12-16T10:00:00Z"));
    expect(n.toISOString()).toBe("2026-12-21T07:00:00.000Z");
  });
  it("wöchentlich: heute, wenn die Uhrzeit noch bevorsteht; sonst nächste Woche", () => {
    expect(nextRun({ frequency: "weekly", weekday: 3, day_of_month: 1, hour: 12 }, new Date("2026-12-16T10:00:00Z")).toISOString()).toBe("2026-12-16T11:00:00.000Z");
    expect(nextRun({ frequency: "weekly", weekday: 3, day_of_month: 1, hour: 8 }, new Date("2026-12-16T10:00:00Z")).toISOString()).toBe("2026-12-23T07:00:00.000Z");
  });
  it("monatlich über den Jahreswechsel, Sommerzeit", () => {
    expect(nextRun({ frequency: "monthly", weekday: 1, day_of_month: 1, hour: 8 }, new Date("2026-12-16T10:00:00Z")).toISOString()).toBe("2027-01-01T07:00:00.000Z");
    expect(nextRun({ frequency: "monthly", weekday: 1, day_of_month: 15, hour: 8 }, new Date("2026-06-01T00:00:00Z")).toISOString()).toBe("2026-06-15T06:00:00.000Z");
  });
  it("liegt immer strikt in der Zukunft", () => {
    const t = new Date("2026-12-21T07:00:00Z");
    expect(nextRun({ frequency: "weekly", weekday: 1, day_of_month: 1, hour: 8 }, t).getTime()).toBeGreaterThan(t.getTime());
  });
  it("Standard-Zeitraum", () => { expect(defaultPresetFor("weekly")).toBe("last_week"); expect(defaultPresetFor("monthly")).toBe("last_month"); });
});

describe("Kacheln", () => {
  it("Darstellungen passen zur Kennzahl", () => {
    expect(kindsFor(METRIC_BY_ID.get("revenue")!)).toContain("line");
    expect(kindsFor(METRIC_BY_ID.get("revenue")!)).not.toContain("pie");
    expect(kindsFor(METRIC_BY_ID.get("time_by_customer")!)).toContain("pie");
    expect(kindsFor(METRIC_BY_ID.get("time_by_customer")!)).not.toContain("line");
    expect(kindsFor(METRIC_BY_ID.get("pipeline_weighted")!)).toEqual(["number", "table"]);
  });
  it("prüft und bereinigt", () => {
    const r = validateTiles([{ id: "a", metric: "revenue", kind: "line", title: "  Umsatz  ", w: 3 }, { id: "a", metric: "tasks_done", kind: "number" }]);
    expect(r.ok && r.tiles.map((t) => [t.id, t.w, t.title])).toEqual([["a", 3, "Umsatz"], ["ax", 1, undefined]]);
    expect(validateTiles([{ metric: "gibtsnicht", kind: "number" }]).ok).toBe(false);
    expect(validateTiles([{ metric: "revenue", kind: "pie" }]).ok).toBe(false);
    expect(validateTiles(Array.from({ length: 25 }, () => ({ metric: "revenue", kind: "number" }))).ok).toBe(false);
    expect(validateTiles("x").ok).toBe(false);
  });
  it("alle Kennzahlen haben eindeutige IDs und mindestens zwei Darstellungen", () => {
    expect(new Set(METRICS.map((m) => m.id)).size).toBe(METRICS.length);
    for (const m of METRICS) expect(kindsFor(m).length).toBeGreaterThanOrEqual(2);
  });
});

describe("CSV und Texte", () => {
  it("entschärft Formeln, maskiert Trennzeichen, BOM", () => {
    const c = toCsv([["a;b", '=HYPERLINK("x")'], ["@x", 5]]);
    expect(c.startsWith("﻿")).toBe(true);
    expect(c).toContain('"a;b";"\'=HYPERLINK(""x"")"');
    expect(c).toContain("'@x;5");
  });
  it("Zeilen aus Ergebnis: Cent → Euro", () => {
    const def = METRIC_BY_ID.get("revenue")!;
    const rows = resultToCsvRows(def, { metric: "revenue", unit: "cents", shape: "series", snapshot: false, total: 300, previous: 100, change: 200, series: [{ key: "2026-12-01", value: 300 }], previousSeries: [{ key: "2026-11-01", value: 100 }] });
    expect(rows[1]).toEqual(["2026-12-01", 3, 1]);
  });
  it("formatiert Werte deutsch", () => {
    expect(fmtValue("cents", 123456)).toMatch(/1\.234,56/);
    expect(fmtValue("minutes", 150)).toBe("2 h 30 min");
    expect(fmtValue("count", 1234)).toBe("1.234");
  });
  it("beschreibt ein Ergebnis mit Vergleich und Top-Zeilen", () => {
    const def = METRIC_BY_ID.get("time_by_customer")!;
    const t = describeResult(def, { metric: def.id, unit: "minutes", shape: "breakdown", snapshot: false, total: 180, previous: 120, change: 50, scope: "own", rows: [{ key: "a", label: "Acme", value: 120 }, { key: "b", label: "Beta", value: 60 }] });
    expect(t).toContain("+50 %"); expect(t).toContain("- Acme: 2 h"); expect(t).toContain("nur deine eigenen");
  });
  it("addDays", () => { expect(addDays("2026-12-31", 1)).toBe("2027-01-01"); });
});

describe("Claude-Werkzeuge", () => {
  it("sind registriert, deutsch beschrieben, Versand braucht Freigabe", () => {
    const names = tools.map((t) => t.name);
    expect(names).toEqual(expect.arrayContaining(["report_metrics", "report_query", "report_summary", "report_dashboards", "report_schedule"]));
    expect(tools.find((t) => t.name === "report_schedule")!.needsApproval).toBe(true);
    expect(tools.filter((t) => t.name !== "report_schedule").every((t) => !t.needsApproval)).toBe(true);
    for (const t of tools) expect(t.description.length).toBeGreaterThan(30);
  });
  it("report_metrics listet alle Kennzahlen", async () => {
    const r: any = await tools.find((t) => t.name === "report_metrics")!.run({ userId: "u", actorId: "u", viaAgent: true }, {});
    expect(r).toHaveLength(METRICS.length);
  });
});
