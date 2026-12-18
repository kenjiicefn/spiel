import { describe, it, expect } from "vitest";
import { localizeError, acceptsEnglish, EN_ERRORS } from "../src/lib/i18n.js";

describe("server i18n", () => {
  it("erkennt Englisch am Accept-Language-Header", () => {
    expect(acceptsEnglish("en-US,en;q=0.9")).toBe(true);
    expect(acceptsEnglish("de-DE,de;q=0.9,en;q=0.5")).toBe(false);
    expect(acceptsEnglish(undefined)).toBe(false);
  });
  it("übersetzt bekannte Meldungen nur für Englisch", () => {
    expect(localizeError("Keine Berechtigung", "en")).toBe("You don't have permission");
    expect(localizeError("Keine Berechtigung", "de")).toBe("Keine Berechtigung");
    expect(localizeError("Unbekannte Meldung", "en")).toBe("Unbekannte Meldung");
  });
  it("hat Platzhalter-freie Einträge", () => { for (const [k, v] of Object.entries(EN_ERRORS)) { expect(k).toBeTruthy(); expect(v).toBeTruthy(); } });
});
