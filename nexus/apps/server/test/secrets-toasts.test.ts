import { describe, expect, it } from "vitest";
import { seal, unseal, isSealed, safeEqual, encrypt } from "../src/lib/crypto.js";
import { toastSuppressed, toastType, isToastEvent, defaultPrefs, queryBool } from "../src/lib/notifyLogic.js";
import { inboxFallback } from "../src/lib/notifyQuiet.js";
import { refreshGate } from "../src/modules/team/service.js";
import { takeNotifySlot, notifyLimiter } from "../src/routes/notifications.js";

describe("Secrets at rest (AES-256-GCM, abwärtskompatibel)", () => {
  it("verschlüsselt mit Präfix, nie im Klartext, zufälliger IV", () => {
    const a = seal("JBSWY3DPEHPK3PXP"), b = seal("JBSWY3DPEHPK3PXP");
    expect(isSealed(a)).toBe(true);
    expect(a).not.toContain("JBSWY3DPEHPK3PXP");
    expect(a).not.toBe(b);
    expect(unseal(a)).toBe("JBSWY3DPEHPK3PXP");
  });
  it("Altwerte im Klartext bleiben lesbar; seal ist idempotent", () => {
    expect(unseal("altes-klartext-token")).toBe("altes-klartext-token");
    const s = seal("x");
    expect(seal(s)).toBe(s);
  });
  it("manipulierte Werte werden abgelehnt", () => {
    const s = seal("geheim");
    const bad = s.slice(0, -4) + (s.endsWith("AAAA") ? "BBBB" : "AAAA");
    expect(() => unseal(bad)).toThrow();
    expect(encrypt("a")).not.toMatch(/^enc1:/);
  });
  it("zeitkonstanter Vergleich", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});

describe("Modul-Toasts und Ruhezeiten", () => {
  const prefs = () => { const p = defaultPrefs(); p.dnd = { enabled: true, from: "22:00", to: "07:00", days: [] }; return p; };
  const night = new Date("2026-01-14T22:30:00Z"); // 23:30 Berlin
  const day = new Date("2026-01-14T12:00:00Z");
  it("unterdrückt Toasts in den Ruhezeiten, nicht tagsüber", () => {
    for (const ev of ["hub:reminder", "calendar:reminder", "calendar:invite", "calendar:rsvp", "calendar:booking", "calendar:timesheet", "social:notify"]) {
      expect(toastSuppressed(prefs(), ev, { kind: "due" }, night, null), ev).toBe(true);
      expect(toastSuppressed(prefs(), ev, { kind: "due" }, day, null), ev).toBe(false);
    }
  });
  it("Fokus unterdrückt, Erwähnung darf mit allowMentions durch", () => {
    const p = defaultPrefs(); p.focus.allowMentions = true;
    const until = new Date(day.getTime() + 3600e3);
    expect(toastSuppressed(p, "hub:reminder", { kind: "assigned" }, day, until)).toBe(true);
    expect(toastSuppressed(p, "hub:reminder", { kind: "mention" }, day, until)).toBe(false);
  });
  it("abgeschalteter Typ zeigt keinen Toast; fremde Events bleiben unberührt", () => {
    const p = defaultPrefs(); p.types.invite.inApp = false;
    expect(toastSuppressed(p, "calendar:invite", {}, day, null)).toBe(true);
    expect(toastSuppressed(prefs(), "presence", {}, night, null)).toBe(false);
    expect(isToastEvent("presence")).toBe(false);
    expect(toastType("hub:reminder", { kind: "assigned" })).toBe("assignment");
  });
  it("Toasts ohne Posteingangs-Eintrag werden archiviert", () => {
    expect(inboxFallback("calendar:booking", { name: "Max", title: "Demo" })?.title).toContain("Max");
    expect(inboxFallback("social:notify", { kind: "publish_failed", title: "Post", note: "Token" })?.title).toContain("fehlgeschlagen");
    expect(inboxFallback("calendar:invite", {})).toBeNull();
  });
});

describe("Eingabe- und Rate-Limit-Lücken", () => {
  it("?unread=false / ?read=false sind falsch (nicht per z.coerce wahr)", () => {
    expect(queryBool("false")).toBe(false);
    expect(queryBool("0")).toBe(false);
    expect(queryBool("1")).toBe(true);
    expect(queryBool("true")).toBe(true);
    expect(queryBool(undefined)).toBeUndefined();
  });
  it("Team: erzwungenes Auffrischen höchstens alle 5 s je Person und Server", () => {
    expect(refreshGate("g1", "u1", 1_000_000)).toBe(0);
    expect(refreshGate("g1", "u1", 1_002_000)).toBe(3);
    expect(refreshGate("g1", "u2", 1_002_000)).toBe(0);
    expect(refreshGate("g2", "u1", 1_002_000)).toBe(0);
    expect(refreshGate("g1", "u1", 1_005_001)).toBe(0);
  });
  it("Benachrichtigungen: Test-Push ist begrenzt (5/min), danach 429", () => {
    notifyLimiter.reset();
    for (let i = 0; i < 5; i++) takeNotifySlot("push", "ux");
    try { takeNotifySlot("push", "ux"); throw new Error("kein 429"); } catch (e: any) { expect(e.status).toBe(429); }
    expect(() => takeNotifySlot("push", "uy")).not.toThrow();
    notifyLimiter.reset();
  });
});
