import { describe, expect, it } from "vitest";
import { parseSearchQuery, parseDuration, parseWhen, sanitizeRoleMentions, mentionsUser, effectiveNotify, shouldAlert, pollIsClosed, cleanWaveform, roleMentionIds } from "../src/lib/chatLogic.js";
import { isPrivateAddress, validatePublicUrl, parseHtmlMeta } from "../src/lib/linkPreview.js";

describe("Suche: Operatoren", () => {
  it("zerlegt Filter und Freitext", () => {
    const q = parseSearchQuery('von:anna in:#allgemein hat:datei vor:2026-01-01 nach:01.12.2025 Rechnung März');
    expect(q.from).toEqual(["anna"]);
    expect(q.in).toEqual(["allgemein"]);
    expect([...q.has]).toEqual(["file"]);
    expect(q.before?.getFullYear()).toBe(2026);
    expect(q.after?.getMonth()).toBe(11);
    expect(q.text).toBe("Rechnung März");
  });
  it("versteht Anführungszeichen, englische Operatoren und unbekannte Werte", () => {
    const q = parseSearchQuery('from:"Anna Lena" has:link has:quatsch foo:bar');
    expect(q.from).toEqual(["Anna Lena"]);
    expect([...q.has]).toEqual(["link"]);
    expect(q.text).toBe("has:quatsch foo:bar");
  });
  it("am: ergibt einen Tagesbereich", () => {
    const q = parseSearchQuery("am:2026-03-05");
    expect(q.after!.getTime()).toBeLessThan(new Date(2026, 2, 5).getTime());
    expect(q.before!.getTime()).toBeGreaterThan(new Date(2026, 2, 5, 23, 59).getTime());
  });
});

describe("Zeitangaben", () => {
  const now = new Date(2026, 0, 10, 12, 0, 0);
  it("Dauer", () => {
    expect(parseDuration("10m")).toBe(600_000);
    expect(parseDuration("1h30m")).toBe(5_400_000);
    expect(parseDuration("in 2 stunden")).toBe(7_200_000);
    expect(parseDuration("2d")).toBe(172_800_000);
    expect(parseDuration("bald")).toBeNull();
  });
  it("parseWhen: Dauer, Uhrzeit, morgen", () => {
    expect(parseWhen("10m Anruf", now)).toEqual({ at: new Date(now.getTime() + 600_000), rest: "Anruf" });
    const a = parseWhen("18:30 Essen", now)!;
    expect(a.at.getHours()).toBe(18); expect(a.at.getDate()).toBe(10); expect(a.rest).toBe("Essen");
    const b = parseWhen("morgen 9:00 Meeting vorbereiten", now)!;
    expect(b.at.getDate()).toBe(11); expect(b.at.getHours()).toBe(9); expect(b.rest).toBe("Meeting vorbereiten");
    const c = parseWhen("8:00 früh", now)!; // schon vorbei → morgen
    expect(c.at.getDate()).toBe(11);
    expect(parseWhen("hallo welt", now)).toBeNull();
  });
});

describe("Rollen-Erwähnungen", () => {
  const roles = [{ id: "r1", name: "Vertrieb", mentionable: true }, { id: "r2", name: "Admins", mentionable: false }];
  it("entschärft nicht erwähnbare Rollen", () => {
    expect(sanitizeRoleMentions("hi <@&r1> und <@&r2>", roles, false)).toBe("hi <@&r1> und @​Admins");
    expect(sanitizeRoleMentions("<@&r2>", roles, true)).toBe("<@&r2>");
    expect(sanitizeRoleMentions("<@&zzz>", roles, true)).toBe("@unbekannte-rolle");
  });
  it("mentionsUser erkennt Nutzer, everyone und eigene Rollen", () => {
    expect(mentionsUser("hallo <@u1>", "u1")).toBe(true);
    expect(mentionsUser("hallo <@u2>", "u1")).toBe(false);
    expect(mentionsUser("achtung @everyone", "u1")).toBe(true);
    expect(mentionsUser("an <@&r1>", "u1", ["r1"])).toBe(true);
    expect(mentionsUser("an <@&r1>", "u1", ["r9"])).toBe(false);
    expect(roleMentionIds("<@&a> <@&a> <@&b>")).toEqual(["a", "b"]);
  });
});

describe("Benachrichtigungen", () => {
  const now = new Date("2026-01-01T12:00:00Z");
  it("Kanal vor Server, Ablauf beachtet", () => {
    expect(effectiveNotify(undefined, undefined, now)).toBe("all");
    expect(effectiveNotify(undefined, { level: "none", until: null }, now)).toBe("none");
    expect(effectiveNotify({ level: "mentions", until: null }, { level: "none", until: null }, now)).toBe("mentions");
    expect(effectiveNotify({ level: "none", until: "2026-01-01T11:00:00Z" }, undefined, now)).toBe("all");
    expect(effectiveNotify({ level: "none", until: "2026-01-01T13:00:00Z" }, undefined, now)).toBe("none");
  });
  it("shouldAlert", () => {
    expect(shouldAlert("all", false)).toBe(true);
    expect(shouldAlert("mentions", false)).toBe(false);
    expect(shouldAlert("mentions", true)).toBe(true);
    expect(shouldAlert("none", true)).toBe(false);
  });
});

describe("Umfragen & Sprachnachrichten", () => {
  it("Ablauf", () => {
    const now = new Date("2026-01-01T12:00:00Z");
    expect(pollIsClosed({ endsAt: "2026-01-01T11:00:00Z" }, now)).toBe(true);
    expect(pollIsClosed({ endsAt: "2026-01-01T13:00:00Z" }, now)).toBe(false);
    expect(pollIsClosed({ closedAt: "2026-01-01T10:00:00Z" }, now)).toBe(true);
    expect(pollIsClosed(undefined, now)).toBe(false);
  });
  it("Wellenform wird begrenzt", () => {
    expect(cleanWaveform([1, 300, -4, "x"])).toEqual([1, 255, 0, 0]);
    expect(cleanWaveform(new Array(500).fill(7)).length).toBe(96);
    expect(cleanWaveform("nix")).toEqual([]);
  });
});

describe("Link-Vorschau: SSRF-Schutz", () => {
  it("blockiert private Adressen", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "192.168.0.5", "172.16.0.1", "172.31.255.1", "169.254.169.254", "0.0.0.0", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "224.0.0.1"]) expect(isPrivateAddress(ip), ip).toBe(true);
    for (const ip of ["8.8.8.8", "1.1.1.1", "172.32.0.1", "2606:4700:4700::1111"]) expect(isPrivateAddress(ip), ip).toBe(false);
  });
  it("validatePublicUrl lehnt falsche Schemas und interne Hosts ab", () => {
    for (const u of ["file:///etc/passwd", "ftp://example.com", "javascript:alert(1)", "http://localhost:3000", "http://127.0.0.1", "http://[::1]/", "http://169.254.169.254/latest", "http://user:pw@example.com", "http://intranet.local", "nix"])
      expect(() => validatePublicUrl(u), u).toThrow();
    expect(validatePublicUrl("https://example.com/a?b=1").hostname).toBe("example.com");
  });
  it("parseHtmlMeta liest Open Graph, Titel und Favicon", () => {
    const html = `<html><head><title>Fallback &amp; Titel</title>
      <meta property="og:title" content="Schöner Titel"><meta property="og:description" content="Beschreibung &quot;hier&quot;">
      <meta property="og:image" content="/img/a.png"><meta property="og:site_name" content="Beispiel">
      <link rel="icon" href="/fav.png"></head></html>`;
    const p = parseHtmlMeta(html, "https://example.com/artikel");
    expect(p.title).toBe("Schöner Titel");
    expect(p.description).toBe('Beschreibung "hier"');
    expect(p.image).toBe("https://example.com/img/a.png");
    expect(p.siteName).toBe("Beispiel");
    expect(p.favicon).toBe("https://example.com/fav.png");
  });
  it("javascript:-Bilder werden verworfen, Titel-Fallback", () => {
    const p = parseHtmlMeta('<title>Nur Titel</title><meta property="og:image" content="javascript:alert(1)">', "https://www.example.org/x");
    expect(p.title).toBe("Nur Titel"); expect(p.image).toBeNull(); expect(p.siteName).toBe("example.org");
  });
});
