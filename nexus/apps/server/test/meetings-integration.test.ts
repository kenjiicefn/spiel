/**
 * Besprechungen gegen einen LAUFENDEN Server mit eigener DB (legt Nutzer/Server an) und simuliertem Claude (e2e/meetings-fake-claude.mjs):
 *   NEXUS_MEETINGS_URL=http://localhost:4520 DATABASE_URL=postgres://nexus:nexus@localhost:5432/nx_p2f pnpm exec vitest run test/meetings-integration.test.ts
 * Der Server muss mit CLAUDE_BIN=<repo>/e2e/meetings-fake-claude.mjs gestartet sein. Ohne NEXUS_MEETINGS_URL übersprungen.
 */
import { describe, expect, it, beforeAll } from "vitest";

const BASE = process.env.NEXUS_MEETINGS_URL;
const run = describe.skipIf(!BASE);
const TOKEN = "sk-ant-oat01-test-" + "x".repeat(60) + "Ab12";

class Client {
  cookie = ""; id = "";
  async req(method: string, p: string, body?: unknown) {
    const h: Record<string, string> = {};
    if (this.cookie) h.cookie = this.cookie;
    if (body !== undefined) h["content-type"] = "application/json";
    const r = await fetch(BASE + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const c of r.headers.getSetCookie?.() ?? []) { const kv = c.split(";")[0]; if (kv.startsWith("nexus_session=")) this.cookie = kv; }
    const text = await r.text(); let json: any; try { json = JSON.parse(text); } catch { /* */ }
    return { status: r.status, json, text };
  }
  get(p: string) { return this.req("GET", p); }
  post(p: string, b: unknown = {}) { return this.req("POST", p, b); }
  put(p: string, b: unknown = {}) { return this.req("PUT", p, b); }
  patch(p: string, b: unknown = {}) { return this.req("PATCH", p, b); }
  del(p: string) { return this.req("DELETE", p); }
}
async function newUser(name: string) {
  const c = new Client();
  const r = await c.post("/api/auth/register", { username: `${name.toLowerCase()}_${Math.random().toString(36).slice(2, 8)}`, password: "passwort-1234", displayName: name });
  if (r.status !== 200) throw new Error(`Registrierung: ${r.status} ${r.text}`);
  c.id = r.json.id; return c;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until<T>(fn: () => Promise<T | null | false>, ms = 20000): Promise<T> {
  const t0 = Date.now();
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t0 > ms) throw new Error("Zeitüberschreitung"); await sleep(300); }
}

run("Besprechungen (Integration)", () => {
  let A: Client, B: Client, C: Client, D: Client, gid: string, voice: string, docs: string, general: string;
  let live: any;

  beforeAll(async () => {
    A = await newUser("Anna"); B = await newUser("Ben"); C = await newUser("Carl"); D = await newUser("Dora");
    const g = (await A.post("/api/guilds", { name: "MeetCorp", template: "business" })).json;
    gid = g.id; docs = g.channels.find((c: any) => c.type === "docs").id; general = g.channels.find((c: any) => c.type === "text").id;
    voice = (await A.post(`/api/guilds/${gid}/channels`, { name: "Besprechungsraum", type: "voice" })).json.id;
    const inv = (await A.post(`/api/guilds/${gid}/invites`, {})).json;
    for (const c of [B, C]) expect((await c.post(`/api/invites/${inv.code}`)).status).toBe(200);
    // Dora ist NICHT Mitglied dieses Servers
    expect((await A.put("/api/me/claude-abo", { token: TOKEN })).status).toBe(200);
  });

  it("Live-Protokoll starten: alle im Kanal sehen es; zweites Starten wird abgelehnt", async () => {
    expect((await B.get(`/api/channels/${voice}/meetings/live`)).json.meeting).toBeNull();
    const r = await A.post(`/api/channels/${voice}/meetings`, { title: "Preisrunde" });
    expect(r.status, r.text).toBe(200);
    live = r.json;
    expect(live.status).toBe("live"); expect(live.participants).toEqual([expect.objectContaining({ user_id: A.id, consent: "granted" })]);
    const seen = (await B.get(`/api/channels/${voice}/meetings/live`)).json;
    expect(seen.meeting.id).toBe(live.id); expect(seen.my_consent).toBeNull(); expect(seen.can_end).toBe(false);
    expect((await B.post(`/api/channels/${voice}/meetings`, {})).status).toBe(409);
    expect((await D.get(`/api/channels/${voice}/meetings/live`)).status).toBe(403);   // kein Mitglied
  });

  it("Ohne Zustimmung nimmt der Server keine Sprache an; Ablehnen verhindert jeden Beitrag", async () => {
    const seg = { segments: [{ text: "Das sage ich ohne Zustimmung" }] };
    expect((await B.post(`/api/meetings/${live.id}/segments`, seg)).status).toBe(403);
    expect((await B.post(`/api/meetings/${live.id}/notes`, { text: "x" })).status).toBe(403);
    expect((await B.post(`/api/meetings/${live.id}/transcript`, { text: "Ben: x" })).status).toBe(403);
    expect((await B.post(`/api/meetings/${live.id}/consent`, { granted: false })).json.consent).toBe("declined");
    expect((await B.post(`/api/meetings/${live.id}/segments`, seg)).status).toBe(403);
    // Abgelehnt: sieht Metadaten, aber nie den Inhalt
    const d = (await B.get(`/api/meetings/${live.id}`)).json;
    expect(d.restricted).toBe(true); expect(d.segments).toEqual([]); expect(d.summary).toBeNull();
    expect((await B.get(`/api/meetings/${live.id}/transcript.txt`)).status).toBe(403);
  });

  it("Mit Zustimmung: Sprache nur als eigener Sprecher, Zeitstempel, Notiz, Limits", async () => {
    expect((await C.post(`/api/meetings/${live.id}/consent`, { granted: true })).json.consent).toBe("granted");
    const t0 = Date.now();
    const r = await A.post(`/api/meetings/${live.id}/segments`, { segments: [{ text: "Wir erhöhen den Preis um fünf Prozent, das ist beschlossen.", at: t0 }, { text: "   " }, { text: "Wer informiert die Kunden?", at: t0 + 3000 }] });
    expect(r.json.saved).toBe(2);
    expect((await C.post(`/api/meetings/${live.id}/segments`, { segments: [{ text: "Carl übernimmt die Mail an die Kunden bis 2026-12-24.", at: t0 + 6000 }] })).json.saved).toBe(1);
    expect((await C.post(`/api/meetings/${live.id}/notes`, { text: "Budget prüfen" })).status).toBe(200);
    // Sprecher steht fest: kein Fremdname im Request möglich
    const spoof = await A.post(`/api/meetings/${live.id}/segments`, { segments: [{ text: "x", speaker: "Ben", user_id: B.id }] });
    expect(spoof.status).toBe(200);
    const d = (await A.get(`/api/meetings/${live.id}`)).json;
    const names = d.segments.map((s: any) => s.speaker);
    expect(names).toContain("Anna"); expect(names).toContain("Carl"); expect(names).not.toContain("Ben");
    expect(d.segments.every((s: any) => s.source === "speech" || s.source === "note")).toBe(true);
    expect(d.segments.find((s: any) => s.text.startsWith("Wir erhöhen")).offset_ms).toBeGreaterThanOrEqual(0);
    // Zu viele Segmente / zu lange Texte
    expect((await A.post(`/api/meetings/${live.id}/segments`, { segments: Array.from({ length: 41 }, () => ({ text: "x" })) })).status).toBe(400);
    expect((await A.post(`/api/meetings/${live.id}/segments`, { segments: [{ text: "y".repeat(5000) }] })).status).toBe(400);
  });

  it("Widerruf: Zustimmung zurückziehen stoppt Beiträge und löscht auf Wunsch die eigenen", async () => {
    expect((await A.post(`/api/meetings/${live.id}/consent`, { granted: true })).status).toBe(200);
    expect((await C.post(`/api/meetings/${live.id}/segments`, { segments: [{ text: "Noch ein Satz von Carl" }] })).json.saved).toBe(1);
    const w = await C.post(`/api/meetings/${live.id}/consent`, { granted: false, delete_mine: true });
    expect(w.json.consent).toBe("withdrawn"); expect(w.json.removed).toBeGreaterThanOrEqual(2);
    expect((await C.post(`/api/meetings/${live.id}/segments`, { segments: [{ text: "danach" }] })).status).toBe(403);
    const d = (await A.get(`/api/meetings/${live.id}`)).json;
    expect(d.segments.some((s: any) => s.speaker === "Carl")).toBe(false);
    // Carl stimmt später erneut zu und spricht wieder
    expect((await C.post(`/api/meetings/${live.id}/consent`, { granted: true })).json.consent).toBe("granted");
    expect((await C.post(`/api/meetings/${live.id}/segments`, { segments: [{ text: "Carl übernimmt die Mail an die Kunden bis 2026-12-24." }] })).json.saved).toBe(1);
  });

  it("Beenden: nur Ersteller/Admin; danach nimmt der Server keine Sprache mehr an", async () => {
    expect((await C.post(`/api/meetings/${live.id}/end`)).status).toBe(403);
    expect((await A.post(`/api/meetings/${live.id}/end`)).status).toBe(200);
    expect((await A.post(`/api/meetings/${live.id}/segments`, { segments: [{ text: "zu spät" }] })).status).toBe(400);
    expect((await B.post(`/api/meetings/${live.id}/consent`, { granted: true })).status).toBe(400);
    expect((await A.get(`/api/channels/${voice}/meetings/live`)).json.meeting).toBeNull();
  });

  it("Nach dem Call: Transkript einfügen (mit Sprechererkennung), Fremde sehen nichts", async () => {
    const r = await A.post(`/api/meetings/${live.id}/transcript`, { text: "[00:10:00] Anna: Nachtrag aus der Mitschrift.\nBen: Ich war nicht einverstanden." });
    expect(r.json.added).toBe(2); expect(r.json.speakers).toEqual(["Anna", "Ben"]);
    expect((await A.post(`/api/meetings/${live.id}/transcript`, { text: "   " })).status).toBe(400);
    const d = (await A.get(`/api/meetings/${live.id}`)).json;
    const ben = d.segments.find((s: any) => s.speaker === "Ben" && s.source === "upload");
    expect(ben.user_id).toBe(B.id);                                      // eindeutig einem Mitglied zugeordnet
    expect((await D.get(`/api/meetings/${live.id}`)).status).toBe(404);  // kein Mitglied: nicht einmal Existenz
    expect((await D.get(`/api/guilds/${gid}/meetings`)).status).toBe(403);
  });

  it("Zusammenfassung über das Abo (simuliertes Claude): Ergebnis, Aufgabenvorschläge mit Verantwortlichen", { timeout: 30_000 }, async () => {
    // Carl ohne Abo: klare Meldung, nichts läuft
    const noAbo = await C.post(`/api/meetings/${live.id}/summarize`, {});
    expect(noAbo.status).toBe(400); expect(noAbo.json.error).toMatch(/Abo/);
    const r = await A.post(`/api/meetings/${live.id}/summarize`, {});
    expect(r.status, r.text).toBe(200);
    const d = await until(async () => { const x = (await A.get(`/api/meetings/${live.id}`)).json; return x.summary_status === "done" ? x : x.summary_status === "error" ? (() => { throw new Error(x.summary_error); })() : null; });
    expect(d.summary.decisions.join(" ")).toMatch(/beschlossen/);
    expect(d.summary.open_questions).toEqual(["Wer informiert die Kunden?"]);
    const task = d.summary.tasks.find((t: any) => /Mail an die Kunden/.test(t.title));
    expect(task).toMatchObject({ assignee_id: C.id, assignee_name: "Carl", due_date: "2026-12-24", task_id: null });
  });

  it("Aufgaben nur auf Bestätigung: erst jetzt entstehen sie, nie doppelt, mit Rechte-Prüfung", async () => {
    const before = (await A.get(`/api/guilds/${gid}/tasks`)).json.length;
    expect(before).toBe(0);                                              // der Lauf selbst hat nichts angelegt
    const d = (await A.get(`/api/meetings/${live.id}`)).json;
    const t = d.summary.tasks[0];
    expect((await D.post(`/api/meetings/${live.id}/tasks`, { tasks: [{ title: "x" }] })).status).toBe(404);
    expect((await B.post(`/api/meetings/${live.id}/tasks`, { tasks: [{ title: "x" }] })).status).toBe(403);   // Ben hat nicht zugestimmt
    const r = await A.post(`/api/meetings/${live.id}/tasks`, { tasks: [{ index: 0, title: t.title, assignee_id: t.assignee_id, due_date: t.due_date, priority: 2 }] });
    expect(r.status, r.text).toBe(200); expect(r.json.created).toHaveLength(1);
    const again = await A.post(`/api/meetings/${live.id}/tasks`, { tasks: [{ index: 0, title: t.title }] });
    expect(again.json.created).toHaveLength(0);                          // nicht doppelt
    const tasks = (await A.get(`/api/guilds/${gid}/tasks`)).json;
    expect(tasks).toHaveLength(1); expect(tasks[0]).toMatchObject({ assignee_id: C.id, due_date: "2026-12-24", link_type: "meeting", link_id: live.id });
    expect((await A.get(`/api/meetings/${live.id}`)).json.summary.tasks[0].task_id).toBe(tasks[0].id);
  });

  it("Protokoll ablegen: Wiki-Seite und Chat-Nachricht nur auf Wunsch; Löschen entfernt beides", async () => {
    expect((await B.post(`/api/meetings/${live.id}/publish`, { wiki_channel_id: docs })).status).toBe(403);
    expect((await A.post(`/api/meetings/${live.id}/publish`, {})).status).toBe(400);
    expect((await A.post(`/api/meetings/${live.id}/publish`, { wiki_channel_id: general })).status).toBe(400);   // kein Wiki-Kanal
    const r = await A.post(`/api/meetings/${live.id}/publish`, { wiki_channel_id: docs, chat_channel_id: voice });
    expect(r.status, r.text).toBe(200);
    const doc = (await A.get(`/api/docs/${r.json.wiki_doc_id}`)).json;
    expect(doc.title).toBe("Preisrunde"); expect(doc.content).toContain("## Beschlüsse"); expect(doc.content).not.toContain("## Transkript");
    expect(doc.content).toMatch(/\[x\] Carl übernimmt/);
    const msgs = (await A.get(`/api/channels/${voice}/messages?limit=50`)).json;
    expect((Array.isArray(msgs) ? msgs : msgs.messages).some((m: any) => m.id === r.json.message_id && /Besprechungsprotokoll/.test(m.content))).toBe(true);
  });

  it("Suche: Titel, Zusammenfassung und Transkript – nur für Teilnehmer; globale Suche und Claude-Werkzeug", async () => {
    const q = (c: Client, s: string) => c.get(`/api/guilds/${gid}/meetings?q=${encodeURIComponent(s)}`);
    expect((await q(A, "Preisrunde")).json).toHaveLength(1);
    expect((await q(A, "Mitschrift")).json).toHaveLength(1);                   // nur im Transkript
    expect((await q(A, "gibtesnicht")).json).toHaveLength(0);
    expect((await q(C, "Mitschrift")).json).toHaveLength(1);
    expect((await q(B, "Mitschrift")).json).toHaveLength(0);                   // Ben hat abgelehnt: keine Treffer aus dem Inhalt
    const s = (await A.get(`/api/guilds/${gid}/search?q=Preisrunde&types=besprechungen`)).json;
    expect(s.results.some((x: any) => x.type === "meeting" && x.nav.module === "meetings" && x.nav.entityId === live.id)).toBe(true);
    const sB = (await B.get(`/api/guilds/${gid}/search?q=Mitschrift&types=meeting`)).json;
    expect(sB.results).toHaveLength(0);
  });

  it("Löschen: nur Ersteller/Admin; Teilnehmer sehen die Liste; Admin sieht Fremdes nur eingeschränkt", async () => {
    // Ben (kein Admin) legt eine eigene manuelle Besprechung an – Anna ist Server-Besitzerin und damit Admin
    const mb = (await B.post(`/api/guilds/${gid}/meetings`, { title: "Bens Vieraugengespräch" })).json;
    expect(mb.status).toBe("ended"); expect(mb.my_consent).toBe("granted");
    expect((await B.post(`/api/meetings/${mb.id}/notes`, { text: "Gehaltsgespräch: vertraulich" })).status).toBe(200);
    const asAdmin = (await A.get(`/api/meetings/${mb.id}`)).json;
    expect(asAdmin.restricted).toBe(true); expect(asAdmin.segments).toEqual([]); expect(asAdmin.can_delete).toBe(true);   // Admin: nur Metadaten + Löschrecht
    expect((await A.get(`/api/meetings/${mb.id}/transcript.txt`)).status).toBe(403);
    expect((await A.get(`/api/guilds/${gid}/meetings?q=Gehaltsgespräch`)).json).toHaveLength(0);                          // keine Suche im fremden Inhalt
    expect((await C.get(`/api/meetings/${mb.id}`)).json.can_delete).toBe(false);
    expect((await C.del(`/api/meetings/${mb.id}`)).status).toBe(403);
    expect((await A.del(`/api/meetings/${mb.id}`)).status).toBe(200);
    expect((await B.get(`/api/meetings/${mb.id}`)).status).toBe(404);
    // Hauptbesprechung mit abgelegten Inhalten
    expect((await B.del(`/api/meetings/${live.id}`)).status).toBe(403);
    expect((await A.del(`/api/meetings/${live.id}?remove_published=1`)).status).toBe(200);
    expect((await A.get(`/api/meetings/${live.id}`)).status).toBe(404);
  });

  it("Eigene Beiträge löschen und einzelne Segmente (Datenschutz)", async () => {
    const m = (await A.post(`/api/guilds/${gid}/meetings`, { title: "Datenschutz" })).json;
    await A.post(`/api/meetings/${m.id}/notes`, { text: "Meine Notiz" });
    await A.post(`/api/meetings/${m.id}/transcript`, { text: "Fremder: Hallo\nFremder: Noch ein Satz" });
    const d = (await A.get(`/api/meetings/${m.id}`)).json;
    const own = d.segments.find((s: any) => s.source === "note");
    expect((await A.del(`/api/meetings/${m.id}/segments/${own.id}`)).status).toBe(200);
    expect((await A.del(`/api/meetings/${m.id}/segments/${own.id}`)).status).toBe(404);
    expect((await A.del(`/api/meetings/${m.id}/segments/mine`)).json.removed).toBe(0);   // Uploads zählen nicht als „meine“ Sprache
    expect((await A.get(`/api/meetings/${m.id}`)).json.segments).toHaveLength(2);
  });

  it("Fehlerfälle der Zusammenfassung: Claude-Fehler und fehlendes Ergebnis werden sichtbar", async () => {
    const mk = async (text: string) => { const m = (await A.post(`/api/guilds/${gid}/meetings`, { title: "Fehler " + text })).json; await A.post(`/api/meetings/${m.id}/transcript`, { text: `Anna: ${text}` }); return m.id as string; };
    const fail = await mk("FAKE_FAIL");
    expect((await A.post(`/api/meetings/${fail}/summarize`, { channel_id: general })).status).toBe(200);
    const e1 = await until(async () => { const x = (await A.get(`/api/meetings/${fail}`)).json; return x.summary_status === "error" ? x : null; });
    expect(e1.summary_error).toMatch(/Abo-Token|abgelehnt|ungültig/i);
    const nosave = await mk("FAKE_NOSAVE");
    expect((await A.post(`/api/meetings/${nosave}/summarize`, { channel_id: general })).status).toBe(200);
    const e2 = await until(async () => { const x = (await A.get(`/api/meetings/${nosave}`)).json; return x.summary_status === "error" ? x : null; });
    expect(e2.summary_error).toMatch(/kein Ergebnis/);
    // leere Besprechung / Live-Besprechung werden gar nicht erst gestartet
    const empty = (await A.post(`/api/guilds/${gid}/meetings`, { title: "Leer" })).json;
    expect((await A.post(`/api/meetings/${empty.id}/summarize`, { channel_id: general })).status).toBe(400);
    expect((await A.post(`/api/meetings/${empty.id}/summarize`, {})).status).toBe(400);   // manuelle Besprechung ohne Kanal
  }, 40_000);

  it("Termin-Verknüpfung: Besprechung zu Kalendertermin", async () => {
    const ev = await A.post(`/api/guilds/${gid}/events`, { title: "Kundentermin", start: new Date().toISOString(), end: new Date(Date.now() + 3600e3).toISOString() });
    expect(ev.status, ev.text).toBe(200);
    const m = (await A.post(`/api/guilds/${gid}/meetings`, { title: "Zum Termin", event_id: ev.json.id })).json;
    expect(m.event).toMatchObject({ id: ev.json.id, title: "Kundentermin" });
    expect((await A.post(`/api/guilds/${gid}/meetings`, { title: "x", event_id: "nope" })).status).toBe(400);
    const u = await A.patch(`/api/meetings/${m.id}`, { event_id: null, title: "Ohne Termin" });
    expect(u.json.event).toBeNull(); expect(u.json.title).toBe("Ohne Termin");
    expect((await C.patch(`/api/meetings/${m.id}`, { title: "Hijack" })).status).toBe(403);
  });
});
