import { describe, it, expect } from "vitest";
import { csvCell, csvRow, redactSecrets, inviteState, overrideProblem } from "../src/lib/adminLogic.js";
import {
  AttemptLimiter, generateRecoveryCodes, hashRecoveryCode, normalizeRecoveryCode, looksLikeTotp, scopeAllows, sessionOnlyPath,
  isReservedUsername, usernameCooldownEnd, USERNAME_RE,
} from "../src/lib/authSecurity.js";
import { ALL, P } from "../src/lib/perms.js";

describe("CSV-Export", () => {
  it("schützt vor Formel-Injection und maskiert Sonderzeichen", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("-2+3")).toBe("'-2+3");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell("\tx")).toBe("'\tx");
    expect(csvCell("a,b")).toBe("\"a,b\"");
    expect(csvCell("zeile\n2")).toBe("\"zeile\n2\"");
    expect(csvCell(null)).toBe("");
    expect(csvCell({ a: 1 })).toBe("\"{\"\"a\"\":1}\"");
    expect(csvRow(["a", 1, undefined])).toBe("a,1,");
  });
});

describe("Geheimnisse schwärzen", () => {
  it("entfernt Tokens, Passwörter und Header aus Audit-Details", () => {
    const r: any = redactSecrets({ name: "x", password: "pw", nested: { apiKey: "k", ok: 1 }, list: [{ Authorization: "Bearer abc" }], t: "nx_abc", s: "sk-ant-oat01-xx" });
    expect(r.password).toBe("[verborgen]");
    expect(r.nested.apiKey).toBe("[verborgen]");
    expect(r.nested.ok).toBe(1);
    expect(r.list[0].Authorization).toBe("[verborgen]");
    expect(r.t).toBe("[verborgen]");
    expect(r.s).toBe("[verborgen]");
    expect(r.name).toBe("x");
  });
});

describe("Einladungen", () => {
  it("Status aus Nutzung und Ablauf", () => {
    const now = Date.parse("2026-01-01T00:00:00Z");
    expect(inviteState({ uses: 0, max_uses: null, expires_at: null }, now)).toBe("active");
    expect(inviteState({ uses: 5, max_uses: 5, expires_at: null }, now)).toBe("exhausted");
    expect(inviteState({ uses: 0, max_uses: 5, expires_at: "2025-12-31T00:00:00Z" }, now)).toBe("expired");
    expect(inviteState({ uses: 4, max_uses: 5, expires_at: "2026-02-01T00:00:00Z" }, now)).toBe("active");
  });
});

describe("Kanal-Overrides", () => {
  const mine = P.VIEW_CHANNEL | P.SEND_MESSAGES | P.MANAGE_CHANNELS;
  it("nur eigene Rechte, nur bekannte Bits, kein Widerspruch", () => {
    expect(overrideProblem(mine, false, ALL, { allow: P.SEND_MESSAGES, deny: 0 })).toBeNull();
    expect(overrideProblem(mine, false, ALL, { allow: P.MANAGE_ROLES, deny: 0 })).toMatch(/nicht hast/);
    expect(overrideProblem(mine, false, ALL, { allow: 0, deny: P.ADMINISTRATOR })).toMatch(/nicht hast/);
    expect(overrideProblem(mine, true, ALL, { allow: P.MANAGE_ROLES, deny: 0 })).toBeNull();
    expect(overrideProblem(mine, true, ALL, { allow: 1 << 30, deny: 0 })).toMatch(/Ungültig/);
    expect(overrideProblem(mine, true, ALL, { allow: -1, deny: 0 })).toMatch(/Ungültig/);
    expect(overrideProblem(mine, true, ALL, { allow: P.VIEW_CHANNEL, deny: P.VIEW_CHANNEL })).toMatch(/gleichzeitig/);
  });
});

describe("Brute-Force-Schutz", () => {
  const mk = () => new AttemptLimiter({ pair: { max: 3, windowMs: 60_000 }, ip: { max: 5, windowMs: 60_000 } });
  it("sperrt nach zu vielen Fehlversuchen und gibt eine Wartezeit zurück", () => {
    const l = mk(); const k = { pair: "1.1.1.1|anna", ip: "1.1.1.1" };
    expect(l.check(k, 0)).toBe(0);
    l.fail(k, 0); l.fail(k, 1000); l.fail(k, 2000);
    expect(l.check(k, 3000)).toBeGreaterThan(0);
    expect(l.check(k, 3000)).toBeLessThanOrEqual(60);
    expect(l.check({ pair: "1.1.1.1|bob", ip: "9.9.9.9" }, 3000)).toBe(0); // andere Person/Adresse bleibt frei
    expect(l.check(k, 62_000)).toBe(0); // Fenster vorbei
  });
  it("erfolgreiche Anmeldung setzt den Zähler zurück (außer IP)", () => {
    const l = mk(); const k = { pair: "ip|u", ip: "ip" };
    l.fail(k, 0); l.fail(k, 1); l.success(k);
    l.fail(k, 2);
    expect(l.check({ pair: "ip|u" }, 3)).toBe(0);
  });
  it("IP-Limit greift über mehrere Konten", () => {
    const l = mk();
    for (let i = 0; i < 5; i++) l.fail({ pair: `ip|u${i}`, ip: "ip" }, i);
    expect(l.check({ pair: "ip|neu", ip: "ip" }, 10)).toBeGreaterThan(0);
  });
});

describe("2FA-Wiederherstellungscodes", () => {
  it("erzeugt eindeutige Codes, normalisiert und hasht", () => {
    const codes = generateRecoveryCodes(10);
    expect(new Set(codes).size).toBe(10);
    expect(codes.every((c) => /^[a-z2-9]{5}-[a-z2-9]{5}$/.test(c))).toBe(true);
    const c = codes[0];
    expect(hashRecoveryCode(c)).toBe(hashRecoveryCode(c.toUpperCase().replace("-", " ")));
    expect(hashRecoveryCode(c)).not.toContain(normalizeRecoveryCode(c));
    expect(looksLikeTotp("123456")).toBe(true);
    expect(looksLikeTotp(c)).toBe(false);
  });
});

describe("API-Token-Rechte", () => {
  it("Browser-Sitzung darf alles", () => { expect(scopeAllows(null, "DELETE", "/api/guilds/x")).toBe(true); });
  it("read: nur lesen", () => {
    expect(scopeAllows("read", "GET", "/api/guilds")).toBe(true);
    expect(scopeAllows("read", "POST", "/api/channels/c/messages")).toBe(false);
  });
  it("write: schreiben, aber keine Verwaltung", () => {
    expect(scopeAllows("write", "POST", "/api/channels/c/messages")).toBe(true);
    expect(scopeAllows("write", "PATCH", "/api/guilds/g")).toBe(false);
    expect(scopeAllows("write", "POST", "/api/guilds/g/roles")).toBe(false);
    expect(scopeAllows("write", "DELETE", "/api/guilds/g/members/u?ban=1")).toBe(false);
    expect(scopeAllows("write", "PATCH", "/api/channels/c")).toBe(false);
    expect(scopeAllows("write", "GET", "/api/guilds/g/roles")).toBe(true);
  });
  it("Konto-Endpunkte sind nie per Token erreichbar", () => {
    for (const s of ["read", "write", "full"] as const) {
      expect(scopeAllows(s, "GET", "/api/me/tokens")).toBe(false);
      expect(scopeAllows(s, "POST", "/api/me/2fa/disable")).toBe(false);
      expect(scopeAllows(s, "PATCH", "/api/me/username")).toBe(false);
    }
    expect(sessionOnlyPath("/api/me/claude-abo/test")).toBe(true);
    expect(sessionOnlyPath("/api/me")).toBe(false);
    expect(scopeAllows("full", "GET", "/api/me")).toBe(true);
  });
});

describe("Benutzername", () => {
  it("Format, reservierte Namen, Sperrfrist", () => {
    expect(USERNAME_RE.test("anna.k_1")).toBe(true);
    expect(USERNAME_RE.test("Anna")).toBe(false);
    expect(USERNAME_RE.test("a")).toBe(false);
    expect(isReservedUsername("admin")).toBe(true);
    expect(isReservedUsername("wh_abc")).toBe(true);
    expect(isReservedUsername("anna")).toBe(false);
    const now = Date.parse("2026-01-10T00:00:00Z");
    expect(usernameCooldownEnd(null, now)).toBeNull();
    expect(usernameCooldownEnd("2026-01-08T00:00:00Z", now)).toBeInstanceOf(Date);
    expect(usernameCooldownEnd("2025-12-01T00:00:00Z", now)).toBeNull();
  });
});
