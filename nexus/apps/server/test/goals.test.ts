import { describe, expect, it } from "vitest";
import {
  krFraction, goalProgress, elapsedFraction, paceOf, milestoneState, revenueMath, cumulative, periodStart, periodEnd, stepPeriod, isPeriodStart, addMonths,
  normalizeKr, krInput, goalInput, checkPeriod, checkWeek, checkinInput, fmtWeekDe, MIN_PROJECTION_DAYS,
} from "../src/modules/goals/logic.js";
import { KR_METRICS, KR_METRIC_BY_ID } from "../src/modules/goals/metrics.js";
import { METRIC_BY_ID } from "../src/modules/reports/logic.js";

describe("Key-Result-Fortschritt", () => {
  it("rechnet Anteil Start → Ziel", () => {
    expect(krFraction(0, 100, 25)).toBe(0.25);
    expect(krFraction(10, 20, 15)).toBe(0.5);
    expect(krFraction(0, 100, 150)).toBe(1.5);
    expect(krFraction(0, 100, -5)).toBe(0);
  });
  it("kann fallende Ziele (weniger ist besser)", () => {
    expect(krFraction(20, 5, 10)).toBeCloseTo(10 / 15);
    expect(krFraction(20, 5, 5)).toBe(1);
    expect(krFraction(20, 5, 25)).toBe(0);
  });
  it("Start = Ziel und ungültige Werte brechen nichts", () => {
    expect(krFraction(5, 5, 5)).toBe(1);
    expect(krFraction(5, 5, 4)).toBe(0);
    expect(krFraction(0, 10, NaN)).toBe(0);
  });
  it("Zielfortschritt = Mittel, je Key Result bei 100 % gedeckelt", () => {
    expect(goalProgress([])).toBeNull();
    expect(goalProgress([1.5, 0.5])).toBe(0.75);
    expect(goalProgress([0, 0.4])).toBeCloseTo(0.2);
  });
});

describe("Tempo-Einordnung", () => {
  const s = "2026-01-01", e = "2026-01-31";
  it("Zeitanteil", () => {
    expect(elapsedFraction(s, e, "2025-12-31")).toBe(0);
    expect(elapsedFraction(s, e, "2026-01-01")).toBeCloseTo(1 / 31);
    expect(elapsedFraction(s, e, "2026-02-10")).toBe(1);
  });
  it("erreicht, im Plan, hinterher, verpasst, nicht gestartet", () => {
    expect(paceOf(null, s, e, "2026-01-10")).toBe("no_krs");
    expect(paceOf(1, s, e, "2026-01-10")).toBe("achieved");
    expect(paceOf(0.4, s, e, "2026-01-16")).toBe("behind");
    expect(paceOf(0.45, s, e, "2026-01-16")).toBe("on_track");
    expect(paceOf(0.9, s, e, "2026-02-02")).toBe("missed");
    expect(paceOf(0, s, e, "2025-12-20")).toBe("not_started");
  });
});

describe("Meilenstein-Zustand", () => {
  it("done / überfällig / bald / später", () => {
    expect(milestoneState("done", "2020-01-01", "2026-01-10")).toBe("done");
    expect(milestoneState("open", "2026-01-09", "2026-01-10")).toBe("overdue");
    expect(milestoneState("in_progress", "2026-01-10", "2026-01-10")).toBe("soon");
    expect(milestoneState("open", "2026-01-17", "2026-01-10")).toBe("soon");
    expect(milestoneState("open", "2026-01-18", "2026-01-10")).toBe("later");
  });
});

describe("Zeiträume (Monat/Quartal)", () => {
  it("Beginn, Ende, Schritte", () => {
    expect(periodStart("quarter", "2026-11-17")).toBe("2026-10-01");
    expect(periodStart("quarter", "2026-03-31")).toBe("2026-01-01");
    expect(periodEnd("quarter", "2026-10-01")).toBe("2026-12-31");
    expect(periodEnd("month", "2026-02-01")).toBe("2026-02-28");
    expect(periodEnd("month", "2028-02-01")).toBe("2028-02-29");
    expect(stepPeriod("quarter", "2026-01-01", -1)).toBe("2025-10-01");
    expect(stepPeriod("month", "2026-12-01", 1)).toBe("2027-01-01");
    expect(addMonths("2026-11-01", 2)).toBe("2027-01-01");
  });
  it("erkennt gültige Anfänge", () => {
    expect(isPeriodStart("month", "2026-05-01")).toBe(true);
    expect(isPeriodStart("month", "2026-05-02")).toBe(false);
    expect(isPeriodStart("quarter", "2026-04-01")).toBe(true);
    expect(isPeriodStart("quarter", "2026-05-01")).toBe(false);
  });
});

describe("Umsatz-Rechnung (Ist, Ziel, lineare Hochrechnung)", () => {
  const base = { start: "2026-04-01", end: "2026-04-30" };
  it("rechnet linear aus dem bisherigen Tempo", () => {
    const m = revenueMath({ ...base, today: "2026-04-10", actualCents: 100_000, targetCents: 400_000 });
    expect(m.state).toBe("running"); expect(m.elapsed_days).toBe(10); expect(m.total_days).toBe(30);
    expect(m.projection_cents).toBe(300_000); expect(m.projection_note).toBe("ok");
    expect(m.gap_cents).toBe(300_000); expect(m.fraction).toBe(0.25);
    expect(m.needed_per_day_cents).toBe(15_000);
  });
  it("zeigt zu Beginn keine Hochrechnung", () => {
    const m = revenueMath({ ...base, today: `2026-04-0${MIN_PROJECTION_DAYS - 1}`, actualCents: 50_000, targetCents: null });
    expect(m.projection_cents).toBeNull(); expect(m.projection_note).toBe("too_early");
    expect(m.gap_cents).toBeNull(); expect(m.needed_per_day_cents).toBeNull();
  });
  it("vergangene und künftige Zeiträume", () => {
    const past = revenueMath({ ...base, today: "2026-06-01", actualCents: 123, targetCents: 1000 });
    expect(past.state).toBe("past"); expect(past.projection_cents).toBe(123); expect(past.projection_note).toBe("period_over"); expect(past.needed_per_day_cents).toBeNull();
    const fut = revenueMath({ ...base, today: "2026-03-01", actualCents: 0, targetCents: 1000 });
    expect(fut.state).toBe("future"); expect(fut.projection_cents).toBeNull(); expect(fut.elapsed_days).toBe(0);
  });
  it("Ziel schon übertroffen: nötige Tagesleistung 0", () => {
    const m = revenueMath({ ...base, today: "2026-04-20", actualCents: 500_000, targetCents: 400_000 });
    expect(m.needed_per_day_cents).toBe(0); expect(m.gap_cents).toBe(-100_000);
  });
  it("laufende Summe endet am angegebenen Tag", () => {
    const c = cumulative([{ day: "2026-04-01", cents: 10 }, { day: "2026-04-02", cents: 5 }, { day: "2026-04-03", cents: 7 }], "2026-04-02");
    expect(c.map((x) => x.cum)).toEqual([10, 15]);
  });
});

describe("Eingabe-Prüfung", () => {
  it("Metrik-Katalog verweist nur auf vorhandene Berichts-Kennzahlen (keine eigene Logik)", () => {
    for (const m of KR_METRICS) if (m.report) expect(METRIC_BY_ID.has(m.report), m.id).toBe(true);
    expect(KR_METRICS.filter((m) => m.report == null).map((m) => m.id)).toEqual(["customers"]);
  });
  it("automatische Key Results übernehmen die Einheit aus dem Katalog", () => {
    const k = normalizeKr(krInput.parse({ title: "Umsatz", unit: "count", target_value: 10000000, source: "revenue_paid" }));
    expect(k.unit).toBe("cents"); expect(k.source).toBe("revenue_paid");
    expect(KR_METRIC_BY_ID.get("customers")!.unit).toBe("count");
  });
  it("lehnt unbekannte Kennzahl und Start = Ziel ab", () => {
    expect(() => normalizeKr(krInput.parse({ title: "x", target_value: 5, source: "gibtsnicht" }))).toThrow(/Unbekannte/);
    expect(() => normalizeKr(krInput.parse({ title: "x", start_value: 5, target_value: 5 }))).toThrow(/nicht gleich/);
    expect(() => krInput.parse({ title: "x", target_value: Infinity })).toThrow();
  });
  it("Zeitraum von Zielen", () => {
    expect(() => checkPeriod("2026-02-01", "2026-01-01")).toThrow();
    expect(() => checkPeriod("2020-01-01", "2026-01-01")).toThrow(/zu lang/);
    expect(() => checkPeriod("2026-01-01", "2026-03-31")).not.toThrow();
    expect(goalInput.safeParse({ title: "", period_start: "2026-01-01", period_end: "2026-01-02" }).success).toBe(false);
    expect(goalInput.safeParse({ title: "A", period_start: "2026-13-01", period_end: "2026-01-02" }).success).toBe(false);
  });
  it("Check-in-Wochen: nur Montage, nicht Zukunft, nicht ewig her", () => {
    const today = "2026-12-17"; // Donnerstag, Montag = 14.12.
    expect(() => checkWeek("2026-12-14", today)).not.toThrow();
    expect(() => checkWeek("2026-12-15", today)).toThrow(/Montag/);
    expect(() => checkWeek("2026-12-21", today)).toThrow(/kommende/);
    expect(() => checkWeek("2026-01-05", today)).toThrow(/lange/);
    expect(checkinInput.safeParse({ went_well: "", stuck: "", focus: "" }).success).toBe(false);
    expect(checkinInput.safeParse({ stuck: "Blocker" }).success).toBe(true);
    expect(fmtWeekDe("2026-12-14")).toBe("14.12.2026 – 20.12.2026");
  });
});
