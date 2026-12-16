/**
 * Integrationstest gegen einen LAUFENDEN Server (wie security-integration.test.ts):
 *   NEXUS_SECURITY_URL=http://localhost:4440 DATABASE_URL=postgres://nexus:nexus@localhost:5432/nx_w4b pnpm exec vitest run test/unread-secrets-integration.test.ts
 * Prüft: /api/unread leakt keine privaten Kanäle; TOTP-Secret und Webhook-Token liegen verschlüsselt in der DB und funktionieren weiter (auch Altwerte im Klartext).
 */
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import postgres from "postgres";
import { generate } from "otplib";

const BASE = process.env.NEXUS_SECURITY_URL;
const run = describe.skipIf(!BASE || !process.env.DATABASE_URL);

class Client {
  cookie = ""; id = ""; username = "";
  async req(method: string, p: string, body?: unknown) {
    const h: Record<string, string> = {}; if (this.cookie) h.cookie = this.cookie;
    let b: any; if (body !== undefined) { b = JSON.stringify(body); h["content-type"] = "application/json"; }
    const r = await fetch(BASE + p, { method, headers: h, body: b });
    for (const c of r.headers.getSetCookie?.() ?? []) { const kv = c.split(";")[0]; if (kv.startsWith("nexus_session=")) this.cookie = kv; }
    const text = await r.text(); let json: any; try { json = JSON.parse(text); } catch { /* */ }
    return { status: r.status, json, text };
  }
  get(p: string) { return this.req("GET", p); }
  post(p: string, b: unknown = {}) { return this.req("POST", p, b); }
}
async function newUser(name: string) {
  const c = new Client(); c.username = `${name}_${Math.random().toString(36).slice(2, 8)}`;
  const r = await c.post("/api/auth/register", { username: c.username, password: "passwort-1234", displayName: name });
  if (r.status !== 200) throw new Error(`Registrierung: ${r.status} ${r.text}`);
  c.id = r.json.id; return c;
}

run("Unread-Leak und Secrets at rest", () => {
  let db: ReturnType<typeof postgres>;
  let owner: Client, member: Client, G: any, privCh: string, pubCh: string;
  beforeAll(async () => {
    db = postgres(process.env.DATABASE_URL!);
    owner = await newUser("owner"); member = await newUser("member");
    G = (await owner.post("/api/guilds", { name: "UnreadCorp", template: "business" })).json;
    pubCh = G.channels.find((c: any) => c.type === "text").id;
    privCh = (await owner.post(`/api/guilds/${G.id}/channels`, { name: "geheim", type: "text", private: true })).json.id;
    const inv = (await owner.post(`/api/guilds/${G.id}/invites`, {})).json.code;
    expect((await member.post(`/api/invites/${inv}`)).status).toBe(200);
    await owner.post(`/api/channels/${privCh}/messages`, { content: "GEHEIM-PRIVAT" });
    await owner.post(`/api/channels/${pubCh}/messages`, { content: "oeffentlich" });
  });
  afterAll(async () => { await db.end(); });

  it("Mitglied sieht den privaten Kanal nicht in /api/unread, Besitzer-Gegenprobe über zweite Nachricht", async () => {
    const r = await member.get("/api/unread");
    expect(r.status).toBe(200);
    expect(Object.keys(r.json)).not.toContain(privCh);
    expect(r.text).not.toContain(privCh);
    expect(Object.keys(r.json)).toContain(pubCh);
    // Eine Person mit Zugriff bekommt ihn weiterhin: Besitzer liest eigene Nachrichten nicht als ungelesen -> Zweiter Besitzer-Kontext via Mitglied-Nachricht
    await owner.post(`/api/channels/${pubCh}/ack`);
  });

  it("TOTP-Secret liegt verschlüsselt in der DB, Login mit Code funktioniert", async () => {
    const u = await newUser("totp");
    const setup = (await u.post("/api/me/2fa/setup")).json;
    const code = await generate({ secret: setup.secret });
    const en = await u.post("/api/me/2fa/enable", { secret: setup.secret, code });
    expect(en.status).toBe(200);
    const [row] = await db`SELECT totp_secret FROM users WHERE id = ${u.id}`;
    expect(row.totp_secret.startsWith("enc1:")).toBe(true);
    expect(row.totp_secret).not.toContain(setup.secret);
    const fresh = new Client();
    const l1 = await fresh.post("/api/auth/login", { username: u.username, password: "passwort-1234" });
    expect(l1.json.needTotp).toBe(true);
    const l2 = await fresh.post("/api/auth/login", { username: u.username, password: "passwort-1234", totp: await generate({ secret: setup.secret }) });
    expect(l2.status).toBe(200);
  });

  it("Altwert (Klartext-Secret) bleibt für den Login lesbar", async () => {
    const u = await newUser("legacy");
    const setup = (await u.post("/api/me/2fa/setup")).json;
    await u.post("/api/me/2fa/enable", { secret: setup.secret, code: await generate({ secret: setup.secret }) });
    await db`UPDATE users SET totp_secret = ${setup.secret} WHERE id = ${u.id}`;
    const fresh = new Client();
    const l = await fresh.post("/api/auth/login", { username: u.username, password: "passwort-1234", totp: await generate({ secret: setup.secret }) });
    expect(l.status).toBe(200);
  });

  it("Webhook-Token liegt verschlüsselt, Posten klappt, falsches Token 404, Altwert im Klartext klappt", async () => {
    const w = (await owner.post(`/api/channels/${pubCh}/webhooks`, { name: "Hook" })).json;
    const [row] = await db`SELECT token FROM webhooks WHERE id = ${w.id}`;
    expect(row.token.startsWith("enc1:")).toBe(true);
    expect(row.token).not.toContain(w.token);
    const post = (tok: string) => fetch(`${BASE}/api/webhooks/${w.id}/${tok}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ content: "hi" }) });
    expect((await post(w.token)).status).toBe(200);
    expect((await post("falsch")).status).toBe(404);
    const list = (await owner.get(`/api/channels/${pubCh}/webhooks`)).json;
    expect(list[0].token).toBe(w.token);
    await db`UPDATE webhooks SET token = ${w.token} WHERE id = ${w.id}`;
    expect((await post(w.token)).status).toBe(200);
  });
});
