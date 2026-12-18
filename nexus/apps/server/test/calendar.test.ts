import { describe, expect, it } from "vitest";
import {
  buildIcs, expandOccurrences, findFreeSlot, foldLine, parseDateInput, parseIcs, summarizeTime, toCsv, untilFromDate, wallClock, zonedToUtc,
} from "../src/modules/calendar/logic.js";

const iso = (d: Date) => d.toISOString();

describe("Zeitzonen", () => {
  it("rechnet Berliner Wanduhrzeit in UTC um (Winter/Sommer)", () => {
    expect(new Date(zonedToUtc(2026, 12, 14, 10, 0, 0, "Europe/Berlin")).toISOString()).toBe("2026-12-14T09:00:00.000Z");
    expect(new Date(zonedToUtc(2026, 7, 1, 10, 0, 0, "Europe/Berlin")).toISOString()).toBe("2026-07-01T08:00:00.000Z");
  });
  it("liest Eingaben ohne Offset als Ortszeit, Datum als ganztägig", () => {
    expect(iso(parseDateInput("2026-12-14T10:30", "Europe/Berlin")!.date)).toBe("2026-12-14T09:30:00.000Z");
    expect(parseDateInput("2026-12-14", "Europe/Berlin")).toMatchObject({ dateOnly: true });
    expect(iso(parseDateInput("2026-12-14T10:30:00Z", "Europe/Berlin")!.date)).toBe("2026-12-14T10:30:00.000Z");
    expect(parseDateInput("quatsch", "UTC")).toBeNull();
  });
});

describe("Serien-Expansion", () => {
  const base = { start: "2026-12-01T09:00:00.000Z", end: "2026-12-01T10:00:00.000Z", tz: "Europe/Berlin" };
  it("einzelner Termin nur, wenn er das Fenster berührt", () => {
    expect(expandOccurrences(base, new Date("2026-12-01T00:00Z"), new Date("2026-12-02T00:00Z"))).toHaveLength(1);
    expect(expandOccurrences(base, new Date("2026-12-02T00:00Z"), new Date("2026-12-03T00:00Z"))).toHaveLength(0);
  });
  it("täglich mit Ende (inklusiv) und ausgelassenen Tagen", () => {
    const until = untilFromDate("2026-12-05", "Europe/Berlin", false);
    const occ = expandOccurrences({ ...base, recurrence: "daily", recurrence_until: until, exdates: ["2026-12-03T09:00:00.000Z"] },
      new Date("2026-11-01T00:00Z"), new Date("2027-01-01T00:00Z"));
    expect(occ.map((o) => iso(o.start).slice(0, 10))).toEqual(["2026-12-01", "2026-12-02", "2026-12-04", "2026-12-05"]);
    expect(occ[0].end.getTime() - occ[0].start.getTime()).toBe(3600_000);
  });
  it("wöchentlich behält 10 Uhr Ortszeit über die Zeitumstellung", () => {
    const occ = expandOccurrences({ start: "2027-03-22T09:00:00.000Z", end: "2027-03-22T10:00:00.000Z", tz: "Europe/Berlin", recurrence: "weekly" },
      new Date("2027-03-20T00:00Z"), new Date("2027-04-10T00:00Z"));
    expect(occ.map((o) => iso(o.start))).toEqual(["2027-03-22T09:00:00.000Z", "2027-03-29T08:00:00.000Z", "2027-04-05T08:00:00.000Z"]);
    for (const o of occ) expect(wallClock(o.start.getTime(), "Europe/Berlin").h).toBe(10);
  });
  it("monatlich am 31. überspringt kurze Monate", () => {
    const occ = expandOccurrences({ start: "2027-01-31T00:00:00.000Z", end: "2027-02-01T00:00:00.000Z", all_day: true, recurrence: "monthly" },
      new Date("2027-01-01T00:00Z"), new Date("2027-06-01T00:00Z"));
    expect(occ.map((o) => iso(o.start).slice(0, 10))).toEqual(["2027-01-31", "2027-03-31", "2027-05-31"]);
  });
  it("findet Vorkommen alter Serien weit in der Zukunft ohne Abbruch", () => {
    const occ = expandOccurrences({ ...base, start: "2020-01-01T09:00:00.000Z", end: "2020-01-01T09:30:00.000Z", recurrence: "daily" },
      new Date("2026-12-10T00:00Z"), new Date("2026-12-12T00:00Z"));
    expect(occ).toHaveLength(2);
  });
  it("mehrtägige Termine überlappen in das Fenster hinein", () => {
    const occ = expandOccurrences({ start: "2026-12-01T00:00:00.000Z", end: "2026-12-04T00:00:00.000Z", all_day: true, recurrence: "weekly" },
      new Date("2026-12-09T00:00Z"), new Date("2026-12-10T00:00Z"));
    expect(occ.map((o) => iso(o.start).slice(0, 10))).toEqual(["2026-12-08"]);
  });
});

describe("ICS-Export", () => {
  const ics = buildIcs([
    { id: "e1", title: "Kundentermin; Müller, Teil 1", description: "Zeile 1\nZeile 2", location: "Büro", start: "2026-12-14T09:00:00Z", end: "2026-12-14T10:00:00Z", reminder_minutes: 15 },
    { id: "e2", title: "Urlaub", start: "2026-12-24T00:00:00Z", end: "2026-12-27T00:00:00Z", all_day: true },
    { id: "e3", title: "Weekly", start: "2026-12-07T09:00:00Z", end: "2026-12-07T09:30:00Z", tz: "Europe/Berlin", recurrence: "weekly", recurrence_until: "2027-02-01T22:59:59Z", exdates: ["2026-12-21T09:00:00Z"] },
  ], { name: "Team", now: new Date("2026-12-01T00:00:00Z") });
  it("erzeugt gültige VEVENTs mit CRLF, Escaping und Alarm", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3);
    expect(ics).toContain("SUMMARY:Kundentermin\\; Müller\\, Teil 1");
    expect(ics).toContain("DESCRIPTION:Zeile 1\\nZeile 2");
    expect(ics).toContain("DTSTART:20261214T090000Z");
    expect(ics).toContain("TRIGGER:-PT15M");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261224");
    expect(ics).toContain("DTEND;VALUE=DATE:20261227");
    expect(ics).toContain("DTSTART;TZID=Europe/Berlin:20261207T100000");
    expect(ics).toContain("RRULE:FREQ=WEEKLY;UNTIL=20270201T225959Z");
    expect(ics).toContain("EXDATE;TZID=Europe/Berlin:20261221T100000");
  });
  it("faltet lange Zeilen auf 75 Oktette", () => {
    const f = foldLine("DESCRIPTION:" + "ä".repeat(100));
    for (const l of f.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(f.replace(/\r\n /g, "")).toBe("DESCRIPTION:" + "ä".repeat(100));
  });
  it("Rundreise: Export → Import ergibt dieselben Termine", () => {
    const back = parseIcs(ics, "Europe/Berlin");
    expect(back).toHaveLength(3);
    expect(back[0]).toMatchObject({ title: "Kundentermin; Müller, Teil 1", description: "Zeile 1\nZeile 2", location: "Büro", all_day: false, reminder_minutes: 15 });
    expect(iso(back[0].start)).toBe("2026-12-14T09:00:00.000Z");
    expect(back[1]).toMatchObject({ all_day: true });
    expect(iso(back[1].end)).toBe("2026-12-27T00:00:00.000Z");
    expect(back[2]).toMatchObject({ recurrence: "weekly" });
    expect(iso(back[2].start)).toBe("2026-12-07T09:00:00.000Z");
  });
});

describe("ICS-Import", () => {
  const src = [
    "BEGIN:VCALENDAR", "VERSION:2.0",
    "BEGIN:VTIMEZONE", "TZID:Europe/Berlin", "BEGIN:STANDARD", "DTSTART:19701025T030000", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "END:STANDARD", "END:VTIMEZONE",
    "BEGIN:VEVENT", "UID:a@x", "DTSTART;TZID=Europe/Berlin:20261215T140000", "DTEND;TZID=Europe/Berlin:20261215T153000",
    "SUMMARY:Planung mit sehr langem Titel der über die Grenze von fünfundsiebzig Zeichen hinaus",
    " geht", "DESCRIPTION:Agenda\\n- Punkt", "LOCATION:Raum 1", "BEGIN:VALARM", "TRIGGER:-PT10M", "DESCRIPTION:Alarmtext", "END:VALARM", "END:VEVENT",
    "BEGIN:VEVENT", "UID:b@x", "DTSTART;VALUE=DATE:20261220", "SUMMARY:Ganztag", "END:VEVENT",
    "BEGIN:VEVENT", "UID:c@x", "DTSTART:20261216T080000Z", "DURATION:PT45M", "SUMMARY:Dauer", "RRULE:FREQ=DAILY;COUNT=3", "END:VEVENT",
    "BEGIN:VEVENT", "UID:d@x", "DTSTART;TZID=W. Europe Standard Time:20261217T090000", "DTEND;TZID=W. Europe Standard Time:20261217T100000", "SUMMARY:Outlook", "END:VEVENT",
    "BEGIN:VEVENT", "UID:e@x", "DTSTART:20261218T090000", "SUMMARY:Abgesagt", "STATUS:CANCELLED", "END:VEVENT",
    "BEGIN:VEVENT", "SUMMARY:Ohne Start", "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const ev = parseIcs(src, "Europe/Berlin");
  it("liest Zeitzonen, Faltung, Escapes und Alarme", () => {
    expect(ev.map((e) => e.uid)).toEqual(["a@x", "b@x", "c@x", "d@x"]);
    expect(ev[0].title).toBe("Planung mit sehr langem Titel der über die Grenze von fünfundsiebzig Zeichen hinausgeht");
    expect(iso(ev[0].start)).toBe("2026-12-15T13:00:00.000Z");
    expect(iso(ev[0].end)).toBe("2026-12-15T14:30:00.000Z");
    expect(ev[0]).toMatchObject({ description: "Agenda\n- Punkt", location: "Raum 1", reminder_minutes: 10, tz: "Europe/Berlin" });
  });
  it("ganztägig ohne Ende = ein Tag", () => {
    expect(ev[1]).toMatchObject({ all_day: true, title: "Ganztag" });
    expect(iso(ev[1].end)).toBe("2026-12-21T00:00:00.000Z");
  });
  it("DURATION und RRULE", () => {
    expect(iso(ev[2].end)).toBe("2026-12-16T08:45:00.000Z");
    expect(ev[2].recurrence).toBe("daily");
  });
  it("Windows-Zeitzonen aus Outlook", () => {
    expect(iso(ev[3].start)).toBe("2026-12-17T08:00:00.000Z");
  });
});

describe("findFreeSlot", () => {
  const tz = "Europe/Berlin";
  it("nimmt 9 Uhr am nächsten Werktag, wenn frei", () => {
    // Sa 12.12.2026 → Mo 14.12. 9:00 Ortszeit
    const s = findFreeSlot([], { from: new Date("2026-12-12T10:00:00Z"), to: new Date("2026-12-20T00:00:00Z"), durationMinutes: 60, tz });
    expect(iso(s!.start)).toBe("2026-12-14T08:00:00.000Z");
  });
  it("umgeht belegte Zeiten und rundet auf 15 min", () => {
    const busy = [
      { start: "2026-12-14T08:00:00Z", end: "2026-12-14T09:10:00Z" }, // 9:00–10:10
      { start: "2026-12-14T09:30:00Z", end: "2026-12-14T11:00:00Z" }, // 10:30–12:00
    ];
    const s = findFreeSlot(busy, { from: new Date("2026-12-14T07:00:00Z"), to: new Date("2026-12-20T00:00:00Z"), durationMinutes: 30, tz });
    expect(iso(s!.start)).toBe("2026-12-14T11:00:00.000Z"); // 10:15–10:45 kollidiert → 12:00
  });
  it("beginnt nicht in der Vergangenheit und nicht nach 18 Uhr", () => {
    const s = findFreeSlot([], { from: new Date("2026-12-14T16:50:00Z"), to: new Date("2026-12-20T00:00:00Z"), durationMinutes: 30, tz }); // 17:50
    expect(iso(s!.start)).toBe("2026-12-15T08:00:00.000Z");
  });
  it("gibt null zurück, wenn nichts passt", () => {
    expect(findFreeSlot([], { from: new Date("2026-12-14T08:00:00Z"), to: new Date("2026-12-15T00:00:00Z"), durationMinutes: 600, tz })).toBeNull();
  });
});

describe("Zeiterfassung", () => {
  it("summiert Minuten, abrechenbar, Beträge und schneidet auf den Zeitraum zu", () => {
    const from = new Date("2026-12-07T00:00:00Z"), to = new Date("2026-12-14T00:00:00Z"), now = new Date("2026-12-10T12:00:00Z");
    const s = summarizeTime([
      { user_id: "a", project_label: "Website", start: "2026-12-08T09:00:00Z", end: "2026-12-08T11:00:00Z", billable: true, rate_cents: 9000 },
      { user_id: "b", project_label: "", start: "2026-12-08T09:00:00Z", end: "2026-12-08T09:30:00Z", billable: false },
      { user_id: "a", project_label: "Website", start: "2026-12-10T11:00:00Z", end: null, billable: true }, // läuft seit 1 h
      { user_id: "a", project_label: "Alt", start: "2026-12-06T23:00:00Z", end: "2026-12-07T01:00:00Z", billable: true }, // halb im Zeitraum
    ], from, to, now, "UTC");
    expect(s.totalMinutes).toBe(120 + 30 + 60 + 60);
    expect(s.billableMinutes).toBe(240);
    expect(s.billableCents).toBe(18000);
    expect(s.byUser).toEqual([{ user_id: "a", minutes: 240, billableMinutes: 240 }, { user_id: "b", minutes: 30, billableMinutes: 0 }]);
    expect(s.byProject[0]).toEqual({ project: "Website", minutes: 180 });
    expect(s.byProject.find((p) => p.project === "Ohne Projekt")?.minutes).toBe(30);
    expect(s.byDay.map((d) => d.day)).toEqual(["2026-12-07", "2026-12-08", "2026-12-10"]);
  });
  it("CSV mit Semikolon, Quoting und Schutz vor Formeln", () => {
    const c = toCsv([["a;b", 'sag "hi"', "=SUMME(A1)", 3]]);
    expect(c).toBe('﻿"a;b";"sag ""hi""";"\'=SUMME(A1)";3\r\n');
  });
});
