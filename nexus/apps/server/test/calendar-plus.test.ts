import { describe, expect, it } from "vitest";
import {
  buildIcs, buildRrule, buildTimeReport, computeBookableSlots, csvCell, expandOccurrences, nthWeekdayOfMonth, normalizeHours, occurrencesBefore, parseIcs, parseRrule, resolveTzid, toCsv, weekBounds, weekStartOf,
} from "../src/modules/calendar/logic.js";

const iso = (d: Date) => d.toISOString();
const days = (o: { start: Date }[]) => o.map((x) => iso(x.start).slice(0, 10));
const win = (a: string, b: string) => [new Date(a), new Date(b)] as const;

describe("Serien: Intervall, Wochentage, Anzahl", () => {
  const base = { start: "2027-01-04T09:00:00.000Z", end: "2027-01-04T10:00:00.000Z", tz: "Europe/Berlin" }; // Montag
  it("alle 2 Wochen Mo+Mi, 6 Termine", () => {
    const occ = expandOccurrences({ ...base, recurrence: "weekly", interval: 2, byday: [1, 3], count: 6 }, ...win("2027-01-01T00:00Z", "2027-06-01T00:00Z"));
    expect(days(occ)).toEqual(["2027-01-04", "2027-01-06", "2027-01-18", "2027-01-20", "2027-02-01", "2027-02-03"]);
    expect(occ.map((o) => o.index)).toEqual([0, 1, 2, 3, 4, 5]);
  });
  it("Anzahl zählt ausgelassene Termine mit", () => {
    const occ = expandOccurrences({ ...base, recurrence: "daily", count: 4, exdates: ["2027-01-05T09:00:00.000Z"] }, ...win("2027-01-01T00:00Z", "2027-02-01T00:00Z"));
    expect(days(occ)).toEqual(["2027-01-04", "2027-01-06", "2027-01-07"]);
  });
  it("wöchentlich ohne Wochentage nimmt den Wochentag des Starts; Fenster mitten in langer Serie", () => {
    const occ = expandOccurrences({ ...base, recurrence: "weekly" }, ...win("2030-05-01T00:00Z", "2030-05-20T00:00Z"));
    expect(occ.length).toBeGreaterThan(1);
    for (const o of occ) expect(o.start.getUTCDay()).toBe(1);
  });
  it("Wochentage vor dem Startdatum der ersten Woche entfallen", () => {
    // Start Mittwoch, Mo+Mi → erste Woche nur Mi
    const occ = expandOccurrences({ start: "2027-01-06T09:00:00.000Z", end: "2027-01-06T10:00:00.000Z", tz: "Europe/Berlin", recurrence: "weekly", byday: [1, 3], count: 3 }, ...win("2027-01-01T00:00Z", "2027-03-01T00:00Z"));
    expect(days(occ)).toEqual(["2027-01-06", "2027-01-11", "2027-01-13"]);
  });
  it("monatlich am n-ten Wochentag (erster Montag, letzter Freitag)", () => {
    const first = expandOccurrences({ ...base, recurrence: "monthly", nth: 1, byday: [1] }, ...win("2027-01-01T00:00Z", "2027-05-01T00:00Z"));
    expect(days(first)).toEqual(["2027-01-04", "2027-02-01", "2027-03-01", "2027-04-05"]);
    const last = expandOccurrences({ start: "2027-01-29T09:00:00.000Z", end: "2027-01-29T10:00:00.000Z", tz: "Europe/Berlin", recurrence: "monthly", nth: -1, byday: [5] }, ...win("2027-01-01T00:00Z", "2027-05-01T00:00Z"));
    expect(days(last)).toEqual(["2027-01-29", "2027-02-26", "2027-03-26", "2027-04-30"]);
  });
  it("nthWeekdayOfMonth: 5. Montag gibt es nicht immer", () => {
    expect(nthWeekdayOfMonth(2027, 2, 1, 4)).toBe(22);
    expect(nthWeekdayOfMonth(2027, 2, 1, -1)).toBe(22);
    expect(nthWeekdayOfMonth(2027, 3, 1, -1)).toBe(29);
  });
  it("jährlich, mit Intervall und Schaltjahr", () => {
    const y = expandOccurrences({ start: "2027-03-15T00:00:00.000Z", end: "2027-03-16T00:00:00.000Z", all_day: true, recurrence: "yearly", interval: 2 }, ...win("2027-01-01T00:00Z", "2033-01-01T00:00Z"));
    expect(days(y)).toEqual(["2027-03-15", "2029-03-15", "2031-03-15"]);
    const leap = expandOccurrences({ start: "2028-02-29T00:00:00.000Z", end: "2028-03-01T00:00:00.000Z", all_day: true, recurrence: "yearly" }, ...win("2028-01-01T00:00Z", "2033-01-01T00:00Z"));
    expect(days(leap)).toEqual(["2028-02-29", "2032-02-29"]);
  });
  it("Intervall bei täglich/monatlich", () => {
    expect(days(expandOccurrences({ ...base, recurrence: "daily", interval: 3, count: 3 }, ...win("2027-01-01T00:00Z", "2027-02-01T00:00Z")))).toEqual(["2027-01-04", "2027-01-07", "2027-01-10"]);
    expect(days(expandOccurrences({ ...base, recurrence: "monthly", interval: 3, count: 3 }, ...win("2027-01-01T00:00Z", "2028-01-01T00:00Z")))).toEqual(["2027-01-04", "2027-04-04", "2027-07-04"]);
  });
  it("behält die Ortszeit über die Zeitumstellung (alle 2 Wochen)", () => {
    const occ = expandOccurrences({ start: "2027-03-15T09:00:00.000Z", end: "2027-03-15T10:00:00.000Z", tz: "Europe/Berlin", recurrence: "weekly", interval: 2, count: 3 }, ...win("2027-03-01T00:00Z", "2027-05-01T00:00Z"));
    expect(occ.map((o) => iso(o.start))).toEqual(["2027-03-15T09:00:00.000Z", "2027-03-29T08:00:00.000Z", "2027-04-12T08:00:00.000Z"]);
  });
  it("occurrencesBefore zählt Vorkommen vor einem Zeitpunkt", () => {
    expect(occurrencesBefore({ ...base, recurrence: "weekly", byday: [1, 3], interval: 2 }, new Date("2027-01-20T00:00Z"))).toBe(3);
  });
});

describe("RRULE lesen/schreiben", () => {
  const until = (v: string) => new Date(v.replace(/^(\d{4})(\d{2})(\d{2}).*$/, "$1-$2-$3T00:00:00Z"));
  it("liest Intervall, Wochentage, Anzahl und erkennt Verluste", () => {
    expect(parseRrule("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=6", until)).toMatchObject({ recurrence: "weekly", interval: 2, byday: [1, 3], count: 6, lossy: false });
    expect(parseRrule("FREQ=MONTHLY;BYDAY=-1FR", until)).toMatchObject({ recurrence: "monthly", nth: -1, byday: [5] });
    expect(parseRrule("FREQ=MONTHLY;BYDAY=MO;BYSETPOS=2", until)).toMatchObject({ nth: 2, byday: [1] });
    expect(parseRrule("FREQ=MONTHLY;BYMONTHDAY=1,15", until)?.lossy).toBe(true);
    expect(parseRrule("FREQ=HOURLY", until)).toBeNull();
  });
  it("schreibt RRULE zurück", () => {
    expect(buildRrule({ recurrence: "weekly", interval: 2, byday: [1, 3], count: 6 })).toBe("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=6");
    expect(buildRrule({ recurrence: "monthly", nth: -1, byday: [5], until: "20271231T225959Z" })).toBe("FREQ=MONTHLY;BYDAY=-1FR;UNTIL=20271231T225959Z");
    expect(buildRrule({ recurrence: "yearly" })).toBe("FREQ=YEARLY");
  });
});

describe("ICS mit Serien-Ausnahmen", () => {
  it("Export → Import ergibt Serie, EXDATE und RECURRENCE-ID", () => {
    const ics = buildIcs([
      { id: "s", uid: "s@x", title: "Serie", start: "2027-01-04T09:00:00Z", end: "2027-01-04T10:00:00Z", tz: "Europe/Berlin", recurrence: "weekly", interval: 2, byday: [1, 3], count: 6, exdates: ["2027-01-06T09:00:00Z"] },
      { id: "x", uid: "s@x", title: "Ausnahme", start: "2027-01-06T13:00:00Z", end: "2027-01-06T14:00:00Z", tz: "Europe/Berlin", recurrence_id: "2027-01-06T09:00:00Z" },
    ], { name: "T", now: new Date("2027-01-01T00:00:00Z") });
    expect(ics).toContain("RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=6");
    expect(ics).toContain("RECURRENCE-ID;TZID=Europe/Berlin:20270106T100000");
    const back = parseIcs(ics, "Europe/Berlin");
    expect(back[0]).toMatchObject({ recurrence: "weekly", interval: 2, byday: [1, 3], count: 6 });
    expect(back[0].exdates.map(iso)).toEqual(["2027-01-06T09:00:00.000Z"]);
    expect(iso(back[1].recurrence_id!)).toBe("2027-01-06T09:00:00.000Z");
  });
  it("liest mehrere EXDATE-Zeilen, Teilnehmer und kaputte Termine robust", () => {
    const src = ["BEGIN:VCALENDAR", "BEGIN:VEVENT", "UID:a", "DTSTART:20270104T090000Z", "RRULE:FREQ=DAILY;COUNT=5", "EXDATE:20270105T090000Z,20270106T090000Z", "EXDATE:20270107T090000Z",
      "ATTENDEE;CN=A:mailto:Anna@Example.com", "ATTENDEE:mailto:nicht-gueltig", "SUMMARY:X", "END:VEVENT", "BEGIN:VEVENT", "DTSTART:murks", "END:VEVENT", "END:VCALENDAR"].join("\n");
    const ev = parseIcs(src);
    expect(ev).toHaveLength(1);
    expect(ev[0].exdates).toHaveLength(3);
    expect(ev[0].attendees).toEqual(["anna@example.com"]);
    expect(ev[0].count).toBe(5);
  });
  it("löst Zeitzonen-Pfade und Windows-Namen auf", () => {
    expect(resolveTzid("/softwarestudio.org/Olson_20011030_5/Europe/Berlin", "UTC")).toBe("Europe/Berlin");
    expect(resolveTzid("W. Europe Standard Time", "UTC")).toBe("Europe/Berlin");
    expect(resolveTzid("Quatsch/Zone", "UTC")).toBe("UTC");
  });
});

describe("Arbeitszeiten + buchbare Slots", () => {
  const hours = normalizeHours({ 1: [["9:00", "12:00"], ["13:00", "17:00"]], 2: [["09:00", "17:00"]] })!;
  const rule = { hours, tz: "Europe/Berlin", durationMin: 60, stepMin: 60 };
  const now = new Date("2027-01-03T12:00:00Z"); // Sonntag
  it("prüft Arbeitszeiten", () => {
    expect(hours["1"]).toEqual([["09:00", "12:00"], ["13:00", "17:00"]]);
    expect(normalizeHours({ 1: [["10:00", "09:00"]] })).toBeNull();
    expect(normalizeHours({ 1: [["09:00", "12:00"], ["11:00", "13:00"]] })).toBeNull();
    expect(normalizeHours({ 9: [] })).toBeNull();
  });
  it("liefert nur Zeiten innerhalb der Arbeitszeiten in der Zeitzone des Anbieters", () => {
    const s = computeBookableSlots([], rule, new Date("2027-01-04T00:00Z"), new Date("2027-01-05T00:00Z"), now);
    expect(s.map(iso)).toEqual(["2027-01-04T08:00:00.000Z", "2027-01-04T09:00:00.000Z", "2027-01-04T10:00:00.000Z", "2027-01-04T12:00:00.000Z", "2027-01-04T13:00:00.000Z", "2027-01-04T14:00:00.000Z", "2027-01-04T15:00:00.000Z"]);
  });
  it("sperrt belegte Zeiten samt Puffer, Vorlauf und Tageslimit", () => {
    const busy = [{ start: "2027-01-04T09:00:00Z", end: "2027-01-04T10:00:00Z" }];
    const r = { ...rule, bufferBeforeMin: 30, bufferAfterMin: 30 };
    const s = computeBookableSlots(busy, r, new Date("2027-01-04T00:00Z"), new Date("2027-01-05T00:00Z"), now).map(iso);
    expect(s).not.toContain("2027-01-04T08:00:00.000Z"); // endet 9:00 Berlin = 08:00Z+1h → Puffer nach kollidiert
    expect(s).not.toContain("2027-01-04T10:00:00.000Z"); // Puffer davor
    expect(s).toContain("2027-01-04T12:00:00.000Z");
    const late = computeBookableSlots([], { ...rule, minNoticeMin: 24 * 60 }, new Date("2027-01-03T00:00Z"), new Date("2027-01-06T00:00Z"), now);
    expect(late.every((d) => d.getTime() >= now.getTime() + 86_400_000)).toBe(true);
    const capped = computeBookableSlots([], { ...rule, maxPerDay: 1, existing: ["2027-01-04T08:00:00Z"] }, new Date("2027-01-04T00:00Z"), new Date("2027-01-05T00:00Z"), now);
    expect(capped).toHaveLength(0);
  });
  it("bereits gebuchte Termine der Art tragen eigene Puffer", () => {
    const r = { ...rule, bufferAfterMin: 30 };
    const s = computeBookableSlots([{ start: "2027-01-04T08:00:00Z", end: "2027-01-04T09:00:00Z" }], { ...r, existing: ["2027-01-04T08:00:00Z"] }, new Date("2027-01-04T00:00Z"), new Date("2027-01-05T00:00Z"), now).map(iso);
    expect(s[0]).toBe("2027-01-04T10:00:00.000Z");
  });
  it("beachtet max. Vorlaufzeit (Tage)", () => {
    const s = computeBookableSlots([], { ...rule, maxDaysAhead: 1 }, new Date("2027-01-03T00:00Z"), new Date("2027-02-01T00:00Z"), now);
    expect(s.map(iso)).toEqual(["2027-01-04T08:00:00.000Z", "2027-01-04T09:00:00.000Z", "2027-01-04T10:00:00.000Z"]); // nur bis Mo 12:00Z (jetzt + 1 Tag)
  });
  it("Zeitumstellung: Slots bleiben bei 9 Uhr Ortszeit", () => {
    const s = computeBookableSlots([], { ...rule, hours: { 1: [["09:00", "10:00"]] } }, new Date("2027-03-29T00:00Z"), new Date("2027-03-30T00:00Z"), new Date("2027-03-20T00:00Z"));
    expect(s.map(iso)).toEqual(["2027-03-29T07:00:00.000Z"]);
  });
});

describe("Wochen-Helfer", () => {
  it("findet den Montag und die Grenzen in der Zeitzone", () => {
    expect(weekStartOf(new Date("2027-01-10T23:30:00Z"), "Europe/Berlin")).toBe("2027-01-11");
    expect(weekStartOf(new Date("2027-01-10T20:00:00Z"), "Europe/Berlin")).toBe("2027-01-04");
    const b = weekBounds("2027-03-22", "Europe/Berlin")!;
    expect(iso(b.from)).toBe("2027-03-21T23:00:00.000Z");
    expect(iso(b.to)).toBe("2027-03-28T22:00:00.000Z"); // Zeitumstellung in der Woche
    expect(weekBounds("quatsch", "UTC")).toBeNull();
  });
});

describe("Zeitbericht", () => {
  const e = (user_id: string, user_name: string, company: string | null, project: string, h: number, billable = true, rate = 6000) => ({
    user_id, user_name, company_id: company, company_name: company, project, start: "2027-01-04T08:00:00Z", end: new Date(Date.parse("2027-01-04T08:00:00Z") + h * 3600_000).toISOString(), billable, rate_cents: rate,
  });
  const entries = [e("a", "Anna", "ACME", "Web", 2), e("b", "Ben", "ACME", "App", 1, false), e("a", "Anna", null, "Intern", 3, false), e("b", "Ben", "Zeta", "Web", 1.5)];
  it("gruppiert nach Kunde mit zweiter Ebene Projekt", () => {
    const r = buildTimeReport(entries, new Date("2027-01-01T00:00Z"), new Date("2027-02-01T00:00Z"), "customer", "project");
    expect(r.rows.map((x) => [x.label, x.minutes]).sort()).toEqual([["ACME", 180], ["Ohne Kunde", 180], ["Zeta", 90]]);
    const acme = r.rows.find((x) => x.label === "ACME")!;
    expect(acme).toMatchObject({ billableMinutes: 120, cents: 12000 });
    expect(acme.children!.map((c) => c.label)).toEqual(["Web", "App"]);
    expect(r.total).toMatchObject({ minutes: 450, billableMinutes: 210, cents: 21000 });
  });
  it("gruppiert nach Person und schneidet auf das Fenster zu", () => {
    const r = buildTimeReport(entries, new Date("2027-01-04T09:00Z"), new Date("2027-02-01T00:00Z"), "person", null);
    expect(r.rows.find((x) => x.label === "Anna")!.minutes).toBe(60 + 120); // 8–10 → ab 9 = 60; 3 h → 8–11 → ab 9 = 120
  });
});

describe("CSV-Schutz vor Formel-Injection", () => {
  it("entschärft gefährliche Anfänge, lässt Zahlen unberührt", () => {
    for (const v of ["=1+1", "+49 170 1", "-2+3", "@SUMME(A1)", "\t=1", "\r=1", " =HYPERLINK(\"x\")"]) expect(csvCell(v)).toMatch(/^"'/);
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell("-5,50")).toBe("-5,50");
    expect(csvCell("normal")).toBe("normal");
    expect(csvCell("a;b")).toBe('"a;b"');
    expect(csvCell(null)).toBe("");
    expect(toCsv([["=cmd|' /C calc'!A0", 1]])).toContain("\"'=cmd|' /C calc'!A0\"");
  });
});
