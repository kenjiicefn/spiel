import { describe, it, expect } from "vitest";
import { matchWord, disallowedLink, linkHosts, countMentions, evaluateRules, SpamTracker, normalizeText, ruleInput, type Rule } from "../src/lib/automod.js";

const rule = (o: Partial<Rule> & Pick<Rule, "kind">): Rule => ({ id: "r", name: "Regel", config: {}, action: "block", timeout_minutes: 10, enabled: true, ...o });

describe("Auto-Mod: Wörter", () => {
  it("findet ganze Wörter, nicht Teile", () => {
    expect(matchWord("Das ist Scheiße", ["scheisse", "scheiße"])).toBe("scheiße");
    expect(matchWord("Passwort ändern", ["ass"], true)).toBeNull();
    expect(matchWord("Passwort ändern", ["ass"], false)).toBe("ass");
  });
  it("ignoriert Groß-/Kleinschreibung, Akzente und unsichtbare Zeichen", () => {
    expect(matchWord("BÄD wörd", ["bad"])).toBe("bad");
    expect(matchWord("b​ad", ["bad"])).toBe("bad");
    expect(normalizeText("Ａbc")).toBe("abc");
  });
  it("Sonderzeichen in Wörtern sind keine Regex (kein ReDoS / Fehler)", () => {
    expect(() => matchWord("test", ["(a+)+$", "[", "\\"])).not.toThrow();
    expect(matchWord("a (b) c", ["(b)"])).toBe("(b)");
  });
});

describe("Auto-Mod: Links", () => {
  it("erkennt Links mit und ohne Schema", () => {
    expect(linkHosts("sieh https://www.Example.com/a?b=1 und foo.de/x")).toEqual(["example.com", "foo.de"]);
    expect(linkHosts("Datei notizen.txt und v1.2")).toEqual([]);
  });
  it("erlaubte Domains inkl. Unterdomains", () => {
    expect(disallowedLink("https://docs.nexus.app/x", ["nexus.app"])).toBeNull();
    expect(disallowedLink("https://evilnexus.app", ["nexus.app"])).toBe("evilnexus.app");
    expect(disallowedLink("https://nexus.app.evil.com", ["nexus.app"])).toBe("nexus.app.evil.com");
    expect(disallowedLink("kein link", [])).toBeNull();
    expect(disallowedLink("http://a.io", [])).toBe("a.io");
  });
});

describe("Auto-Mod: Erwähnungen & Spam", () => {
  it("zählt Erwähnungen", () => { expect(countMentions("@a1 @b2 @everyone <@x9>")).toBe(4); });
  it("Spam-Rate im Zeitfenster", () => {
    const t = new SpamTracker();
    const rules = [rule({ kind: "spam", config: { max: 3, seconds: 10 } })];
    const send = (now: number) => evaluateRules(rules, { content: "hi", key: "g:u", now }, t);
    expect(send(0)).toBeNull(); expect(send(1000)).toBeNull(); expect(send(2000)).toBeNull();
    expect(send(3000)?.reason).toMatch(/kurzer Zeit/);
    expect(send(20_000)).toBeNull(); // Fenster abgelaufen
    expect(evaluateRules(rules, { content: "hi", key: "g:other", now: 3000 }, t)).toBeNull(); // andere Person
  });
});

describe("Auto-Mod: evaluateRules", () => {
  it("überspringt deaktivierte Regeln, erste Verletzung gewinnt", () => {
    const t = new SpamTracker();
    const rules = [rule({ kind: "words", enabled: false, config: { words: ["x"] } }), rule({ id: "b", name: "Links", kind: "links" }), rule({ id: "c", kind: "mentions", config: { max: 1 } })];
    expect(evaluateRules(rules, { content: "x", key: "k", now: 0 }, t)).toBeNull();
    expect(evaluateRules(rules, { content: "https://a.com", key: "k", now: 0 }, t)?.rule.id).toBe("b");
    expect(evaluateRules(rules, { content: "@aa @bb", key: "k", now: 0 }, t)?.rule.id).toBe("c");
  });
});

describe("Auto-Mod: Eingabe", () => {
  it("verlangt Wörter für Wort-Regeln und begrenzt Größen", () => {
    expect(ruleInput.safeParse({ name: "a", kind: "words", config: {} }).success).toBe(false);
    expect(ruleInput.safeParse({ name: "a", kind: "words", config: { words: ["x"] } }).success).toBe(true);
    expect(ruleInput.safeParse({ name: "a", kind: "spam", config: { max: 1000 } }).success).toBe(false);
    expect(ruleInput.safeParse({ name: "a", kind: "words", config: { words: ["x".repeat(41)] } }).success).toBe(false);
    expect(ruleInput.safeParse({ name: "a", kind: "bogus" }).success).toBe(false);
  });
});
