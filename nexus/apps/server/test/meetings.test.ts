import { describe, expect, it } from "vitest";
import {
  parseClock, fmtClock, parseTranscript, formatTranscript, normalizeSummary, matchAssignees, protocolMarkdown, chatMarkdown, summaryInstruction,
  canViewContent, canDelete, canContribute, shouldAutoEnd, makeLimiter, searchTextOf, cleanText, EMPTY_CALL_END_MS, MAX_LIVE_MS, type Summary,
} from "../src/modules/meetings/logic.js";
import { parseTypes, SEARCH_TYPES } from "../src/lib/searchLogic.js";
import { tools } from "../src/modules/meetings/tools.js";

describe("Besprechungen: Zeitangaben", () => {
  it("liest Uhrzeiten in mehreren Schreibweisen", () => {
    expect(parseClock("01:02:03")).toBe(3_723_000);
    expect(parseClock("02:03")).toBe(123_000);
    expect(parseClock("00:00:04,500")).toBe(4500);
    expect(parseClock("1:02:03.5")).toBe(3_723_500);
    expect(parseClock("abc")).toBeNull();
    expect(parseClock("12")).toBeNull();
  });
  it("formatiert HH:MM:SS", () => { expect(fmtClock(3_723_000)).toBe("01:02:03"); expect(fmtClock(null)).toBe(""); });
});

describe("Besprechungen: Transkript einlesen", () => {
  it("erkennt „[Zeit] Name: Text“", () => {
    const r = parseTranscript("[00:00:05] Anna: Willkommen.\n[00:01:20] Ben Müller: Wir starten mit dem Budget.", "Ich");
    expect(r).toEqual([{ speaker: "Anna", text: "Willkommen.", offsetMs: 5000 }, { speaker: "Ben Müller", text: "Wir starten mit dem Budget.", offsetMs: 80_000 }]);
  });
  it("erkennt „Name (Zeit): Text“ und „Zeit Name: Text“", () => {
    const r = parseTranscript("Anna (01:05): Hallo\n02:10 Ben: Hi", "x");
    expect(r.map((x) => [x.speaker, x.offsetMs])).toEqual([["Anna", 65_000], ["Ben", 130_000]]);
  });
  it("Folgezeilen gehören zum letzten Sprecher, reiner Text zum Standardsprecher", () => {
    const r = parseTranscript("Anna: Erste Zeile\nzweite Zeile ohne Namen\n\nBen: Antwort", "Ich");
    expect(r.map((x) => x.speaker)).toEqual(["Anna", "Anna", "Ben"]);
    const plain = parseTranscript("Das ist ein Satz.\nNoch einer.", "Ich");
    expect(plain.every((x) => x.speaker === "Ich")).toBe(true);
    expect(plain).toHaveLength(2);
  });
  it("liest WebVTT mit Sprecher-Tags und SRT", () => {
    const vtt = "WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.000\n<v Anna>Guten Morgen\nzusammen</v>\n\n2\n00:00:04.000 --> 00:00:06.000\n<v Ben>Hallo";
    const r = parseTranscript(vtt, "x");
    expect(r).toEqual([{ speaker: "Anna", text: "Guten Morgen zusammen", offsetMs: 1000 }, { speaker: "Ben", text: "Hallo", offsetMs: 4000 }]);
    const srt = "1\n00:00:01,000 --> 00:00:02,000\nHallo Welt\n\n2\n00:00:03,500 --> 00:00:04,000\nZweiter Text";
    const s = parseTranscript(srt, "Ich");
    expect(s.map((x) => [x.text, x.offsetMs])).toEqual([["Hallo Welt", 1000], ["Zweiter Text", 3500]]);
  });
  it("entfernt Steuerzeichen, begrenzt Längen, ignoriert URLs als Sprecher", () => {
    const r = parseTranscript("Anna: Hi\u0000 du\nhttps://example.com/x: Test", "x");
    expect(r[0].text).toBe("Hi du");
    expect(r.some((x) => x.speaker === "https")).toBe(false);
    expect(cleanText("a".repeat(5000), 100)).toHaveLength(100);
  });
  it("formatTranscript: Uhrzeit, Notizen, Kürzung in der Mitte", () => {
    const t0 = new Date("2026-01-01T10:00:00Z");
    const segs = [
      { speaker_name: "Anna", text: "Hallo", source: "speech" as const, spoken_at: new Date("2026-01-01T10:00:05Z"), offset_ms: null },
      { speaker_name: "Ben", text: "Merke Budget", source: "note" as const, spoken_at: new Date("2026-01-01T10:01:00Z"), offset_ms: 60_000 },
      { speaker_name: "Cleo", text: "aus Datei", source: "upload" as const, spoken_at: new Date("2026-02-01T00:00:00Z"), offset_ms: null },
    ];
    expect(formatTranscript(segs, t0).split("\n")).toEqual(["[00:00:05] Anna: Hallo", "[00:01:00] Ben (Notiz): Merke Budget", "Cleo: aus Datei"]);
    const long = formatTranscript(Array.from({ length: 300 }, (_, i) => ({ ...segs[0], text: `Satz ${i} `.repeat(5) })), t0, 2000);
    expect(long.length).toBeLessThan(2200); expect(long).toContain("gekürzt");
  });
});

describe("Besprechungen: Zusammenfassung", () => {
  it("normalisiert Claude-Ausgaben (auch deutsche Schlüssel, JSON-Text)", () => {
    const s = normalizeSummary({ zusammenfassung: " Kurz. ", beschluesse: ["- A", "2. B"], offene_fragen: "Wer?\nWann?", aufgaben: [{ titel: "Angebot senden", verantwortlich: "Anna", due: "2026-12-24", prioritaet: "hoch" }, "Plain", { title: "" }] });
    expect(s.summary).toBe("Kurz."); expect(s.decisions).toEqual(["A", "B"]); expect(s.open_questions).toEqual(["Wer?", "Wann?"]);
    expect(s.tasks).toHaveLength(2);
    expect(s.tasks[0]).toMatchObject({ title: "Angebot senden", assignee_name: "Anna", due_date: "2026-12-24", priority: 3, task_id: null });
    expect(normalizeSummary(JSON.stringify({ summary: "x" })).summary).toBe("x");
  });
  it("verwirft ungültige Daten und leere Ergebnisse", () => {
    expect(() => normalizeSummary({})).toThrow();
    expect(() => normalizeSummary(null)).toThrow();
    const s = normalizeSummary({ summary: "x", tasks: [{ title: "T", due_date: "morgen", priority: 99 }] });
    expect(s.tasks[0].due_date).toBeNull(); expect(s.tasks[0].priority).toBe(4);
  });
  it("ordnet Verantwortliche eindeutig Mitgliedern zu", () => {
    const members = [{ id: "u1", username: "anna", display_name: "Anna Schmidt" }, { id: "u2", username: "ben", display_name: "Ben Weber", nick: "Benny" }, { id: "u3", username: "anja", display_name: "Anja Koch" }];
    const t = (n: string | null) => ({ title: "x", assignee_id: null, assignee_name: n, due_date: null, priority: 0, notes: "", task_id: null });
    const r = matchAssignees([t("Anna"), t("benny"), t("An"), t("Unbekannt"), t(null), t("@ben")], members);
    expect(r.map((x) => x.assignee_id)).toEqual(["u1", "u2", null, null, null, "u2"]);   // „An“ ist mehrdeutig
  });
  it("Suchtext enthält Titel, Zusammenfassung, Beschlüsse, Fragen und Aufgaben", () => {
    const s: Summary = { summary: "Preis", decisions: ["Erhöhung"], open_questions: ["Wann?"], tasks: [{ title: "Mail", assignee_id: null, assignee_name: null, due_date: null, priority: 0, notes: "", task_id: null }] };
    expect(searchTextOf("Titel", s)).toBe("Titel\nPreis\nErhöhung\nWann?\nMail");
  });
});

describe("Besprechungen: Protokoll & Prompt", () => {
  const s: Summary = { summary: "Wir sprachen über Preise.", decisions: ["Preis steigt"], open_questions: ["Wer informiert Kunden?"], tasks: [{ title: "Mail an Kunden", assignee_id: "u1", assignee_name: "Anna", due_date: "2026-12-24", priority: 2, notes: "", task_id: null }] };
  const inp = { title: "Preisrunde", startedAt: "2026-12-01T09:00:00Z", endedAt: "2026-12-01T09:30:00Z", participants: ["Anna", "Ben"], summary: s };
  it("Markdown mit allen Abschnitten, Transkript nur auf Wunsch", () => {
    const md = protocolMarkdown(inp);
    expect(md).toContain("# Preisrunde"); expect(md).toContain("(30 Min.)"); expect(md).toContain("## Beschlüsse"); expect(md).toContain("- [ ] Mail an Kunden – Anna (bis 24.12.2026)");
    expect(md).not.toContain("## Transkript");
    expect(protocolMarkdown({ ...inp, transcript: "Anna: Hi" })).toContain("## Transkript");
  });
  it("Chat-Nachricht passt in 4000 Zeichen", () => {
    const big = { ...inp, summary: { ...s, summary: "wort ".repeat(2000) } };
    expect(chatMarkdown(big).length).toBeLessThanOrEqual(4000);
    expect(chatMarkdown(inp, "https://x")).toContain("https://x");
  });
  it("Prompt nennt die ID, die Werkzeuge und verbietet das Anlegen von Aufgaben", () => {
    const p = summaryInstruction("abc123", "Test", "2026-12-16");
    expect(p).toContain("Besprechungs-ID abc123"); expect(p).toContain("meeting_read"); expect(p).toContain("meeting_save_summary"); expect(p).toMatch(/KEINE Aufgaben/);
  });
});

describe("Besprechungen: Rechte & Automatik", () => {
  const f = (o: Partial<Parameters<typeof canViewContent>[0]> = {}) => ({ isMember: true, isCreator: false, consent: null, isAdmin: false, ...o });
  it("Inhalt sehen: nur Ersteller und Zugestimmte (auch Widerrufene), nie Abgelehnte/Außenstehende/Admins", () => {
    expect(canViewContent(f({ consent: "granted" }))).toBe(true);
    expect(canViewContent(f({ consent: "withdrawn" }))).toBe(true);
    expect(canViewContent(f({ isCreator: true }))).toBe(true);
    expect(canViewContent(f({ consent: "declined" }))).toBe(false);
    expect(canViewContent(f())).toBe(false);
    expect(canViewContent(f({ isAdmin: true }))).toBe(false);
    expect(canViewContent(f({ isMember: false, consent: "granted" }))).toBe(false);
  });
  it("Löschen: Ersteller oder Admin", () => {
    expect(canDelete(f({ isCreator: true }))).toBe(true); expect(canDelete(f({ isAdmin: true }))).toBe(true);
    expect(canDelete(f({ consent: "granted" }))).toBe(false); expect(canDelete(f({ isAdmin: true, isMember: false }))).toBe(false);
  });
  it("Beitragen nur mit Zustimmung", () => {
    expect(canContribute(f({ consent: "granted" }))).toBe(true);
    expect(canContribute(f({ consent: "withdrawn" }))).toBe(false); expect(canContribute(f({ consent: "declined" }))).toBe(false);
    expect(canContribute(f({ isCreator: true, consent: null }))).toBe(true); expect(canContribute(f({ isCreator: true, consent: "withdrawn" }))).toBe(false);
  });
  it("Automatisch beenden: leerer Call nach 3 Minuten, nie länger als 14 Stunden", () => {
    const t0 = 1_000_000_000;
    expect(shouldAutoEnd({ startedAt: t0, emptySince: null }, t0 + 60_000)).toBeNull();
    expect(shouldAutoEnd({ startedAt: t0, emptySince: t0 }, t0 + EMPTY_CALL_END_MS - 1)).toBeNull();
    expect(shouldAutoEnd({ startedAt: t0, emptySince: t0 }, t0 + EMPTY_CALL_END_MS)).toBe("empty");
    expect(shouldAutoEnd({ startedAt: t0, emptySince: null }, t0 + MAX_LIVE_MS + 1)).toBe("too_long");
  });
  it("Limiter lässt je Fenster nur max. Anfragen durch", () => {
    const ok = makeLimiter(3, 1000);
    expect([ok("a", 0), ok("a", 1), ok("a", 2), ok("a", 3), ok("b", 3), ok("a", 1500)]).toEqual([true, true, true, false, true, true]);
  });
});

describe("Besprechungen: Suche & Werkzeuge", () => {
  it("globale Suche kennt den Typ „meeting“ samt deutschen Aliasen", () => {
    expect(SEARCH_TYPES).toContain("meeting");
    expect(parseTypes("besprechungen")).toEqual(["meeting"]); expect(parseTypes("protokoll,aufgaben")).toEqual(["task", "meeting"]);
  });
  it("Claude-Werkzeuge: Namen, Pflichtfelder, Freigabe nur beim Anlegen von Aufgaben", () => {
    const by = Object.fromEntries(tools.map((t) => [t.name, t]));
    expect(Object.keys(by).sort()).toEqual(["meeting_create_tasks", "meeting_list", "meeting_read", "meeting_save_summary", "meeting_search"]);
    expect(by.meeting_create_tasks.needsApproval).toBe(true);
    expect(by.meeting_save_summary.needsApproval).toBeFalsy();    // sonst blockiert der Abo-Lauf auf einer Freigabe
    expect(by.meeting_save_summary.input_schema.required).toEqual(["meeting_id", "summary"]);
    expect(by.meeting_search.input_schema.required).toEqual(["query"]);
  });
});
