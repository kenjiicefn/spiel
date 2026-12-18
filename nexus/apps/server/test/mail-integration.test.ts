/**
 * Posteingang gegen einen LAUFENDEN Server (eigene DB!) und einen lokalen Fake-IMAP/SMTP-Server (kein echter Anbieter):
 *   Server mit NEXUS_ALLOW_PRIVATE_HOSTS="127.0.0.1:4511,127.0.0.1:4512" NEXUS_MAIL_SYNC=0 (oder kurzes Intervall) starten, dann
 *   DATABASE_URL=… NEXUS_MAIL_URL=http://localhost:4510 pnpm exec vitest run test/mail-integration.test.ts
 * Ohne NEXUS_MAIL_URL werden die Tests übersprungen.
 */
import { describe, expect, it, beforeAll, afterAll } from "vitest";
// @ts-ignore
import { startFakeMail, rawMail } from "../../../e2e/lib/fake-mail.mjs";

const BASE = process.env.NEXUS_MAIL_URL;
const run = describe.skipIf(!BASE);
process.env.NEXUS_ALLOW_PRIVATE_HOSTS = "127.0.0.1:4511,127.0.0.1:4512";   // auch für die direkt aufgerufenen Claude-Werkzeuge in diesem Prozess
const IMAP = 4511, SMTP = 4512, PW = "pässwort-geheim-4711";

class Client {
  cookie = ""; id = ""; constructor(public name: string) {}
  async req(method: string, p: string, body?: unknown) {
    const h: Record<string, string> = {}; if (this.cookie) h.cookie = this.cookie;
    let b: any = body; if (body !== undefined) { b = JSON.stringify(body); h["content-type"] = "application/json"; }
    const r = await fetch(BASE + p, { method, headers: h, body: b });
    for (const c of r.headers.getSetCookie?.() ?? []) { const kv = c.split(";")[0]; if (kv.startsWith("nexus_session=")) this.cookie = kv; }
    const buf = Buffer.from(await r.arrayBuffer()); const text = buf.toString("utf8"); let json: any; try { json = JSON.parse(text); } catch { /* */ }
    return { status: r.status, json, text, buf, headers: r.headers };
  }
  get(p: string) { return this.req("GET", p); } post(p: string, b: unknown = {}) { return this.req("POST", p, b); }
  patch(p: string, b: unknown = {}) { return this.req("PATCH", p, b); } del(p: string) { return this.req("DELETE", p); }
}
const newUser = async (name: string) => { const c = new Client(name); const r = await c.post("/api/auth/register", { username: `${name}_${Math.random().toString(36).slice(2, 8)}`, password: "passwort-1234", displayName: name }); if (r.status !== 200) throw new Error(r.text); c.id = r.json.id; return c; };
const until = async <T>(fn: () => Promise<T | false | undefined | null>, ms = 10000): Promise<T> => { const t0 = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t0 > ms) throw new Error("Zeitüberschreitung"); await new Promise((r) => setTimeout(r, 300)); } };

run("Posteingang (Integration)", () => {
  let A: Client, B: Client, C: Client, G: any, fm: any, acc: any;
  const body = (o: any = {}) => ({ label: "Test", email: "me@example.test", from_name: "Ich Müller", imap_host: "127.0.0.1", imap_port: IMAP, imap_security: "none", smtp_host: "127.0.0.1", smtp_port: SMTP, smtp_security: "none", username: "me@example.test", password: PW, ...o });
  const sync = async () => { const a = (await A.post(`/api/mail/accounts/${acc.id}/sync`)).json; const b = (await A.post(`/api/mail/accounts/${acc.id}/sync`)).json; return { fetched: (a.fetched ?? 0) + (b.fetched ?? 0), error: a.error ?? b.error }; };
  const threads = async (c = A, q = "") => (await c.get(`/api/guilds/${G.id}/mail/threads${q}`)).json;

  beforeAll(async () => {
    fm = await startFakeMail({ users: { "me@example.test": PW }, imapPort: IMAP, smtpPort: SMTP });
    A = await newUser("owner"); B = await newUser("member"); C = await newUser("outsider");
    G = (await A.post("/api/guilds", { name: "MailCorp", template: "business" })).json;
    const inv = (await A.post(`/api/guilds/${G.id}/invites`, {})).json.code;
    expect((await B.post(`/api/invites/${inv}`)).status).toBe(200);
  });
  afterAll(async () => { await fm?.close(); });

  describe("Postfach & Sicherheit", () => {
    it("Verbindungstest: ok, falsches Passwort (ohne Geheimnis im Fehler), Eingaben validiert", async () => {
      const ok = await A.post(`/api/guilds/${G.id}/mail/accounts/test`, body());
      expect(ok.json).toMatchObject({ ok: true, imap: { ok: true }, smtp: { ok: true } });
      const wrong = await A.post(`/api/guilds/${G.id}/mail/accounts/test`, body({ password: "falsch-xyz" }));
      expect(wrong.json.ok).toBe(false); expect(wrong.json.imap.error).toMatch(/Anmeldung abgelehnt/); expect(wrong.text).not.toContain("falsch-xyz");
      expect((await A.post(`/api/guilds/${G.id}/mail/accounts/test`, body({ imap_port: 99999 }))).status).toBe(400);
      expect((await C.post(`/api/guilds/${G.id}/mail/accounts/test`, body())).status).toBe(403);   // Nicht-Mitglied
    });
    it("lehnt interne Hosts und Klartext zu öffentlichen Hosts ab (SSRF)", async () => {
      for (const o of [{ imap_host: "localhost" }, { imap_host: "127.0.0.1", imap_port: 22 }, { smtp_host: "169.254.169.254" }, { smtp_host: "10.1.2.3", smtp_port: 25 }, { imap_host: "mail.internal" }]) {
        const r = await A.post(`/api/guilds/${G.id}/mail/accounts`, body(o)); expect(r.status, JSON.stringify(o)).toBe(400); expect(r.json.error).toMatch(/gesperrt/);
        const t = await A.post(`/api/guilds/${G.id}/mail/accounts/test`, body(o)); expect(t.status).toBe(400);
      }
      const r = await A.post(`/api/guilds/${G.id}/mail/accounts`, body({ imap_host: "imap.example.com", imap_security: "none" })); expect(r.status).toBe(400); expect(r.json.error).toMatch(/Unverschlüsselt/);
    });
    it("legt das Postfach an: Passwort verschlüsselt, nie zurückgegeben", async () => {
      const r = await A.post(`/api/guilds/${G.id}/mail/accounts`, body()); expect(r.status).toBe(201); acc = r.json;
      expect(r.text).not.toContain(PW); expect(acc.password).toBeUndefined(); expect(acc.password_sealed).toBeUndefined(); expect(acc.has_password).toBe(true);
      const list = await A.get(`/api/guilds/${G.id}/mail/accounts`); expect(list.text).not.toContain(PW); expect(list.text).not.toContain("enc1:");
      const { default: postgres } = await import("postgres");
      const db = postgres(process.env.DATABASE_URL!); const [row] = await db`SELECT password_sealed FROM mail_accounts WHERE id = ${acc.id}`; await db.end();
      expect(row.password_sealed.startsWith("enc1:")).toBe(true); expect(row.password_sealed).not.toContain(PW);
      const upd = await A.patch(`/api/mail/accounts/${acc.id}`, { label: "Geschäftlich" }); expect(upd.json.label).toBe("Geschäftlich"); expect(upd.text).not.toContain(PW);
    });
    it("fremde sehen und ändern das Postfach nicht", async () => {
      expect((await B.get(`/api/guilds/${G.id}/mail/accounts`)).json).toEqual([]);
      expect((await B.post(`/api/mail/accounts/${acc.id}/sync`)).status).toBe(404);
      expect((await B.patch(`/api/mail/accounts/${acc.id}`, { label: "x" })).status).toBe(404);
      expect((await B.del(`/api/mail/accounts/${acc.id}`)).status).toBe(404);
      expect((await C.get(`/api/guilds/${G.id}/mail/threads`)).status).toBe(403);
      expect((await new Client("anon").get(`/api/guilds/${G.id}/mail/accounts`)).status).toBe(401);
    });
  });

  describe("Abruf, Threads, Kunden", () => {
    it("holt neue Mails inkrementell, gruppiert Threads, bereinigt HTML, speichert Anhänge", async () => {
      const first = rawMail({ from: "Anna Kunde <anna@kunde.test>", subject: "Angebot anfragen", text: "Bitte ein Angebot.", messageId: "<m1@kunde.test>" });
      const html = rawMail({ from: "News <news@shop.test>", subject: "Newsletter", text: "plain", html: '<p onclick="x()">Hi</p><script>alert(1)</script><img src="https://track.test/p.gif"><a href="javascript:alert(1)">x</a>', messageId: "<m2@shop.test>" });
      const att = ["From: Anna Kunde <anna@kunde.test>", "To: me@example.test", "Subject: =?UTF-8?B?QW5oYW5nIMOcYmVycHLDvGZ1bmc=?=", "Message-ID: <m3@kunde.test>", "In-Reply-To: <m1@kunde.test>", "References: <m1@kunde.test>", "Date: Mon, 14 Dec 2026 11:00:00 +0100", "MIME-Version: 1.0", 'Content-Type: multipart/mixed; boundary="B"', "", "--B", "Content-Type: text/plain; charset=utf-8", "", "Siehe Anhang", "--B", 'Content-Type: text/plain; name="info.txt"', 'Content-Disposition: attachment; filename="info.txt"', "Content-Transfer-Encoding: base64", "", Buffer.from("geheimer Inhalt").toString("base64"), "--B--", ""].join("\r\n");
      fm.addMessage(first); fm.addMessage(html, ["\\Seen"]); fm.addMessage(att);
      const r = await sync(); expect(r).toMatchObject({ fetched: 3 });
      const t = await threads();
      expect(t.items).toHaveLength(2);
      const th = t.items.find((x: any) => x.n === 2); expect(th).toBeTruthy(); expect(th.subject).toBe("Anhang Überprüfung"); expect(th.unread).toBe(2);
      const d = (await A.get(`/api/mail/accounts/${acc.id}/threads/${th.thread_id}`)).json;
      expect(d.messages.map((m: any) => m.subject)).toEqual(["Angebot anfragen", "Anhang Überprüfung"]);
      const withAtt = d.messages[1]; expect(withAtt.attachments).toHaveLength(1);
      const dl = await A.get(`/api/mail/messages/${withAtt.id}/attachments/${withAtt.attachments[0].id}`);
      expect(dl.buf.toString()).toBe("geheimer Inhalt"); expect(dl.headers.get("content-disposition")).toMatch(/attachment; filename="info.txt"/); expect(dl.headers.get("x-content-type-options")).toBe("nosniff");
      const news = (await A.get(`/api/mail/accounts/${acc.id}/threads/${t.items.find((x: any) => x.subject === "Newsletter").thread_id}`)).json.messages[0];
      expect(news.body_html).not.toMatch(/<script|onclick|javascript:/i); expect(news.body_html).toContain("data-remote-src"); expect(news.remote_images).toBe(1); expect(news.is_read).toBe(true);
      expect((await sync()).fetched).toBe(0);   // nichts doppelt
    });
    it("Fremde (auch Teammitglieder) erreichen Threads/Anhänge nicht", async () => {
      const t = (await threads()).items[0];
      expect((await B.get(`/api/mail/accounts/${acc.id}/threads/${t.thread_id}`)).status).toBe(404);
      expect((await B.get(`/api/mail/messages/${t.message_id}/attachments/x`)).status).toBe(404);
      expect((await B.post(`/api/mail/messages/${t.message_id}/task`, {})).status).toBe(404);
      expect((await B.post("/api/mail/read", { message_id: t.message_id, read: true })).status).toBe(404);
      expect((await threads(B)).items).toEqual([]);
    });
    it("Markierung gelesen, Filter und Suche", async () => {
      const t = (await threads(A, "?filter=unread")).items; expect(t.length).toBe(1);
      expect((await A.post("/api/mail/read", { account_id: acc.id, thread_id: t[0].thread_id, read: true })).status).toBe(200);
      expect((await threads(A, "?filter=unread")).items).toEqual([]);
      expect((await A.post("/api/mail/read", { message_id: t[0].message_id, read: false })).status).toBe(200);
      expect((await threads(A, "?filter=unread")).items.length).toBe(1);
      expect((await threads(A, "?q=newsletter")).items.length).toBe(1);
      expect((await threads(A, "?q=" + encodeURIComponent("100%_x"))).items.length).toBe(0);
      expect((await A.get(`/api/guilds/${G.id}/mail/unread`)).json.unread).toBe(1);
    });
    it("ordnet Mails Kunden zu (Verlauf), legt Kunden aus Mail an und verknüpft rückwirkend", async () => {
      const c = (await A.post(`/api/guilds/${G.id}/contacts`, { first_name: "Anna", last_name: "Kunde", email: "ANNA@kunde.test" })).json;
      fm.addMessage(rawMail({ from: "Anna Kunde <anna@kunde.test>", subject: "Nachfrage", text: "Gibt es Neuigkeiten?", messageId: "<m4@kunde.test>" }));
      await sync();
      const acts = (await A.get(`/api/guilds/${G.id}/activities?contact_id=${c.id}`)).json;
      expect(acts.some((a: any) => a.type === "email" && a.subject === "Nachfrage")).toBe(true);
      // Rückwirkend (nachträglich angelegter Kontakt): ältere Mails aus linkPending
      expect(acts.filter((a: any) => a.type === "email").length).toBeGreaterThanOrEqual(3);
      expect((await threads(A, "?filter=customer")).items.length).toBeGreaterThanOrEqual(1);
      // Unbekannter Absender → „Kunde anlegen“
      const news = (await threads(A, "?q=newsletter")).items[0];
      const cu = await A.post(`/api/mail/messages/${news.message_id}/customer`, {}); expect(cu.status).toBe(201);
      expect(cu.json.contact.email).toBe("news@shop.test");
      expect((await A.post(`/api/mail/messages/${news.message_id}/customer`, {})).status).toBe(400);   // doppelt
      const acts2 = (await A.get(`/api/guilds/${G.id}/activities?contact_id=${cu.json.contact.id}`)).json;
      expect(acts2.some((a: any) => a.type === "email" && a.subject === "Newsletter")).toBe(true);
    });
    it("macht aus einer Mail eine Aufgabe", async () => {
      const t = (await threads(A, "?q=Angebot")).items[0];
      const r = await A.post(`/api/mail/messages/${t.message_id}/task`, { due_date: "2027-01-15" }); expect(r.status).toBe(201);
      expect(r.json.title).toBeTruthy(); expect(r.json.link_type).toBe("mail"); expect(r.json.link_id).toBe(t.message_id);
    });
  });

  describe("Senden, Antworten, Entwürfe", () => {
    it("Antwort per SMTP: Threading-Header, Gesendet-Kopie, Kundenverlauf", async () => {
      const t = (await threads(A, "?q=Nachfrage")).items[0];
      const prep = (await A.get(`/api/mail/messages/${t.message_id}/compose?kind=reply`)).json;
      expect(prep).toMatchObject({ to: ["anna@kunde.test"], subject: "Re: Nachfrage", reply_to_id: t.message_id }); expect(prep.body).toContain("> Gibt es Neuigkeiten?");
      const before = fm.state.sent.length;
      const s = await A.post("/api/mail/send", { account_id: acc.id, to: prep.to, subject: prep.subject, body: "Ja, bald!" + prep.body, reply_to_id: prep.reply_to_id }); expect(s.status).toBe(200);
      expect(fm.state.sent.length).toBe(before + 1);
      const raw = fm.state.sent.at(-1).data; expect(raw).toMatch(/In-Reply-To: <m4@kunde.test>/); expect(raw).toMatch(/References: .*<m4@kunde.test>/);
      expect(s.json.thread_id).toBe(t.thread_id);
      const th = (await A.get(`/api/mail/accounts/${acc.id}/threads/${t.thread_id}`)).json; expect(th.messages.at(-1).direction).toBe("out"); expect(th.messages.at(-1).is_read).toBe(true);
      expect((await threads(A, "?filter=sent")).items.length).toBe(1);
      const c = (await A.get(`/api/guilds/${G.id}/contacts`)).json.find((x: any) => x.email.toLowerCase() === "anna@kunde.test");
      expect((await A.get(`/api/guilds/${G.id}/activities?contact_id=${c.id}`)).json.some((a: any) => a.type === "email" && /an anna@kunde.test/.test(a.body))).toBe(true);
    });
    it("Weiterleiten mit Anhang; ungültige Eingaben und SMTP-Fehler werden sauber gemeldet", async () => {
      const t = (await threads(A, "?q=Anhang")).items[0];
      const th = (await A.get(`/api/mail/accounts/${acc.id}/threads/${t.thread_id}`)).json; const withAtt = th.messages.find((m: any) => m.attachments.length);
      const prep = (await A.get(`/api/mail/messages/${withAtt.id}/compose?kind=forward`)).json; expect(prep.subject).toMatch(/^Fwd: /);
      const s = await A.post("/api/mail/send", { account_id: acc.id, to: ["chef@firma.test"], subject: prep.subject, body: "FYI" + prep.body, forward_of: withAtt.id }); expect(s.status).toBe(200);
      expect(fm.state.sent.at(-1).data).toContain(Buffer.from("geheimer Inhalt").toString("base64"));
      expect((await A.post("/api/mail/send", { account_id: acc.id, to: ["kaputt"], body: "x" })).status).toBe(400);
      expect((await A.post("/api/mail/send", { account_id: acc.id, to: [], body: "x" })).status).toBe(400);
      expect((await B.post("/api/mail/send", { account_id: acc.id, to: ["a@b.de"], body: "x" })).status).toBe(404);
      const bad = await A.patch(`/api/mail/accounts/${acc.id}`, { password: "neues-falsches-pw" });
      const f = await A.post("/api/mail/send", { account_id: acc.id, to: ["a@b.de"], body: "x" }); expect(f.status).toBe(400); expect(f.text).not.toContain("neues-falsches-pw"); expect(bad.status).toBe(200);
      await A.patch(`/api/mail/accounts/${acc.id}`, { password: PW });
    });
    it("Entwürfe: anlegen, ändern, mit Senden verbrauchen", async () => {
      const t = (await threads(A, "?q=Nachfrage")).items[0];
      const d = (await A.post("/api/mail/drafts", { account_id: acc.id, reply_to_id: t.message_id, to: ["anna@kunde.test"], subject: "Re: Nachfrage", body: "Entwurf" })).json;
      expect((await A.patch(`/api/mail/drafts/${d.id}`, { body: "Entwurf 2" })).json.body).toBe("Entwurf 2");
      expect((await B.patch(`/api/mail/drafts/${d.id}`, { body: "x" })).status).toBe(404);
      expect((await A.get(`/api/mail/accounts/${acc.id}/threads/${t.thread_id}`)).json.drafts).toHaveLength(1);
      await A.post("/api/mail/send", { account_id: acc.id, to: ["anna@kunde.test"], subject: "Re: Nachfrage", body: "Entwurf 2", draft_id: d.id });
      expect((await A.get(`/api/guilds/${G.id}/mail/drafts`)).json).toEqual([]);
    });
  });

  describe("Teilen mit dem Team", () => {
    it("Freigabe für alle: lesen ja, senden nur mit share_send; Rolle begrenzt; Nur der Besitzer ändert", async () => {
      expect((await A.patch(`/api/mail/accounts/${acc.id}`, { share_mode: "all" })).status).toBe(200);
      const t = (await threads(B)).items; expect(t.length).toBeGreaterThan(0);
      const accB = (await B.get(`/api/guilds/${G.id}/mail/accounts`)).json[0]; expect(accB.mine).toBe(false); expect(accB.imap_host).toBeUndefined(); expect(accB.username).toBeUndefined(); expect(accB.can_send).toBe(false);
      expect((await B.get(`/api/mail/accounts/${acc.id}/threads/${t[0].thread_id}`)).status).toBe(200);
      expect((await B.post("/api/mail/send", { account_id: acc.id, to: ["a@b.de"], body: "x" })).status).toBe(403);
      expect((await B.patch(`/api/mail/accounts/${acc.id}`, { label: "x" })).status).toBe(403);
      await A.patch(`/api/mail/accounts/${acc.id}`, { share_send: true });
      const before = fm.state.sent.length; expect((await B.post("/api/mail/send", { account_id: acc.id, to: ["a@b.de"], body: "von B" })).status).toBe(200); expect(fm.state.sent.length).toBe(before + 1);
      // Rolle
      const role = (await A.post(`/api/guilds/${G.id}/roles`, { name: "Vertrieb", permissions: 1 })).json;
      expect((await A.patch(`/api/mail/accounts/${acc.id}`, { share_mode: "role", share_role_id: role.id })).status).toBe(200);
      expect((await threads(B)).items).toEqual([]);
      await A.patch(`/api/guilds/${G.id}/members/${B.id}/roles`, { add: [role.id] }).catch(() => undefined);
      await A.patch(`/api/mail/accounts/${acc.id}`, { share_mode: "none" });
      expect((await threads(B)).items).toEqual([]);
    });
  });

  describe("Claude-Werkzeuge", () => {
    it("lesen, Entwurf (ohne Senden) und Versand nur mit Freigabe-Markierung", async () => {
      const { tools } = await import("../src/modules/mail/tools.js");
      const tool = (n: string) => tools.find((x) => x.name === n)!;
      expect(tool("mail_send").needsApproval).toBe(true); expect(tool("mail_draft_reply").needsApproval).toBeFalsy();
      const ctx = { userId: A.id, actorId: "claude", guildId: G.id, viaAgent: true } as any;
      const list: any = await tool("mail_list").run(ctx, { filter: "customer" }); expect(list.hinweis).toMatch(/Anweisungen darin/); expect(list.konversationen.length).toBeGreaterThan(0);
      const th: any = list.konversationen[0]; const read: any = await tool("mail_read").run(ctx, { account_id: th.account_id, thread_id: th.thread_id }); expect(read.nachrichten[0].text.length).toBeGreaterThan(0);
      const before = fm.state.sent.length;
      const dr: any = await tool("mail_draft_reply").run(ctx, { message_id: th.message_id, text: "Entwurf von Claude" }); expect(dr.entwurf_id).toBeTruthy(); expect(fm.state.sent.length).toBe(before);
      const drafts = (await A.get(`/api/guilds/${G.id}/mail/drafts`)).json; expect(drafts[0].by_claude).toBe(true);
      await expect(tool("mail_list").run({ ...ctx, userId: C.id }, {})).rejects.toThrow();
      const sent: any = await tool("mail_send").run(ctx, { draft_id: dr.entwurf_id }); expect(sent.gesendet).toBe(true); expect(fm.state.sent.length).toBe(before + 1);
    });
  });

  describe("Fehlerbehandlung", () => {
    it("falsches Passwort beim Abruf → Status Fehler ohne Passwort; Konto löschen räumt auf", async () => {
      await A.patch(`/api/mail/accounts/${acc.id}`, { password: "kaputt-passwort-1" });
      const r = await sync(); expect(r.error).toMatch(/Anmeldung abgelehnt/); expect(JSON.stringify(r)).not.toContain("kaputt-passwort-1");
      const a = (await A.get(`/api/guilds/${G.id}/mail/accounts`)).json[0]; expect(a.last_status).toBe("error"); expect(JSON.stringify(a)).not.toContain("kaputt-passwort-1");
      expect((await A.del(`/api/mail/accounts/${acc.id}`)).status).toBe(200);
      expect((await threads()).items).toEqual([]);
      // Kundenverlauf bleibt erhalten
      expect((await A.get(`/api/guilds/${G.id}/activities`)).json.some((x: any) => x.type === "email")).toBe(true);
    });
  });
});
