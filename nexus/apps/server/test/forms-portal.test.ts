import { describe, expect, it } from "vitest";
import vm from "node:vm";
import {
  slugify, makeSlug, normalizeFields, validateSubmission, hasAnyAnswer, mapAnswers, answerLines, makeTimeToken, checkTimeToken, limitDecision, LIMITS,
  sniffUpload, safeFileName, sha256Hex, clampLinkDays, sessionValid, canDecide, pickLang, msg, TOKEN_RE,
} from "../src/modules/forms/logic.js";
import { textWidth, wrap, buildDocumentPdf } from "../src/modules/forms/pdf.js";
import { FORM_JS, PORTAL_JS, PUBLIC_CSS, renderForm, portalEnterPage } from "../src/modules/forms/pages.js";
import { tools } from "../src/modules/forms/tools.js";

describe("Slugs", () => {
  it("normalisiert Umlaute und Sonderzeichen", () => {
    expect(slugify("Kontakt-Anfrage für Größe!")).toBe("kontakt-anfrage-fur-grosse");
    expect(slugify("  ÄÖÜ  ")).toBe("aou");
    expect(slugify("***")).toBe("");
  });
  it("makeSlug hat Mindestlänge und löst Kollisionen", () => {
    expect(makeSlug("ab")).toMatch(/^ab-form$/);
    expect(makeSlug("")).toBe("formular");
    const s = makeSlug("Kontakt", (x) => x === "kontakt");
    expect(s).toMatch(/^kontakt-[0-9a-f]{4}$/);
  });
});

describe("Felder", () => {
  it("bereinigt Definitionen, vergibt eindeutige Schlüssel, ordnet E-Mail/Telefon zu", () => {
    const f = normalizeFields([
      { label: "Name", type: "text", required: true }, { label: "Name", type: "text" }, { label: "Mail", type: "email" }, { label: "Tel", type: "phone" },
      { label: "Wahl", type: "select", options: ["a", "a", "", "b"] }, { label: "Leer", type: "select", options: [] }, { label: "", type: "text" }, { type: "text" }, "x", null,
      { label: "Z", type: "bogus", map: "evil" },
    ]);
    expect(f.map((x) => x.label)).toEqual(["Name", "Name", "Mail", "Tel", "Wahl", "Z"]);
    expect(new Set(f.map((x) => x.key)).size).toBe(f.length);
    expect(f[2].map).toBe("email"); expect(f[3].map).toBe("phone");
    expect(f[4].options).toEqual(["a", "b"]);
    expect(f[5].type).toBe("text"); expect(f[5].map).toBeUndefined();
    expect(f.every((x) => /^[a-z][a-z0-9_]{0,30}$/.test(x.key))).toBe(true);
  });
  it("begrenzt die Feldzahl", () => expect(normalizeFields(Array.from({ length: 80 }, (_, i) => ({ label: "F" + i, type: "text" }))).length).toBe(30));
  it("normalizeFields wirft nie", () => { expect(normalizeFields(undefined)).toEqual([]); expect(normalizeFields("x")).toEqual([]); expect(normalizeFields({})).toEqual([]); });
});

describe("Validierung", () => {
  const fields = normalizeFields([
    { key: "name", label: "Name", type: "text", required: true, max_length: 10 }, { key: "mail", label: "Mail", type: "email", required: true },
    { key: "n", label: "Menge", type: "number" }, { key: "d", label: "Datum", type: "date" }, { key: "s", label: "Wahl", type: "select", options: ["x", "y"] },
    { key: "ok", label: "AGB", type: "checkbox", required: true }, { key: "t", label: "Tel", type: "phone" },
  ]);
  it("akzeptiert gültige Eingaben und verwirft unbekannte Schlüssel", () => {
    const r = validateSubmission(fields, { name: " Anna ", mail: "a@b.de", n: "3,5", d: "2026-01-31", s: "x", ok: "on", t: "+49 30 123", evil: "<script>" });
    expect(r.errors).toEqual({});
    expect(r.values).toEqual({ name: "Anna", mail: "a@b.de", n: "3,5", d: "2026-01-31", s: "x", ok: true, t: "+49 30 123" });
  });
  it("meldet Pflicht-, Format-, Längen- und Auswahlfehler", () => {
    const r = validateSubmission(fields, { name: "x".repeat(11), mail: "kaputt", n: "abc", d: "31.01.2026", s: "z", ok: false, t: "abc" });
    expect(Object.keys(r.errors).sort()).toEqual(["d", "mail", "n", "name", "ok", "s", "t"]);
    expect(validateSubmission(fields, {}).errors.name).toContain("Pflichtfeld");
    expect(validateSubmission(fields, {}, "en").errors.name).toContain("required");
  });
  it("Arrays/Objekte als Eingabe werden nicht zu Text-Injektion", () => {
    const r = validateSubmission(fields, { name: ["A", "B"], mail: { a: 1 } as any, ok: true });
    expect(r.values.name).toBe("A"); expect(r.errors.mail).toBeTruthy();
  });
  it("hasAnyAnswer", () => { expect(hasAnyAnswer({ a: "", b: false })).toBe(false); expect(hasAnyAnswer({ a: "", b: true })).toBe(true); });
  it("mapAnswers / answerLines", () => {
    const f = normalizeFields([{ label: "Name", type: "text", map: "name" }, { label: "Mail", type: "email" }, { label: "Text", type: "textarea", map: "message" }, { label: "Firma", type: "text", map: "company" }]);
    const v = { [f[0].key]: "Anna A", [f[1].key]: "a@b.de", [f[2].key]: "Hallo", [f[3].key]: "ACME" };
    expect(mapAnswers(f, v)).toMatchObject({ name: "Anna A", email: "a@b.de", message: "Hallo", company: "ACME" });
    expect(answerLines(f, v)[0]).toBe("Name: Anna A");
  });
});

describe("Spamschutz", () => {
  const S = "geheimnis";
  it("Zeit-Token: zu schnell, ok, abgelaufen, gefälscht, falsches Formular", () => {
    const t0 = 1_800_000_000_000;
    const tok = makeTimeToken("kontakt", S, t0);
    expect(checkTimeToken("kontakt", tok, S, 3, t0 + 1000)).toBe("too_fast");
    expect(checkTimeToken("kontakt", tok, S, 3, t0 + 4000)).toBe("ok");
    expect(checkTimeToken("kontakt", tok, S, 3, t0 + 25 * 3600_000)).toBe("expired");
    expect(checkTimeToken("anderes", tok, S, 3, t0 + 4000)).toBe("invalid");
    expect(checkTimeToken("kontakt", tok, "falsch", 3, t0 + 4000)).toBe("invalid");
    expect(checkTimeToken("kontakt", tok.replace(/.$/, "x"), S, 3, t0 + 4000)).toBe("invalid");
    expect(checkTimeToken("kontakt", undefined, S, 3)).toBe("invalid");
    expect(checkTimeToken("kontakt", "1.2", S, 3)).toBe("invalid");
    expect(checkTimeToken("kontakt", makeTimeToken("kontakt", S, t0 + 60_000), S, 0, t0)).toBe("invalid"); // aus der Zukunft
  });
  it("Limits", () => {
    expect(limitDecision({ ipHour: 0, ipDay: 0, formDay: 0, dailyCap: 10 })).toBe("ok");
    expect(limitDecision({ ipHour: LIMITS.perIpPerHour, ipDay: 0, formDay: 0, dailyCap: 10 })).toBe("ip");
    expect(limitDecision({ ipHour: 0, ipDay: LIMITS.perIpPerDay, formDay: 0, dailyCap: 10 })).toBe("ip");
    expect(limitDecision({ ipHour: 0, ipDay: 0, formDay: 10, dailyCap: 10 })).toBe("cap");
  });
});

describe("Upload-Prüfung", () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
  const pdf = Buffer.from("%PDF-1.4 ...");
  it("prüft Endung UND Dateikopf", () => {
    expect(sniffUpload("a.png", png)).toBe("image/png");
    expect(sniffUpload("a.PNG", png)).toBe("image/png");
    expect(sniffUpload("a.pdf", pdf)).toBe("application/pdf");
    expect(sniffUpload("a.pdf", png)).toBeNull();
    expect(sniffUpload("a.png", Buffer.from("<html>"))).toBeNull();
    expect(sniffUpload("a.exe", pdf)).toBeNull(); expect(sniffUpload("a.html", Buffer.from("<script>"))).toBeNull(); expect(sniffUpload("a.svg", Buffer.from("<svg>"))).toBeNull();
    expect(sniffUpload("a.txt", Buffer.from("hallo"))).toBe("text/plain"); expect(sniffUpload("a.txt", Buffer.from([0x61, 0, 0x62]))).toBeNull();
    expect(sniffUpload("a.docx", Buffer.from([0x50, 0x4b, 3, 4]))).toContain("wordprocessingml"); expect(sniffUpload("a.png", Buffer.alloc(0))).toBeNull();
    expect(sniffUpload("noext", pdf)).toBeNull();
  });
  it("Dateinamen ohne Pfad und Steuerzeichen", () => {
    expect(safeFileName("../../etc/passwd")).toBe("passwd"); expect(safeFileName("C:\\x\\y.png")).toBe("y.png");
    expect(safeFileName("a\u0000b<c>.png")).toBe("abc.png"); expect(safeFileName("")).toBe("datei"); expect(safeFileName(".htaccess")).toBe("htaccess");
    expect(safeFileName("x".repeat(500)).length).toBe(120);
  });
});

describe("Portal-Logik", () => {
  it("Token-Format und Hash", () => {
    expect(TOKEN_RE.test("A".repeat(43))).toBe(true); expect(TOKEN_RE.test("kurz")).toBe(false); expect(TOKEN_RE.test("../" + "a".repeat(40))).toBe(false);
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
  it("Link-Gültigkeit wird begrenzt", () => {
    expect(clampLinkDays(undefined)).toBe(7); expect(clampLinkDays(1000)).toBe(30); expect(clampLinkDays(0)).toBeCloseTo(1 / 24); expect(clampLinkDays("x")).toBe(7);
  });
  it("Sitzungen: abgelaufen, untätig, zu alt", () => {
    const now = Date.now(); const d = (ms: number) => new Date(now + ms);
    expect(sessionValid({ created_at: d(-1000), last_seen_at: d(-1000), expires_at: d(1e9) }, now)).toBe(true);
    expect(sessionValid({ created_at: d(-1000), last_seen_at: d(-1000), expires_at: d(-1) }, now)).toBe(false);
    expect(sessionValid({ created_at: d(-9 * 864e5), last_seen_at: d(-8 * 864e5), expires_at: d(1e9) }, now)).toBe(false);
    expect(sessionValid({ created_at: d(-31 * 864e5), last_seen_at: d(-1000), expires_at: d(1e12) }, now)).toBe(false);
  });
  it("Entscheidung nur für versendete Angebote", () => {
    expect(canDecide({ kind: "quote", status: "sent" })).toEqual({ ok: true });
    expect(canDecide({ kind: "quote", status: "accepted" })).toEqual({ ok: false, reason: "status" });
    expect(canDecide({ kind: "quote", status: "draft" })).toEqual({ ok: false, reason: "status" });
    expect(canDecide({ kind: "invoice", status: "sent" })).toEqual({ ok: false, reason: "kind" });
  });
  it("Sprache", () => { expect(pickLang("en-US,en;q=0.9")).toBe("en"); expect(pickLang("de-DE")).toBe("de"); expect(pickLang(undefined)).toBe("de"); expect(msg("en", "send")).toBe("Submit"); });
});

describe("PDF", () => {
  it("misst Text, bricht um, erzeugt ein strukturell gültiges PDF mit Umlauten und Seitenumbruch", () => {
    expect(textWidth("iiii", 10)).toBeLessThan(textWidth("MMMM", 10));
    expect(textWidth("ä€ß", 10)).toBeGreaterThan(0);
    const lines = wrap("Das ist ein langer Text mit Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen und mehr", 10, 120);
    expect(lines.length).toBeGreaterThan(2); expect(lines.every((l) => textWidth(l, 10) <= 121)).toBe(true);
    const items = Array.from({ length: 40 }, (_, i) => ({ title: `Position ${i + 1} äöüß (Klammer) \\ Backslash`, description: "Beschreibung ".repeat(8), quantity: 1.5, unit: "Std.", unit_price_cents: 12345, tax_rate: 19, net_cents: 18518 }));
    const buf = buildDocumentPdf({
      kind_label: "Rechnung", number: "RE-2026-0001", currency: "EUR", issue_date: "2026-12-01", due_date: "2026-12-15", customer_no: "10001", subject: "Betreff", intro_text: "Hallo\nWelt", outro_text: "Danke",
      recipient: { name: "Max Mustermann", street: "Weg 1", zip: "10115", city: "Berlin" }, seller: { company_name: "Muster GmbH", iban: "DE00 1234", vat_id: "DE123" },
      items, totals: { subtotal_cents: 740000, discount_cents: 0, net_cents: 740000, tax_groups: [{ rate: 19, net_cents: 740000, tax_cents: 140600 }], tax_cents: 140600, gross_cents: 880600 }, paid_cents: 1000, payment_info: true,
    });
    const s = buf.toString("latin1");
    expect(s.startsWith("%PDF-1.4")).toBe(true); expect(s.trimEnd().endsWith("%%EOF")).toBe(true);
    const pages = Number(/\/Count (\d+)/.exec(s)![1]);
    expect(pages).toBeGreaterThan(1);
    // xref-Offsets zeigen auf „n 0 obj“
    const xrefAt = Number(/startxref\n(\d+)/.exec(s)![1]);
    expect(s.slice(xrefAt, xrefAt + 4)).toBe("xref");
    const offs = [...s.slice(xrefAt).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
    offs.forEach((o, i) => expect(s.slice(o, o + 12)).toMatch(new RegExp(`^${i + 1} 0 obj`)));
  });
});

describe("Öffentliche Seiten", () => {
  it("Skripte sind gültiges JavaScript ohne eval/innerHTML", () => {
    for (const code of [FORM_JS, PORTAL_JS]) {
      expect(() => new vm.Script(code)).not.toThrow();
      expect(code).not.toMatch(/innerHTML|outerHTML|eval\(|document\.write|insertAdjacentHTML|new Function/);
    }
  });
  it("CSS enthält keine externen Ressourcen", () => expect(PUBLIC_CSS).not.toMatch(/url\(|@import|https?:/));
  it("Formular-HTML: Felder maskiert, kein Inline-Skript/-Stil, Honeypot + Token", () => {
    const f = normalizeFields([{ label: '"><script>alert(1)</script>', type: "text", required: true }, { label: "Wahl", type: "select", options: ['<b>x</b>'] }]);
    const html = renderForm("de", { slug: "t", name: "N", title: "<i>T</i>", description: "D", submit_label: "", fields: f, allow_upload: true, max_upload_mb: 2, max_files: 2 }, "123.tok");
    expect(html).not.toContain("<script>alert"); expect(html).not.toContain("<i>T</i>"); expect(html).not.toMatch(/\sstyle=|<style|onclick=|onerror=/);
    expect(html).toContain('name="website_url"'); expect(html).toContain('value="123.tok"'); expect(html).toContain('type="file"');
    expect((html.match(/<script/g) ?? []).length).toBe(1);
  });
  it("Portal-Einstiegsseite maskiert das Token", () => expect(portalEnterPage("de", '"><x>')).not.toContain("<x>"));
});

describe("Claude-Werkzeuge", () => {
  it("sind registriert, beschrieben und öffentlich wirksame verlangen Freigabe", () => {
    const names = tools.map((t) => t.name);
    expect(names).toEqual(expect.arrayContaining(["create_form", "list_forms", "list_form_submissions", "create_portal_link", "share_file_with_portal_customer"]));
    for (const t of tools) { expect(t.description.length).toBeGreaterThan(20); expect(t.input_schema.type).toBe("object"); }
    expect(tools.find((t) => t.name === "create_form")!.needsApproval).toBe(true);
    expect(tools.find((t) => t.name === "create_portal_link")!.needsApproval).toBe(true);
    expect(tools.find((t) => t.name === "list_forms")!.needsApproval).toBeFalsy();
  });
});
