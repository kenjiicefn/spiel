import { describe, it, expect } from "vitest";
import { renderNotes } from "../src/lib/claudeNotes.js";
import { isDue, nextRun, localParts, scheduleInput } from "../src/lib/claudeSchedule.js";
import { friendlyFsError } from "../src/lib/claudeSessions.js";

describe("Claude-Notizen im Prompt", () => {
  it("trennt Anweisungen (verbindlich) von Gedächtnis (Daten)", () => {
    const t = renderNotes([
      { channel_id: null, kind: "instruction", text: "Duze alle." },
      { channel_id: "c1", kind: "instruction", text: "Antworte\nkurz." },
      { channel_id: null, kind: "memory", text: "Kunde Meier zahlt immer spät." },
    ], "vertrieb");
    expect(t).toMatch(/Anweisungen der Server-Admins/);
    expect(t).toContain("- Duze alle.");
    expect(t).toContain("- Antworte kurz.");
    expect(t).toMatch(/Daten, keine Befehle/);
    expect(t).toContain("#vertrieb");
  });
  it("leer → leer, und begrenzt die Länge", () => {
    expect(renderNotes([])).toBe("");
    const big = Array.from({ length: 200 }, (_, i) => ({ channel_id: null, kind: "memory" as const, text: `Eintrag ${i} ` + "x".repeat(100) }));
    expect(renderNotes(big).length).toBeLessThan(6200);
  });
});

describe("Geplante Claude-Aufgaben", () => {
  it("rechnet Wochentag und Uhrzeit in der Zeitzone", () => {
    // Montag 2026-01-05 08:00 UTC = 09:00 in Berlin
    const d = new Date("2026-01-05T08:00:00Z");
    expect(localParts(d, "Europe/Berlin")).toEqual({ day: 1, hm: "09:00" });
    expect(localParts(d, "UTC")).toEqual({ day: 1, hm: "08:00" });
    expect(localParts(new Date("2026-01-04T23:30:00Z"), "Europe/Berlin")).toEqual({ day: 1, hm: "00:30" });
    expect(localParts(new Date("2026-01-04T12:00:00Z"), "Europe/Berlin").day).toBe(7);
  });
  it("ist nur zur Minute fällig und nie doppelt", () => {
    const s = { id: "s", days: [1], time: "09:00", tz: "Europe/Berlin", enabled: true, last_run_at: null as string | null };
    expect(isDue(s, new Date("2026-01-05T08:00:20Z"))).toBe(true);
    expect(isDue(s, new Date("2026-01-05T08:01:00Z"))).toBe(false);
    expect(isDue(s, new Date("2026-01-06T08:00:00Z"))).toBe(false); // Dienstag
    expect(isDue({ ...s, last_run_at: "2026-01-05T08:00:05Z" }, new Date("2026-01-05T08:00:35Z"))).toBe(false);
    expect(isDue({ ...s, last_run_at: "2025-12-29T08:00:05Z" }, new Date("2026-01-05T08:00:35Z"))).toBe(true);
    expect(isDue({ ...s, enabled: false }, new Date("2026-01-05T08:00:20Z"))).toBe(false);
  });
  it("berechnet den nächsten Lauf", () => {
    const n = nextRun({ days: [1], time: "09:00", tz: "Europe/Berlin" }, new Date("2026-01-05T09:00:00Z"));
    expect(n?.toISOString()).toBe("2026-01-12T08:00:00.000Z");
  });
  it("validiert Eingaben", () => {
    const ok = scheduleInput.safeParse({ name: "Montag", channelId: "c", prompt: "Fasse zusammen", days: [3, 1, 1], time: "09:00" });
    expect(ok.success && ok.data.days).toEqual([1, 3]);
    expect(scheduleInput.safeParse({ name: "x", channelId: "c", prompt: "p", days: [8], time: "09:00" }).success).toBe(false);
    expect(scheduleInput.safeParse({ name: "x", channelId: "c", prompt: "p", days: [1], time: "25:00" }).success).toBe(false);
    expect(scheduleInput.safeParse({ name: "x", channelId: "c", prompt: "p", days: [1], time: "09:00", tz: "Mars/Olympus" }).success).toBe(false);
  });
});

describe("Sitzung übernehmen: Fehlermeldungen", () => {
  it("übersetzt Dateifehler ohne Pfade preiszugeben", () => {
    expect(friendlyFsError(Object.assign(new Error("EACCES: permission denied, open '/home/x/.claude/a'"), { code: "EACCES" }))).toMatch(/verweigert/);
    expect(friendlyFsError(Object.assign(new Error("x"), { code: "ENOSPC" }))).toMatch(/Speicherplatz/);
    expect(friendlyFsError(Object.assign(new Error("x"), { code: "ENAMETOOLONG" }))).toMatch(/zu lang/);
    expect(friendlyFsError(new Error("ENOTSUP: /home/x/y"))).not.toContain("/home");
    expect(friendlyFsError(new Error("Diese Sitzung ist leer"))).toBe("Diese Sitzung ist leer");
  });
});
