import { describe, it, expect } from "vitest";
import { de } from "../../web/src/i18n/de";
import { en } from "../../web/src/i18n/en";
import { translate, placeholders, detectLang, interpolate } from "../../web/src/i18n/index";

describe("Web-i18n: Konsistenz de/en", () => {
  it("en enthält keine Schlüssel, die in de fehlen – und umgekehrt", () => {
    const d = new Set(Object.keys(de)), e = new Set(Object.keys(en));
    expect([...e].filter((k) => !d.has(k))).toEqual([]);
    expect([...d].filter((k) => !e.has(k))).toEqual([]);
  });
  it("Platzhalter stimmen in beiden Sprachen überein", () => {
    const bad = Object.keys(de).filter((k) => en[k] !== undefined && JSON.stringify(placeholders(de[k])) !== JSON.stringify(placeholders(en[k])));
    expect(bad).toEqual([]);
  });
  it("keine leeren Texte", () => {
    expect(Object.entries(de).filter(([, v]) => !v.trim())).toEqual([]);
    expect(Object.entries(en).filter(([, v]) => !v.trim())).toEqual([]);
  });
  it("Pluralformen sind vollständig (_one braucht _other)", () => {
    for (const dict of [de, en]) for (const k of Object.keys(dict)) if (k.endsWith("_one")) expect(dict[k.replace(/_one$/, "_other")]).toBeTruthy();
  });
  it("hat genug Schlüssel", () => { expect(Object.keys(en).length).toBeGreaterThan(2500); });
});

describe("Web-i18n: Funktionen", () => {
  it("fällt auf Deutsch und dann auf den Schlüssel zurück", () => {
    expect(translate("en", "auth.anmelden")).toBe(en["auth.anmelden"]);
    expect(translate("de", "auth.anmelden")).toBe(de["auth.anmelden"]);
    expect(translate("en", "gibt.es.nicht")).toBe("gibt.es.nicht");
  });
  it("setzt Platzhalter ein", () => {
    expect(interpolate("Hallo {name}!", { name: "Anna" })).toBe("Hallo Anna!");
    expect(interpolate("Hallo {name}!", {})).toBe("Hallo {name}!");
  });
  it("Plural nach Sprache", () => {
    expect(translate("de", "plural.items", { count: 1 })).toBe("1 Eintrag");
    expect(translate("de", "plural.items", { count: 3 })).toBe("3 Einträge");
    expect(translate("en", "plural.items", { count: 1 })).toBe("1 item");
    expect(translate("en", "plural.items", { count: 0 })).toBe("0 items");
    expect(translate("en", "plural.items", { count: 5 })).toBe("5 items");
  });
  it("erkennt die Browsersprache; Deutsch ist Fallback; Automation bleibt deutsch", () => {
    expect(detectLang({ languages: ["en-US", "de"] })).toBe("en");
    expect(detectLang({ languages: ["fr-FR", "de-DE"] })).toBe("de");
    expect(detectLang({ languages: ["fr-FR"] })).toBe("de");
    expect(detectLang({ languages: ["en-GB"], webdriver: true })).toBe("de");
    expect(detectLang({})).toBe("de");
  });
});
