/** Posteingang: MIME-Parser, HTML-Bereinigung, Threads/Logik, SSRF-Schutz, IMAP-/SMTP-Client gegen einen lokalen Fake-Server (kein echter Anbieter). */
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { parseMail, decodeWords, parseAddressList, htmlToText } from "../src/modules/mail/mime.js";
import { sanitizeHtml, cleanCss } from "../src/modules/mail/sanitize.js";
import { normalizeSubject, replySubject, forwardSubject, rootThreadKey, replyRecipients, nameFromAddr, redact, quoteReply } from "../src/modules/mail/logic.js";
import { assertMailTarget, openSocket } from "../src/modules/mail/net.js";
import { pullInbox, ImapClient } from "../src/modules/mail/imap.js";
import { smtpSend, smtpCheck, buildMessage } from "../src/modules/mail/smtp.js";
// @ts-ignore – reines JS-Hilfsmodul der E2E-Tests
import { startFakeMail, rawMail } from "../../../e2e/lib/fake-mail.mjs";

describe("MIME-Parser", () => {
  it("decodiert Encoded-Words, Adressen und Umlaute", () => {
    expect(decodeWords("=?UTF-8?B?w5xiZXIgZGllIFByZWlzZQ==?=")).toBe("Über die Preise");
    expect(decodeWords("=?iso-8859-1?Q?Gr=FC=DFe_aus_K=F6ln?=")).toBe("Grüße aus Köln");
    expect(decodeWords("=?UTF-8?B?w5w=?= =?UTF-8?B?YmVy?=")).toBe("Über");
    const l = parseAddressList('"Müller, Anna" <Anna@Firma.de>, bob@x.org (Bob), =?UTF-8?B?w5xiZXI=?= <u@x.de>');
    expect(l).toEqual([{ name: "Müller, Anna", address: "anna@firma.de" }, { name: "Bob", address: "bob@x.org" }, { name: "Über", address: "u@x.de" }]);
  });
  it("liest multipart/alternative mit Quoted-Printable und Anhang", () => {
    const raw = ["From: A <a@x.de>", "To: b@x.de", "Subject: =?UTF-8?Q?Angebot_f=C3=BCr_Sie?=", "Message-ID: <1@x.de>", "In-Reply-To: <0@x.de>", "References: <r@x.de> <0@x.de>", "MIME-Version: 1.0",
      'Content-Type: multipart/mixed; boundary="MIX"', "", "--MIX", 'Content-Type: multipart/alternative; boundary="ALT"', "", "--ALT", "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: quoted-printable", "", "Gr=C3=BC=C3=9Fe=\r\n lang", "--ALT",
      "Content-Type: text/html; charset=iso-8859-1", "Content-Transfer-Encoding: quoted-printable", "", "<p>Gr=FC=DFe</p>", "--ALT--", "--MIX", 'Content-Type: application/pdf; name="Angebot.pdf"', 'Content-Disposition: attachment; filename="Angebot.pdf"', "Content-Transfer-Encoding: base64", "", Buffer.from("PDFDATA").toString("base64"), "--MIX--", ""].join("\r\n");
    const m = parseMail(Buffer.from(raw));
    expect(m.subject).toBe("Angebot für Sie");
    expect(m.text).toContain("Grüße lang");
    expect(m.html).toBe("<p>Grüße</p>");
    expect(m.inReplyTo).toBe("0@x.de"); expect(m.references).toEqual(["r@x.de", "0@x.de"]);
    expect(m.attachments).toHaveLength(1);
    expect(m.attachments[0]).toMatchObject({ filename: "Angebot.pdf", mime: "application/pdf", size: 7, skipped: false });
    expect(m.attachments[0].data!.toString()).toBe("PDFDATA");
  });
  it("begrenzt Anhänge (zu groß → nur Metadaten) und RFC-2231-Dateinamen", () => {
    const big = Buffer.alloc(300, 1).toString("base64");
    const raw = ["Subject: x", 'Content-Type: multipart/mixed; boundary="B"', "", "--B", "Content-Type: text/plain", "", "hi", "--B", "Content-Type: application/octet-stream", "Content-Disposition: attachment; filename*=UTF-8''Gr%C3%BC%C3%9Fe.bin", "Content-Transfer-Encoding: base64", "", big, "--B--"].join("\n");
    const m = parseMail(Buffer.from(raw), { maxAttachmentBytes: 100 });
    expect(m.attachments[0]).toMatchObject({ filename: "Grüße.bin", skipped: true, data: null, size: 300 });
  });
  it("liest rohes UTF-8 und Latin-1 in Kopfzeilen", () => {
    expect(parseMail(Buffer.from("Subject: Grüße aus Köln\r\n\r\nx")).subject).toBe("Grüße aus Köln");
    expect(parseMail(Buffer.concat([Buffer.from("Subject: Gr"), Buffer.from([0xfc]), Buffer.from("e\r\n\r\nx")])).subject).toBe("Grüe");
  });
  it("erzeugt Text aus reiner HTML-Mail", () => {
    const m = parseMail(Buffer.from("Subject: h\r\nContent-Type: text/html\r\n\r\n<p>Hallo<br>Welt</p><script>x()</script>"));
    expect(m.text).toBe("Hallo\nWelt");
    expect(htmlToText("<li>a</li>")).toContain("a");
  });
});

describe("HTML-Bereinigung", () => {
  const bad = '<p onclick="x()">Hi <script>alert(1)</script><a href="javascript:alert(1)">a</a><a href="  JaVa\tScript:alert(1)">b</a><a href="https://ok.de/x?a=1&b=2">c</a>'
    + '<img src="https://track.example/p.gif" alt="t"><img src="cid:logo@x"><iframe src="https://evil"></iframe><form action="x"><input name=a></form><svg onload=1><style>@import url(http://evil/x.css); p{background:url(http://evil/a.png);color:red}</style><b style="x:expression(alert(1));color:blue">fett</b></p>';
  it("entfernt Skripte, Ereignisse, gefährliche Links und Frames", () => {
    const r = sanitizeHtml(bad).html;
    expect(r).not.toMatch(/<script|onclick|javascript|<iframe|<form|<input|<svg|@import|evil|expression/i);
    expect(r).toContain('href="https://ok.de/x?a=1&amp;b=2"');
    expect(r).toContain('rel="noopener noreferrer nofollow"');
    expect(r).toContain("color:blue");
  });
  it("blockiert externe Bilder (data-remote-src) und behält cid:", () => {
    const r = sanitizeHtml(bad);
    expect(r.remoteImages).toBe(1);
    expect(r.html).toContain('data-remote-src="https://track.example/p.gif"');
    expect(r.html).not.toMatch(/\ssrc="https/);
    expect(r.html).toContain('src="cid:logo@x"');
  });
  it("lässt keine Tags aus Attributwerten entstehen", () => {
    const r = sanitizeHtml('<a title="&quot;><script>alert(1)</script>" href="https://x.de">t</a><img src="x" onerror=alert(1)>').html;
    expect(r).not.toContain("<script");
    expect(r).not.toContain("onerror");
  });
  it("schließt offene Tags und kappt CSS", () => {
    expect(sanitizeHtml("<div><b>x").html).toBe("<div><b>x</b></div>");
    expect(cleanCss("a{background:url(javascript:1)} @import 'x';")).not.toMatch(/javascript|@import/);
  });
});

describe("Logik", () => {
  it("Betreff, Antwort/Weiterleitung, Threads", () => {
    expect(normalizeSubject("AW: Re: Fwd: Angebot  42")).toBe("angebot 42");
    expect(replySubject("Angebot")).toBe("Re: Angebot"); expect(replySubject("AW: Angebot")).toBe("AW: Angebot");
    expect(forwardSubject("Angebot")).toBe("Fwd: Angebot");
    const a = rootThreadKey({ messageId: "1@x", inReplyTo: null, references: [], subject: "A", accountId: "acc" });
    const b = rootThreadKey({ messageId: "2@x", inReplyTo: "1@x", references: ["1@x"], subject: "Re: A", accountId: "acc" });
    expect(a).toBe(b);
    expect(rootThreadKey({ messageId: "1@x", inReplyTo: null, references: [], subject: "A", accountId: "other" })).not.toBe(a);
  });
  it("Antwortempfänger, Namen, Schwärzen", () => {
    const m = { from_addr: "kunde@x.de", to_addrs: [{ name: "", address: "ich@firma.de" }, { name: "", address: "kollege@firma.de" }], cc_addrs: [], direction: "in" };
    expect(replyRecipients(m, "ich@firma.de", false)).toEqual({ to: ["kunde@x.de"], cc: [] });
    expect(replyRecipients(m, "ich@firma.de", true)).toEqual({ to: ["kunde@x.de"], cc: ["kollege@firma.de"] });
    expect(nameFromAddr("", "max.muster@x.de")).toEqual({ first_name: "Max", last_name: "Muster" });
    expect(nameFromAddr("Müller, Anna", "a@x.de")).toEqual({ first_name: "Anna", last_name: "Müller" });
    expect(redact("login hunter2 failed", "hunter2")).toBe("login *** failed");
    expect(quoteReply({ from_name: "A", from_addr: "a@x.de", sent_at: new Date("2026-12-14T09:00:00Z"), body_text: "eins\nzwei" })).toMatch(/schrieb A <a@x.de>:\n> eins\n> zwei/);
  });
});

describe("SSRF-Schutz", () => {
  it("lehnt interne Ziele, Klartext und kaputte Hosts ab", () => {
    for (const h of ["localhost", "127.0.0.1", "10.0.0.5", "192.168.1.1", "169.254.169.254", "[::1]", "mail.internal", "nas", "foo.local", "0.0.0.0"]) expect(() => assertMailTarget(h, 993, "tls")).toThrow(/gesperrt/);
    expect(() => assertMailTarget("imap.example.com", 143, "none")).toThrow(/Unverschlüsselt/);
    expect(() => assertMailTarget("imap.example.com", 99999, "tls")).toThrow(/Port/);
    expect(() => assertMailTarget("a b", 993, "tls")).toThrow(/Servername/);
    expect(() => assertMailTarget("imap.example.com", 993, "tls")).not.toThrow();
  });
  it("Test-Override erlaubt nur genau Host:Port", async () => {
    process.env.NEXUS_ALLOW_PRIVATE_HOSTS = "127.0.0.1:4999";
    expect(() => assertMailTarget("127.0.0.1", 4999, "none")).not.toThrow();
    expect(() => assertMailTarget("127.0.0.1", 5000, "none")).toThrow();
    await expect(openSocket("localhost", 4999, "tls")).rejects.toThrow(/gesperrt/);
    delete process.env.NEXUS_ALLOW_PRIVATE_HOSTS;
  });
  it("löst DNS auf und verwirft interne Ergebnisse", async () => {
    await expect(openSocket("localtest.me", 993, "tls", 3000)).rejects.toThrow(/gesperrt|nicht gefunden/);
  });
});

describe("IMAP/SMTP gegen Fake-Server", () => {
  let fm: any; let tlsMat: { key: string; cert: string };
  const hosts = () => `127.0.0.1:${fm.imap},127.0.0.1:${fm.smtp},127.0.0.1:${fm.imapTls},127.0.0.1:${fm.smtpTls}`;
  beforeAll(async () => {
    const ss = (await import("selfsigned")).default as any;
    const p = await ss.generate([{ name: "commonName", value: "fake.test" }], { keySize: 2048, algorithm: "sha256", extensions: [{ name: "subjectAltName", altNames: [{ type: 7, ip: "127.0.0.1" }] }] });
    tlsMat = { key: p.private, cert: p.cert };
    fm = await startFakeMail({ users: { "me@example.test": "pä$$wort\"x" }, tls: tlsMat });
    process.env.NEXUS_ALLOW_PRIVATE_HOSTS = hosts();
  });
  afterAll(async () => { delete process.env.NEXUS_ALLOW_PRIVATE_HOSTS; await fm.close(); });
  const imapO = (port: number, security: any, pass = "pä$$wort\"x") => ({ host: "127.0.0.1", port, security, user: "me@example.test", pass, timeoutMs: 5000 });
  const pOpts = { lastUid: 0, uidValidity: null, maxBytes: 100_000, maxNew: 50, initialLimit: 200 };

  it("Verbindungstest: Login ok (Klartext, STARTTLS, TLS) und falsches Passwort", async () => {
    for (const [port, sec] of [[fm.imap, "none"], [fm.imap, "starttls"], [fm.imapTls, "tls"]] as const) {
      const c = new ImapClient(imapO(port, sec)); await c.connect(); await c.login(); expect((await c.examine()).uidValidity).toBe(1000); await c.logout();
    }
    const c = new ImapClient(imapO(fm.imap, "none", "falsch")); await c.connect();
    await expect(c.login()).rejects.toThrow(/Anmeldung abgelehnt/); c.close();
    for (const [port, sec] of [[fm.smtp, "none"], [fm.smtp, "starttls"], [fm.smtpTls, "tls"]] as const) await smtpCheck({ host: "127.0.0.1", port, security: sec, user: "me@example.test", pass: "pä$$wort\"x", timeoutMs: 5000 });
    await expect(smtpCheck({ host: "127.0.0.1", port: fm.smtp, security: "none", user: "me@example.test", pass: "x", timeoutMs: 5000 })).rejects.toThrow(/Anmeldung abgelehnt/);
  });

  it("ruft inkrementell per UID ab, begrenzt Größe und erkennt UIDVALIDITY-Wechsel", async () => {
    fm.addMessage(rawMail({ subject: "Eins", text: "erste" }), ["\\Seen"]);
    fm.addMessage(rawMail({ subject: "Zwei", text: "zweite" }));
    fm.addMessage(rawMail({ subject: "Groß", text: "x".repeat(200_000) }));
    const got: any[] = [];
    const r1 = await pullInbox(imapO(fm.imap, "none"), pOpts, async (m) => { got.push(m); });
    expect(got.map((m) => m.uid)).toEqual([1, 2, 3]);
    expect(got[0].flags).toContain("\\Seen"); expect(got[1].flags).not.toContain("\\Seen");
    expect(got[2].headerOnly).toBe(true); expect(got[2].raw.length).toBeLessThan(2000);
    expect(parseMail(got[0].raw).subject).toBe("Eins");
    expect(r1.uidValidity).toBe(1000);
    // nichts Neues → nichts (obwohl „n:*“ immer die letzte UID liefert)
    const again: any[] = []; await pullInbox(imapO(fm.imap, "none"), { ...pOpts, lastUid: 3, uidValidity: 1000 }, async (m) => { again.push(m); });
    expect(again).toEqual([]);
    fm.addMessage(rawMail({ subject: "Drei" }));
    const inc: any[] = []; await pullInbox(imapO(fm.imap, "starttls"), { ...pOpts, lastUid: 3, uidValidity: 1000 }, async (m) => { inc.push(m.uid); });
    expect(inc).toEqual([4]);
    const sel: any[] = []; const full: number[] = [];
    fm.state.uidValidity = 2000;
    await pullInbox(imapO(fm.imapTls, "tls"), { ...pOpts, lastUid: 4, uidValidity: 1000, onSelect: async (v) => { sel.push(v); } }, async (m) => { full.push(m.uid); });
    expect(sel[0]).toEqual({ uidValidity: 2000, reset: true }); expect(full).toEqual([1, 2, 3, 4]);
    fm.state.uidValidity = 1000;
  });

  it("Erstabruf begrenzt auf die neuesten N", async () => {
    const got: number[] = [];
    await pullInbox(imapO(fm.imap, "none"), { ...pOpts, initialLimit: 2 }, async (m) => { got.push(m.uid); });
    expect(got).toEqual([3, 4]);
  });

  it("sendet per SMTP (UTF-8, Punkt-Stuffing, Anhang) und die Mail ist wieder lesbar", async () => {
    const att = { filename: "Übersicht.txt", mime: "text/plain", data: Buffer.from("anhang\n.punkt") };
    for (const [port, sec] of [[fm.smtp, "starttls"], [fm.smtpTls, "tls"]] as const) {
      await smtpSend({ host: "127.0.0.1", port, security: sec, user: "me@example.test", pass: "pä$$wort\"x", timeoutMs: 5000 },
        { from: { name: "Ich Müller", address: "me@example.test" }, to: ["kunde@x.de"], cc: ["cc@x.de"], subject: "Grüße – Angebot", text: "Hallo Äpfel\n.einzelner Punkt\n\nEnde", inReplyTo: "abc@x.de", references: ["abc@x.de"], messageId: "n1@example.test", attachments: [att] });
    }
    const s = fm.state.sent[0];
    expect(s.from).toBe("me@example.test"); expect(s.to).toEqual(["kunde@x.de", "cc@x.de"]); expect(s.user).toBe("me@example.test");
    const p = parseMail(Buffer.from(s.data));
    expect(p.subject).toBe("Grüße – Angebot"); expect(p.from).toEqual({ name: "Ich Müller", address: "me@example.test" });
    expect(p.text).toContain(".einzelner Punkt"); expect(p.text).toContain("Äpfel");
    expect(p.inReplyTo).toBe("abc@x.de"); expect(p.attachments[0].filename).toBe("Übersicht.txt"); expect(p.attachments[0].data!.toString()).toBe("anhang\n.punkt");
    expect(fm.state.sent).toHaveLength(2);
  });

  it("schützt vor Header-Injection und ungültigen Adressen", () => {
    const base = { from: { name: "A\r\nBcc: x@y.de", address: "a@x.de" }, to: ["b@x.de"], subject: "Hi\r\nBcc: evil@x.de", text: "t", messageId: "m@x" };
    const raw = buildMessage(base).toString();
    expect(raw).not.toMatch(/\r\nBcc:/i);
    expect(() => buildMessage({ ...base, to: ["b@x.de>\r\nRCPT"] })).toThrow(/Ungültige/);
  });

  it("meldet Zugangsdaten nie in Fehlern: abgelehnter Empfänger", async () => {
    const f2 = await startFakeMail({ users: { "me@example.test": "pw" }, rejectRcpt: ["weg@x.de"] });
    process.env.NEXUS_ALLOW_PRIVATE_HOSTS += `,127.0.0.1:${f2.smtp}`;
    await expect(smtpSend({ host: "127.0.0.1", port: f2.smtp, security: "none", user: "me@example.test", pass: "pw", timeoutMs: 5000 }, { from: { name: "", address: "me@example.test" }, to: ["weg@x.de"], subject: "s", text: "t", messageId: "x@y" })).rejects.toThrow(/550/);
    await f2.close();
  });
});
