import { describe, expect, it } from "vitest";
import {
  automationInput, compare, evalConditions, render, getPath, parseCron, cronMatches, nextSchedule, scheduleDueNow, loopBlock, matchesTrigger, redact, clipEvent,
  neutralizeMentions, sampleEvent, TRIGGER_TYPES, fieldsFor, TEMPLATES, MAX_DEPTH, addDays, localDateTime, parseChain, templateVars,
} from "../src/modules/automations/logic.js";
import { sealActions, unsealActions, publicActions, MASK } from "../src/modules/automations/service.js";
import { assertPublicUrl } from "../src/modules/integrations/safeHttp.js";
import { tools } from "../src/modules/automations/tools.js";

describe("Bedingungen", () => {
  it("vergleicht Texte ohne Beachtung der Groß-/Kleinschreibung und Zahlen numerisch", () => {
    expect(compare("eq", "Gewonnen", "gewonnen")).toBe(true);
    expect(compare("eq", "10", "10,0")).toBe(true);
    expect(compare("gt", 119000, "1000")).toBe(true);
    expect(compare("gt", "9", "10")).toBe(false);          // numerisch, nicht lexikographisch
    expect(compare("lt", "2026-01-02", "2026-02-01")).toBe(true);   // Datumstexte
    expect(compare("contains", "Das ist DRINGEND", "dringend")).toBe(true);
    expect(compare("not_contains", "hallo", "x")).toBe(true);
    expect(compare("starts_with", "RE-2026-1", "re-")).toBe(true);
    expect(compare("ends_with", "a.pdf", ".pdf")).toBe(true);
    expect(compare("empty", undefined, "")).toBe(true);
    expect(compare("not_empty", "x", "")).toBe(true);
    expect(compare("in_list", "angebot", "lead, Angebot ,gewonnen")).toBe(true);
    expect(compare("contains", "abc", "")).toBe(false);
  });
  it("UND / ODER", () => {
    const p = { task: { priority: 3, title: "Rechnung prüfen" } };
    const rules = [{ field: "task.priority", op: "gte" as const, value: "3" }, { field: "task.title", op: "contains" as const, value: "angebot" }];
    expect(evalConditions({ mode: "all", rules }, p).ok).toBe(false);
    expect(evalConditions({ mode: "any", rules }, p).ok).toBe(true);
    expect(evalConditions({ mode: "all", rules: [] }, p).ok).toBe(true);
    expect(evalConditions({ mode: "all", rules }, p).results.map((r) => r.ok)).toEqual([true, false]);
  });
  it("getPath ist gegen Prototyp-Zugriffe gesperrt", () => {
    expect(getPath({ a: { b: [{ c: 5 }] } }, "a.b[0].c")).toBe(5);
    expect(getPath({}, "__proto__.polluted")).toBeUndefined();
    expect(getPath({ a: 1 }, "constructor.name")).toBeUndefined();
    expect(getPath({ a: 1 }, "toString")).toBeUndefined();
  });
});

describe("Vorlagen-Texte", () => {
  it("setzt Variablen ein, fehlende werden leer", () => {
    expect(render("Hallo {{ customer.name }}, {{x.y}}!", { customer: { name: "Erika" } })).toBe("Hallo Erika, !");
    expect(templateVars("{{a.b}} und {{c}} {{a.b}}")).toEqual(["a.b", "c"]);
  });
  it("entschärft Erwähnungen in eingesetzten Werten, nicht im Vorlagentext", () => {
    expect(render("{{m}}", { m: "@everyone <@&123> @here <@u1>" })).not.toMatch(/@everyone|@here|<@/);
    expect(neutralizeMentions("@everyone")).toContain("​");
    expect(render("@here {{m}}", { m: "x" })).toBe("@here x");
  });
  it("escaped JSON und URL korrekt", () => {
    const j = render('{"t":"{{t}}"}', { t: 'Sie sagte "hi"\nZeile2' }, "json");
    expect(JSON.parse(j)).toEqual({ t: 'Sie sagte "hi"\nZeile2' });
    expect(render("https://x.test/?q={{q}}", { q: "a b&c" }, "url")).toBe("https://x.test/?q=a%20b%26c");
  });
  it("kürzt sehr lange Werte", () => { expect(render("{{v}}", { v: "x".repeat(5000) }).length).toBeLessThanOrEqual(2000); });
});

describe("Zeitpläne", () => {
  it("parst Cron-Ausdrücke", () => {
    expect(parseCron("*/15 9-17 * * 1-5")).toBeTruthy();
    expect(parseCron("0 9 * * 7")).toBeTruthy();
    expect(parseCron("60 * * * *")).toBeNull();
    expect(parseCron("* * * *")).toBeNull();
    expect(parseCron("a b c d e")).toBeNull();
    expect(parseCron("0 0 31 2 *")).toBeTruthy();
  });
  it("trifft die richtige Minute in der Zeitzone", () => {
    const c = parseCron("30 9 * * 1")!;                                  // Montag 09:30
    expect(cronMatches(c, new Date("2026-12-14T08:30:00Z"), "Europe/Berlin")).toBe(true);   // Winterzeit = UTC+1
    expect(cronMatches(c, new Date("2026-12-14T09:30:00Z"), "Europe/Berlin")).toBe(false);
    expect(cronMatches(c, new Date("2026-12-15T08:30:00Z"), "Europe/Berlin")).toBe(false);  // Dienstag
  });
  it("täglich/wöchentlich", () => {
    const daily = { type: "schedule" as const, mode: "daily" as const, time: "09:00", days: [], everyMinutes: 60, cron: "", tz: "Europe/Berlin" };
    expect(scheduleDueNow(daily, new Date("2026-12-16T08:00:00Z"))).toBe(true);
    expect(scheduleDueNow(daily, new Date("2026-12-16T08:01:00Z"))).toBe(false);
    const weekly = { ...daily, mode: "weekly" as const, days: [1, 3] };
    expect(scheduleDueNow(weekly, new Date("2026-12-16T08:00:00Z"))).toBe(true);   // Mittwoch
    expect(scheduleDueNow(weekly, new Date("2026-12-17T08:00:00Z"))).toBe(false);  // Donnerstag
  });
  it("berechnet den nächsten Lauf", () => {
    const t = { type: "schedule" as const, mode: "weekly" as const, time: "09:00", days: [1], everyMinutes: 60, cron: "", tz: "Europe/Berlin" };
    expect(nextSchedule(t, new Date("2026-12-16T10:00:00Z"))?.toISOString()).toBe("2026-12-21T08:00:00.000Z");
    const c = { ...t, mode: "cron" as const, cron: "0 */6 * * *" };
    expect(nextSchedule(c, new Date("2026-12-16T10:30:00Z"))?.toISOString()).toBe("2026-12-16T11:00:00.000Z");   // 12:00 Berlin
    const i = { ...t, mode: "interval" as const, everyMinutes: 30 };
    expect(nextSchedule(i, new Date("2026-12-16T10:00:00Z"), new Date("2026-12-16T09:45:00Z"))?.toISOString()).toBe("2026-12-16T10:15:00.000Z");
  });
  it("Datumshilfen", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(localDateTime(new Date("2026-12-16T23:30:00Z"), "Europe/Berlin")).toEqual({ date: "2026-12-17", time: "00:30" });
  });
});

describe("Schleifenschutz", () => {
  it("blockiert Selbstauslösung und zu tiefe Ketten", () => {
    expect(loopBlock("a", { depth: 0, chain: [] })).toBeNull();
    expect(loopBlock("a", { depth: 1, chain: ["b"] })).toBeNull();
    expect(loopBlock("a", { depth: 2, chain: ["a", "b"] })).toMatch(/selbst/);
    expect(loopBlock("c", { depth: MAX_DEPTH, chain: ["a", "b", "x"] })).toMatch(/Tiefe/);
    expect(parseChain("a,b,,c")).toEqual(["a", "b", "c"]);
  });
});

describe("Auslöser-Filter", () => {
  const T = (o: any) => automationInput.shape.trigger.parse(o);
  it("Nachricht: Kanal und Stichwort", () => {
    const t = T({ type: "message", channelId: "c1", keywords: "dringend, eilig" });
    expect(matchesTrigger(t, "message", { message: { channel_id: "c1", content: "Bitte EILIG prüfen" } })).toBe(true);
    expect(matchesTrigger(t, "message", { message: { channel_id: "c2", content: "dringend" } })).toBe(false);
    expect(matchesTrigger(t, "message", { message: { channel_id: "c1", content: "nichts" } })).toBe(false);
    expect(matchesTrigger(T({ type: "message" }), "message", { message: { channel_id: "x", content: "" } })).toBe(true);
    expect(matchesTrigger(t, "task.created", {})).toBe(false);
  });
  it("Deal-Phase und Kunde", () => {
    expect(matchesTrigger(T({ type: "deal.stage", stage: "gewonnen" }), "deal.stage", { deal: { stage: "gewonnen" } })).toBe(true);
    expect(matchesTrigger(T({ type: "deal.stage", stage: "gewonnen" }), "deal.stage", { deal: { stage: "lead" } })).toBe(false);
    expect(matchesTrigger(T({ type: "customer.created", kind: "company" }), "customer.created", { customer: { kind: "contact" } })).toBe(false);
  });
});

describe("Schemas", () => {
  const ok = { name: "Test", trigger: { type: "invoice.paid" }, actions: [{ type: "message", channelId: "c", text: "Hi" }] };
  it("akzeptiert eine gültige Automation und setzt Standardwerte", () => {
    const r = automationInput.parse(ok);
    expect(r.maxPerHour).toBe(60); expect(r.conditions.mode).toBe("all"); expect(r.actions[0].id).toBeTruthy();
  });
  it("lehnt Unsinn ab", () => {
    expect(() => automationInput.parse({ ...ok, actions: [] })).toThrow();
    expect(() => automationInput.parse({ ...ok, trigger: { type: "nope" } })).toThrow();
    expect(() => automationInput.parse({ ...ok, actions: Array.from({ length: 11 }, () => ok.actions[0]) })).toThrow();
    expect(() => automationInput.parse({ ...ok, trigger: { type: "schedule", mode: "cron", cron: "x" } })).toThrow();
    expect(() => automationInput.parse({ ...ok, trigger: { type: "schedule", mode: "weekly", days: [] } })).toThrow();
    expect(() => automationInput.parse({ ...ok, trigger: { type: "schedule", tz: "Mars/Olympus" } })).toThrow();
    expect(() => automationInput.parse({ ...ok, conditions: { rules: [{ field: "a b", op: "eq", value: "" }] } })).toThrow();
    expect(() => automationInput.parse({ ...ok, maxPerHour: 0 })).toThrow();
    expect(() => automationInput.parse({ ...ok, actions: [{ type: "http", url: "x", headers: [{ name: "Bad Header", value: "1" }] }] })).toThrow();
  });
  it("alle Vorlagen sind gültig (mit Kanal)", () => {
    for (const t of TEMPLATES) {
      const actions = t.actions.map((a: any) => ("channelId" in a ? { ...a, channelId: "c1" } : a));
      expect(() => automationInput.parse({ name: t.id, trigger: t.trigger, conditions: t.conditions, actions }), t.id).not.toThrow();
    }
  });
  it("jeder Auslöser hat Felder und ein Beispiel-Ereignis", () => {
    for (const t of TRIGGER_TYPES) { expect(fieldsFor(t).length).toBeGreaterThan(2); expect(Object.keys(sampleEvent(t)).length).toBeGreaterThan(2); }
  });
});

describe("Geheimnisse", () => {
  const act: any = { id: "h1", type: "http", onError: "stop", method: "POST", url: "https://hooks.example.com/services/SECRET", headers: [{ name: "Authorization", value: "Bearer abc123" }], body: "", bodyMode: "json" };
  it("versiegelt URL und Header, gibt Header nie zurück", () => {
    const [stored] = sealActions([act]) as any[];
    expect(JSON.stringify(stored)).not.toContain("abc123");
    expect(JSON.stringify(stored)).not.toContain("SECRET");
    const pub = publicActions([stored], false)[0];
    expect(pub.headers[0].value).toBe(MASK); expect(pub.url).toBe(MASK);
    expect(publicActions([stored], true)[0].url).toBe(act.url);
    expect(JSON.stringify(publicActions([stored], true))).not.toContain("abc123");
    expect((unsealActions([stored])[0] as any).headers[0].value).toBe("Bearer abc123");
  });
  it("übernimmt unveränderte (maskierte) Werte beim Speichern", () => {
    const [stored] = sealActions([act]) as any[];
    const [again] = sealActions([{ ...act, url: MASK, headers: [{ name: "authorization", value: MASK }] }], [stored]) as any[];
    expect((unsealActions([again])[0] as any).headers[0].value).toBe("Bearer abc123");
    expect((unsealActions([again])[0] as any).url).toBe(act.url);
    expect(() => sealActions([{ ...act, headers: [{ name: "X-New", value: MASK }] }], [stored])).toThrow();
  });
  it("schwärzt Geheimnisse in Protokolldaten", () => {
    const r: any = redact({ user: "a", password: "x", nested: { api_key: "k", Authorization: "Bearer z", ok: 1 }, list: [{ token: "t" }] });
    expect(JSON.stringify(r)).not.toMatch(/"x"|"k"|Bearer|"t"/);
    expect(r.nested.ok).toBe(1);
    expect(JSON.stringify(clipEvent({ big: "x".repeat(50000) }))).toBeTruthy();
    expect((clipEvent(Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`k${i}`, "y".repeat(400)]))) as any)._gekürzt).toBe(true);
  });
});

describe("SSRF-Schutz der HTTP-Aktion", () => {
  it.each(["http://127.0.0.1/", "http://localhost:3000/x", "http://169.254.169.254/latest/meta-data", "http://10.0.0.5/", "http://192.168.1.1/", "http://[::1]/", "http://[::ffff:127.0.0.1]/", "http://metadata.internal/", "http://user:pw@example.com/", "ftp://example.com/", "file:///etc/passwd", "http://0.0.0.0/", "http://100.64.0.1/"])("blockiert %s", (u) => {
    expect(() => assertPublicUrl(u)).toThrow();
  });
  it("erlaubt öffentliche Adressen", () => { expect(assertPublicUrl("https://example.com/hook?a=1").hostname).toBe("example.com"); });
});

describe("Claude-Werkzeuge", () => {
  it("haben Namen, deutsche Beschreibungen, und gefährliche verlangen Freigabe", () => {
    const by = new Map(tools.map((t) => [t.name, t]));
    for (const n of ["list_automations", "automation_runs", "test_automation", "create_automation", "enable_automation", "delete_automation"]) expect(by.get(n)?.description.length).toBeGreaterThan(20);
    expect(by.get("create_automation")!.needsApproval).toBe(true);
    expect(by.get("enable_automation")!.needsApproval).toBe(true);
    expect(by.get("delete_automation")!.needsApproval).toBe(true);
    expect(by.get("list_automations")!.needsApproval).toBeFalsy();
    expect(by.get("test_automation")!.needsApproval).toBeFalsy();
  });
});
