import { describe, it, expect } from "vitest";
import { parseTypes, tokenize, likePattern, makeSnippet, highlight, scoreText, recencyBonus, visibleChannels, plain, MAX_TOKENS, SEARCH_TYPES } from "../src/lib/searchLogic.js";
import { AttemptLimiter } from "../src/lib/authSecurity.js";
import { SEARCH_RATE } from "../src/lib/searchLogic.js";
import { P, ALL } from "../src/lib/perms.js";
// Reine Palette-Logik der Weboberfläche (keine React-Abhängigkeit)
import { parseQuery, matchQuick, splitName, parseEventQuick } from "../../web/src/search/parse.js";

describe("Suchtypen", () => {
  it("leer = alle, Aliase deutsch und englisch, Unbekanntes ignoriert", () => {
    expect(parseTypes(undefined)).toEqual([...SEARCH_TYPES]);
    expect(parseTypes("")).toEqual([...SEARCH_TYPES]);
    expect(parseTypes("aufgaben")).toEqual(["task"]);
    expect(parseTypes("Kunden")).toEqual(["company", "contact"]);
    expect(parseTypes("task, rechnungen termine")).toEqual(["task", "document", "event"]);
    expect(parseTypes("quatsch")).toEqual([...SEARCH_TYPES]);
    expect(parseTypes(["wiki", "dateien"])).toEqual(["wiki", "file"]);
  });
});

describe("Suchwörter", () => {
  it("zerlegt, entfernt Duplikate und Steuerzeichen, begrenzt Anzahl und Länge", () => {
    expect(tokenize("  Max   Muster  ")).toEqual(["Max", "Muster"]);
    expect(tokenize("a A a")).toEqual(["a"]);
    expect(tokenize("x\u0000y\n z")).toEqual(["x", "y", "z"]);
    expect(tokenize("1 2 3 4 5 6 7 8 9")).toHaveLength(MAX_TOKENS);
    expect(tokenize("a".repeat(500))[0].length).toBeLessThanOrEqual(64);
    expect(tokenize(undefined)).toEqual([]);
    expect(tokenize(42 as any)).toEqual([]);
  });
  it("LIKE-Sonderzeichen werden wörtlich gesucht", () => {
    expect(likePattern("100%")).toBe("%100\\%%");
    expect(likePattern("a_b")).toBe("%a\\_b%");
    expect(likePattern("a\\b")).toBe("%a\\\\b%");
    expect(likePattern("'; DROP TABLE x;--")).toBe("%'; DROP TABLE x;--%"); // Parameter, nie Text im SQL
  });
});

describe("Ausschnitt mit Hervorhebung", () => {
  it("markiert alle Suchwörter, schneidet um den ersten Treffer, ohne HTML zu erzeugen", () => {
    const text = "Lorem ipsum ".repeat(30) + "Der Zitronenfalter fliegt über die Wiese " + "dolor sit amet ".repeat(20);
    const segs = makeSnippet(text, ["zitronenfalter", "wiese"], 120);
    expect(segs[0].t).toBe("…");
    expect(segs.filter((s) => s.h).map((s) => s.t)).toEqual(["Zitronenfalter", "Wiese"]);
    expect(segs.map((s) => s.t).join("").length).toBeLessThan(160);
  });
  it("Eingaben mit Regex- und HTML-Zeichen bleiben Text", () => {
    const segs = makeSnippet("Preis (brutto) <script>alert(1)</script> a.b", ["(brutto)", "<script>", ".*"], 200);
    expect(segs.filter((s) => s.h).map((s) => s.t)).toEqual(["(brutto)", "<script>"]);
    expect(segs.map((s) => s.t).join("")).toContain("<script>alert(1)</script>"); // unverändert als Text – die Oberfläche escaped
    expect(() => highlight("x", ["[", "(", "\\"])).not.toThrow();
  });
  it("leerer Text, keine Treffer", () => {
    expect(makeSnippet("", ["a"])).toEqual([]);
    expect(makeSnippet("Hallo Welt", ["xyz"])).toEqual([{ t: "Hallo Welt" }]);
    expect(highlight("Hallo", [])).toEqual([{ t: "Hallo" }]);
    expect(highlight("Hallo Hallo", ["hallo"]).filter((s) => s.h)).toHaveLength(2);
  });
  it("Markdown wird zu Klartext", () => {
    expect(plain("**fett** [Link](http://x) `code`\n> Zitat <@u1>")).toBe("fett Link code Zitat @…");
  });
});

describe("Ranking", () => {
  it("Titel-Treffer schlägt Text-Treffer; Wortanfang schlägt Mitte", () => {
    const t = ["angebot"];
    expect(scoreText("Angebot", "", t)).toBeGreaterThan(scoreText("Neues Angebot", "", t));
    expect(scoreText("Neues Angebot", "", t)).toBeGreaterThan(scoreText("Preisangebot", "", t));
    expect(scoreText("Preisangebot", "", t)).toBeGreaterThan(scoreText("Irgendwas", "hier steht angebot", t));
    expect(scoreText("Irgendwas", "nichts", t)).toBe(0);
  });
  it("frische Treffer bekommen einen kleinen Bonus", () => {
    const now = Date.now();
    expect(recencyBonus(new Date(now), now)).toBeGreaterThan(recencyBonus(new Date(now - 90 * 86400000), now));
    expect(recencyBonus(null)).toBe(0);
    expect(recencyBonus("quatsch")).toBe(0);
  });
});

describe("Kanal-Sichtbarkeit (Rechte-Kern der Suche)", () => {
  const base = { userId: "u", ownerId: "owner", everyoneRoleId: "g", everyonePerms: P.VIEW_CHANNEL | P.SEND_MESSAGES, memberRoles: [] as { id: string; permissions: number }[], timedOut: false };
  const chans = [
    { id: "open", type: "text", parent_id: null }, { id: "priv", type: "text", parent_id: null }, { id: "cat", type: "category", parent_id: null },
    { id: "thread-priv", type: "thread", parent_id: "priv" }, { id: "thread-open", type: "thread", parent_id: "open" },
  ];
  const ov = [{ channel_id: "priv", target_id: "g", allow: 0, deny: P.VIEW_CHANNEL }];
  it("private Kanäle und deren Threads sind für Fremde unsichtbar, Kategorien nie Inhalt", () => {
    const v = visibleChannels(chans, ov, base);
    expect([...v].sort()).toEqual(["open", "thread-open"]);
  });
  it("Override für die Person oder eine Rolle öffnet den Kanal (auch den Thread)", () => {
    expect(visibleChannels(chans, [...ov, { channel_id: "priv", target_id: "u", allow: P.VIEW_CHANNEL, deny: 0 }], base).has("priv")).toBe(true);
    expect(visibleChannels(chans, [...ov, { channel_id: "priv", target_id: "u", allow: P.VIEW_CHANNEL, deny: 0 }], base).has("thread-priv")).toBe(true);
    expect(visibleChannels(chans, [...ov, { channel_id: "priv", target_id: "r1", allow: P.VIEW_CHANNEL, deny: 0 }], { ...base, memberRoles: [{ id: "r1", permissions: 0 }] }).has("priv")).toBe(true);
    expect(visibleChannels(chans, [...ov, { channel_id: "priv", target_id: "r1", allow: P.VIEW_CHANNEL, deny: 0 }], base).has("priv")).toBe(false);
  });
  it("Besitzer und Administratoren sehen alles; ohne Server-Recht nichts", () => {
    expect(visibleChannels(chans, ov, { ...base, userId: "owner" }).has("priv")).toBe(true);
    expect(visibleChannels(chans, ov, { ...base, memberRoles: [{ id: "adm", permissions: P.ADMINISTRATOR }] }).has("priv")).toBe(true);
    expect(visibleChannels(chans, [], { ...base, everyonePerms: 0 }).size).toBe(0);
  });
  it("Timeout lässt nur Ansehen übrig (Sichtbarkeit bleibt)", () => {
    expect(visibleChannels(chans, ov, { ...base, timedOut: true }).has("open")).toBe(true);
    expect(ALL & P.VIEW_CHANNEL).toBe(P.VIEW_CHANNEL);
  });
});

describe("Rate-Limit", () => {
  it("sperrt nach dem Limit pro Nutzer, andere Nutzer bleiben unberührt", () => {
    const l = new AttemptLimiter({ user: { ...SEARCH_RATE } });
    const t0 = 1_000_000;
    for (let i = 0; i < SEARCH_RATE.max; i++) { expect(l.check({ user: "a" }, t0 + i)).toBe(0); l.fail({ user: "a" }, t0 + i); }
    expect(l.check({ user: "a" }, t0 + 1000)).toBeGreaterThan(0);
    expect(l.check({ user: "b" }, t0 + 1000)).toBe(0);
    expect(l.check({ user: "a" }, t0 + SEARCH_RATE.windowMs + SEARCH_RATE.max + 5)).toBe(0);
  });
});

describe("Palette: Präfixe", () => {
  it("erkennt >, #, @ und Kürzel wie t:", () => {
    expect(parseQuery("> design")).toMatchObject({ mode: "commands", text: "design", prefix: ">" });
    expect(parseQuery("#allg")).toMatchObject({ mode: "types", types: ["channel"], text: "allg" });
    expect(parseQuery("@ben")).toMatchObject({ types: ["member"], text: "ben" });
    expect(parseQuery("t: angebot")).toMatchObject({ types: ["task"], text: "angebot", label: "Aufgaben" });
    expect(parseQuery("k:müller")).toMatchObject({ types: ["company", "contact"], text: "müller" });
    expect(parseQuery("db: lager")).toMatchObject({ types: ["row"] });
    expect(parseQuery("aufgaben: x")).toMatchObject({ types: ["task"], text: "x" });
    expect(parseQuery("rechnungen:2026")).toMatchObject({ types: ["document"] });
  });
  it("normaler Text und unbekannte Präfixe bleiben Volltext", () => {
    expect(parseQuery("hallo welt")).toMatchObject({ mode: "all", types: null, text: "hallo welt" });
    expect(parseQuery("zz: foo")).toMatchObject({ mode: "all", text: "zz: foo" });
    expect(parseQuery("Neue Aufgabe: x")).toMatchObject({ mode: "all" });
    expect(parseQuery("")).toMatchObject({ mode: "all", text: "" });
  });
});

describe("Palette: Schnellaktionen", () => {
  it("erkennt „Neue …“ mit und ohne Doppelpunkt", () => {
    expect(matchQuick("Neue Aufgabe: Angebot schreiben")).toEqual({ kind: "task", payload: "Angebot schreiben" });
    expect(matchQuick("neue aufgabe Angebot")).toEqual({ kind: "task", payload: "Angebot" });
    expect(matchQuick("Neuer Kunde: Müller GmbH")).toEqual({ kind: "company", payload: "Müller GmbH" });
    expect(matchQuick("Neuer Kunde")).toEqual({ kind: "company", payload: "" });
    expect(matchQuick("Neuer Termin: morgen 14 Uhr Call")).toEqual({ kind: "event", payload: "morgen 14 Uhr Call" });
    expect(matchQuick("Neuer Deal: Rahmenvertrag")).toEqual({ kind: "deal", payload: "Rahmenvertrag" });
    expect(matchQuick("Neuer Kontakt: Max Muster")).toEqual({ kind: "contact", payload: "Max Muster" });
    expect(matchQuick("Aufgabe neu")).toBeNull();
    expect(matchQuick("neue aufgaben")).toBeNull();
  });
  it("Namen teilen", () => {
    expect(splitName("Max Muster")).toEqual({ first_name: "Max", last_name: "Muster" });
    expect(splitName("Anna Maria Schmidt")).toEqual({ first_name: "Anna Maria", last_name: "Schmidt" });
    expect(splitName("Madonna")).toEqual({ first_name: "", last_name: "Madonna" });
  });
  it("Termin-Zeitangaben", () => {
    const now = new Date(2026, 11, 15, 10, 20); // 15.12.2026 10:20 (lokal)
    const a = parseEventQuick("morgen 14 Uhr Kundencall", now);
    expect(a.title).toBe("Kundencall");
    expect([a.start.getDate(), a.start.getHours(), a.start.getMinutes()]).toEqual([16, 14, 0]);
    expect(a.end.getTime() - a.start.getTime()).toBe(3_600_000);
    const b = parseEventQuick("heute 9:30 Planung", now); // schon vorbei → bleibt heute (explizit)
    expect([b.title, b.start.getDate(), b.start.getHours(), b.start.getMinutes()]).toEqual(["Planung", 15, 9, 30]);
    const c = parseEventQuick("Workshop", now);
    expect([c.title, c.start.getHours(), c.start.getMinutes()]).toEqual(["Workshop", 11, 0]);
    const d = parseEventQuick("3 Kunden besuchen", now); // Zahl ohne Uhr ist Teil des Titels
    expect(d.title).toBe("3 Kunden besuchen");
    expect(parseEventQuick("", now).title).toBe("Neuer Termin");
    const e = parseEventQuick("übermorgen 8.15 Frühstück", now);
    expect([e.start.getDate(), e.start.getHours(), e.start.getMinutes(), e.title]).toEqual([17, 8, 15, "Frühstück"]);
  });
});

describe("Claude-Werkzeug search_workspace", () => {
  it("ist registriert (verdrängt die ältere Teil-Suche), nur lesend, Pflichtfeld query", async () => {
    const { toolByName, checkToolInput } = await import("../src/lib/tools.js");
    const t = toolByName.get("search_workspace")!;
    expect(t).toBeTruthy();
    expect(t.description).toContain("Rechten des Nutzers");
    expect(t.needsApproval).toBeFalsy();
    expect(checkToolInput(t, {})).toContain("query");
    expect(checkToolInput(t, { query: "x", limit: 5 })).toBeNull();
  });
});
