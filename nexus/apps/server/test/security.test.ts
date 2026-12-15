import { describe, expect, it } from "vitest";
import { originAllowed, redactUrl, trustProxySetting, APP_CSP } from "../src/lib/security.js";
import { validatePublicUrl, isPrivateAddress } from "../src/lib/linkPreview.js";
import { scopeAllows } from "../src/lib/authSecurity.js";
import { checkWebhookUrl } from "../src/routes/workspaceHooks.js";
import { guardCell, toCsv } from "../src/routes/workspaceCsv.js";
import { cleanFolder } from "../src/routes/workspaceFiles.js";
import { csvCell } from "../src/lib/adminLogic.js";

describe("Socket.IO-Herkunft (Cross-Site WebSocket Hijacking)", () => {
  const ck = "nexus_session=abc";
  it("ohne Origin oder ohne Sitzungs-Cookie erlaubt (Desktop-App, Brücke, Skripte)", () => {
    expect(originAllowed(undefined, "nexus.example", ck, "https://nexus.example", true)).toBe(true);
    expect(originAllowed("https://evil.example", "nexus.example", undefined, "https://nexus.example", true)).toBe(true);
  });
  it("gleiche Herkunft und PUBLIC_URL erlaubt", () => {
    expect(originAllowed("https://nexus.example", "nexus.example", ck, "https://nexus.example", true)).toBe(true);
    expect(originAllowed("https://nexus.example", "127.0.0.1:3000", ck, "https://nexus.example", true)).toBe(true);
  });
  it("fremde Seite mit Cookie wird abgelehnt", () => {
    expect(originAllowed("https://evil.example", "nexus.example", ck, "https://nexus.example", true)).toBe(false);
    expect(originAllowed("null", "nexus.example", ck, "https://nexus.example", true)).toBe(false);
    expect(originAllowed("https://nexus.example.evil.com", "nexus.example", ck, "https://nexus.example", true)).toBe(false);
  });
  it("Entwicklung: localhost-Ports erlaubt, im Produktivmodus nicht", () => {
    expect(originAllowed("http://localhost:5173", "localhost:3000", ck, "http://localhost:3000", false)).toBe(true);
    expect(originAllowed("http://localhost:5173", "nexus.example", ck, "https://nexus.example", true)).toBe(false);
  });
});

describe("Geheimnisse in Logs", () => {
  it("schwärzt Token in Query und Pfad", () => {
    expect(redactUrl("/mcp?token=nx_secret&job=1")).toBe("/mcp?token=[redacted]&job=1");
    expect(redactUrl("/api/webhooks/abc123/GEHEIMERTOKEN")).toBe("/api/webhooks/abc123/[token]");
    expect(redactUrl("/api/hooks/automation/a1/GEHEIM")).toBe("/api/hooks/automation/a1/[token]");
    expect(redactUrl("/api/hooks/h1/GEHEIM")).toBe("/api/hooks/h1/[token]");
    expect(redactUrl("/api/public/share/GEHEIMGEHEIMGEHEIM/download")).toBe("/api/public/share/[token]/download");
    expect(redactUrl("/api/public/forms/GEHEIMGEHEIM")).toBe("/api/public/forms/[token]");
    expect(redactUrl("/api/calendar/feed/GEHEIM.ics")).toBe("/api/calendar/feed/[token].ics");
    expect(redactUrl("/api/public/book/mein-slug/cancel/GEHEIM")).toBe("/api/public/book/mein-slug/cancel/[token]");
  });
  it("lässt harmlose URLs unverändert", () => {
    expect(redactUrl("/api/channels/abc/messages?limit=50")).toBe("/api/channels/abc/messages?limit=50");
  });
});

describe("Proxy-Vertrauen", () => {
  it("Standard: nur lokale/private Proxys", () => {
    expect(trustProxySetting(undefined)).toBe("loopback,linklocal,uniquelocal");
    expect(trustProxySetting("0")).toBe(false);
    expect(trustProxySetting("1")).toBe(true);
    expect(trustProxySetting("10.0.0.0/8")).toBe("10.0.0.0/8");
  });
});

describe("Content-Security-Policy der App", () => {
  it("erlaubt keine fremden Skripte, Plugins oder Einbettung durch andere Seiten", () => {
    expect(APP_CSP).toContain("script-src 'self'");
    expect(APP_CSP).not.toMatch(/script-src[^;]*unsafe-inline/);
    expect(APP_CSP).not.toMatch(/script-src[^;]*unsafe-eval/);
    expect(APP_CSP).toContain("object-src 'none'");
    expect(APP_CSP).toContain("frame-ancestors 'self'");
    expect(APP_CSP).toContain("base-uri 'self'");
  });
});

describe("SSRF-Schutz (Link-Vorschau, Webhooks)", () => {
  it.each([
    "http://localhost/x", "http://127.0.0.1/", "http://[::1]/", "http://10.0.0.5/", "http://192.168.1.1/", "http://172.16.0.1/",
    "http://169.254.169.254/latest/meta-data/", "http://0.0.0.0/", "http://[::ffff:7f00:1]/", "http://[::ffff:127.0.0.1]/", "http://intern.local/",
    "http://metadata.internal/", "ftp://example.com/", "file:///etc/passwd", "http://user:pw@example.com/", "http://[fd00::1]/", "http://100.64.0.1/",
  ])("lehnt %s ab", (u) => { expect(() => validatePublicUrl(u)).toThrow(); });
  it("erlaubt öffentliche URLs", () => {
    expect(validatePublicUrl("https://example.com/a?b=1").hostname).toBe("example.com");
    expect(isPrivateAddress("93.184.216.34")).toBe(false);
    expect(isPrivateAddress("2606:2800:220:1::1")).toBe(false);
  });
  it("Webhook-URLs folgen denselben Regeln", () => {
    expect(() => checkWebhookUrl("http://169.254.169.254/")).toThrow();
    expect(() => checkWebhookUrl("https://hooks.example.com/x")).not.toThrow();
  });
});

describe("API-Token-Rechte", () => {
  it("read darf nur lesen", () => {
    expect(scopeAllows("read", "GET", "/api/guilds")).toBe(true);
    expect(scopeAllows("read", "POST", "/api/channels/x/messages")).toBe(false);
    expect(scopeAllows("read", "DELETE", "/api/messages/x")).toBe(false);
  });
  it("write darf keine Verwaltung ändern", () => {
    expect(scopeAllows("write", "POST", "/api/channels/x/messages")).toBe(true);
    expect(scopeAllows("write", "PATCH", "/api/guilds/g1")).toBe(false);
    expect(scopeAllows("write", "POST", "/api/guilds/g1/roles")).toBe(false);
    expect(scopeAllows("write", "DELETE", "/api/guilds/g1/members/u1")).toBe(false);
  });
  it("Konto-Endpunkte nie per Token (auch nicht full)", () => {
    for (const s of ["read", "write", "full"] as const) {
      expect(scopeAllows(s, "GET", "/api/me/tokens")).toBe(false);
      expect(scopeAllows(s, "POST", "/api/me/2fa/disable")).toBe(false);
      expect(scopeAllows(s, "PUT", "/api/me/claude-abo")).toBe(false);
    }
    expect(scopeAllows(null, "POST", "/api/me/tokens")).toBe(true);
  });
});

describe("CSV-Formel-Injektion", () => {
  it("entschärft gefährliche Zellen in allen Exporten", () => {
    for (const evil of ["=HYPERLINK(\"http://evil\",\"x\")", "+cmd|' /C calc'!A0", "@SUM(1+1)", "-2+3+cmd|' /C calc'!A0", "\t=1+1"]) {
      expect(guardCell(evil).startsWith("'")).toBe(true);
      expect(csvCell(evil).replace(/^"/, "").startsWith("'")).toBe(true);
    }
    expect(toCsv(["=A"], [[{ text: "=1+1" }]])).not.toMatch(/(^|;|\n)=/);
  });
});

describe("Pfad-Traversal bei Ordnern", () => {
  it("normalisiert ../ und lehnt reservierte Ordner ab", () => {
    expect(cleanFolder("/../../etc")).toBe("/etc");
    expect(cleanFolder("a/./b/../c")).toBe("/a/c");
    expect(() => cleanFolder("/_assets/x")).toThrow();
    expect(() => cleanFolder("/_trash")).toThrow();
    expect(() => cleanFolder("a\u0000b")).toThrow();
  });
});
