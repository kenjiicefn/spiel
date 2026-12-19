// E2E Social-Planer plus & Konnektor-Gesundheit: node e2e/social-plus.mjs [baseUrl] [screenshotDir]
// Der Server muss mit NEXUS_ALLOW_PRIVATE_HOSTS=127.0.0.1:4499 und NEXUS_ENDPOINT_OVERRIDES (alle Plattformen → http://127.0.0.1:4499) laufen.
// Es werden NIE echte Plattformen angesprochen: eine lokale Mock-Gegenstelle (Port 4499) simuliert Bluesky, Telegram, Discord, WordPress.
import { createRequire } from "node:module";
import http from "node:http";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const fs = await import("node:fs");

const BASE = process.argv[2] ?? "http://localhost:5522";
const SHOTS = process.argv[3] ?? "./e2e-shots-social-plus";
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0;
const check = (cond, m) => { console.log(cond ? "✓" : "✗", m); if (!cond) failed++; };

// ---------------------------------------------------------------- Mock-Gegenstelle
const seen = [];
const mode = { telegram: null, discord: null };
const mock = http.createServer((req, res) => {
  const chunks = []; req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    const body = Buffer.concat(chunks).toString();
    const u = req.url; seen.push({ method: req.method, url: u, auth: req.headers.authorization, body });
    const json = (o, c = 200, h = {}) => { res.writeHead(c, { "content-type": "application/json", ...h }); res.end(JSON.stringify(o)); };
    if (u.endsWith(".createSession")) return json({ accessJwt: "jwt", did: "did:plc:e2e", handle: "e2e.bsky.social" });
    if (u.endsWith(".uploadBlob")) return json({ blob: { $type: "blob", ref: { $link: "bafy" }, mimeType: "image/png", size: 10 } });
    if (u.endsWith(".createRecord")) return json({ uri: "at://did:plc:e2e/app.bsky.feed.post/e2epost" });
    if (/\/bot[^/]+\/getMe/.test(u)) return json({ ok: true, result: { username: "nexus_e2e_bot" } });
    if (u.includes("/sendMessage") || u.includes("/sendPhoto")) { if (mode.telegram) return json({ ok: false, description: "Bad Gateway" }, mode.telegram); return json({ ok: true, result: { message_id: 7, chat: { username: "e2ekanal" } } }); }
    if (u.endsWith("/users/@me")) return json({ username: "nexus-e2e" });
    if (u.includes("/channels/") && u.endsWith("/messages")) { if (mode.discord) return json({ message: "Missing Permissions" }, mode.discord); return json({ id: "d1" }); }
    if (u.endsWith("/users/me")) return json({ name: "E2E-Blog" });
    if (u.endsWith("/wp/v2/posts")) return json({ id: 3, link: "https://blog.example/e2e" }, 201);
    json({ error: "unbekannt" }, 404);
  });
});
await new Promise((r) => mock.listen(4499, "127.0.0.1", r));
const hits = (re) => seen.filter((s) => re.test(s.url)).length;

const browser = await chromium.launch();
const mk = async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { console.log("PAGEERROR", e.message); failed++; });
  return page;
};
async function register(page, name, url = BASE) {
  await page.goto(url);
  await page.getByText("Registrieren").click();
  const inputs = page.locator("form input");
  await inputs.nth(0).fill(name); await inputs.nth(1).fill(name.toUpperCase()); await inputs.nth(2).fill("passwort123");
  await page.getByRole("button", { name: "Weiter" }).click();
}
const hub = (page, label) => page.getByTestId("hub-nav").getByText(label, { exact: true }).click();
const api = (page, method, path, body) => page.evaluate(async ([m, p, b]) => {
  const r = await fetch("/api" + p, { method: m, headers: { "content-type": "application/json" }, body: b ? JSON.stringify(b) : undefined });
  let j = null; try { j = await r.json(); } catch { /* leer */ }
  return { status: r.status, body: j };
}, [method, path, body]);

let a, b;
try {
  a = await mk(); b = await mk();
  await register(a, "mara" + rnd);
  await a.getByTitle("Server hinzufügen").click();
  await a.locator("input").last().fill("Studio " + rnd);
  await a.getByRole("button", { name: "Erstellen" }).click();
  await a.getByText("Willkommen in #allgemein!").waitFor();
  const gid = (await api(a, "GET", "/guilds")).body[0].id;
  const invite = (await api(a, "POST", `/guilds/${gid}/invites`, {})).body.code;
  await register(b, "nils" + rnd, `${BASE}/invite/${invite}`);
  await b.getByRole("button", { name: "Beitreten", exact: true }).click();
  await b.getByText("Willkommen in #allgemein!").waitFor();
  check(true, "Zwei Personen im Server");

  // ---------------------------------------------------------------- Verbindungen (API-Schlüssel → Mock)
  const bs = await api(a, "POST", `/guilds/${gid}/integrations/bluesky/apikey`, { fields: { handle: "e2e.bsky.social", appPassword: "abcd-efgh-ijkl-mnop", service: "http://127.0.0.1:4499" } });
  const tg = await api(a, "POST", `/guilds/${gid}/integrations/telegram/apikey`, { fields: { apiKey: "111:E2E", chatId: "@e2ekanal" } });
  const dc = await api(a, "POST", `/guilds/${gid}/integrations/discord/apikey`, { fields: { apiKey: "BOTTOKEN", channelId: "123456789" } });
  check(bs.status === 200 && tg.body?.test?.ok === true && dc.body?.test?.ok === true, "Bluesky, Telegram (geprüft), Discord (geprüft) verbunden");

  // ---------------------------------------------------------------- Konnektor-Gesundheit (UI)
  await hub(a, "Konnektoren");
  await a.getByPlaceholder("Dienst suchen …").fill("telegram");
  await a.getByTestId("provider-telegram").click();
  await a.getByTestId("health-panel").waitFor();
  await a.getByTestId("health-check").click();
  await a.getByTestId("health-result").getByText(/Erreichbar/).waitFor({ timeout: 8000 });
  check(true, "Telegram: „Jetzt prüfen“ meldet Erreichbarkeit");
  check(await a.getByTestId("social-info").isVisible(), "Telegram-Detail zeigt Social-Planer-Hinweis");
  await a.screenshot({ path: `${SHOTS}/s1-health.png` });
  await a.keyboard.press("Escape");

  // ---------------------------------------------------------------- Beiträge per API anlegen
  const mkPost = async (o) => (await api(a, "POST", `/guilds/${gid}/social/posts`, { status: "entwurf", ...o })).body;
  const p1 = await mkPost({ title: "Launch", body: "Der Sommer-Drop ist da! #sommer #launch https://example.com/drop", platforms: ["bluesky", "telegram", "discord", "instagram"], campaign: "Sommer" });
  const p2 = await mkPost({ title: "Zu lang", body: "x".repeat(320), platforms: ["bluesky"] });
  check(!!p1?.id && !!p2?.id, "Beiträge angelegt");

  // Prüfung: Zeichenlimit blockiert
  const pub2 = await api(a, "POST", `/social/posts/${p2.id}/publish`, {});
  check(pub2.status === 400 && /320\/300/.test(JSON.stringify(pub2.body)), "Zu langer Bluesky-Beitrag wird abgelehnt (320/300)");
  // Berechtigung: nicht eingeloggte Anfrage
  const anon = await (await fetch(`${BASE}/api/social/posts/${p1.id}/publish`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status;
  check(anon === 401, "Veröffentlichen ohne Anmeldung → 401");

  // ---------------------------------------------------------------- UI: Veröffentlichen
  mode.telegram = 503; mode.discord = 403;
  await hub(a, "Social-Planer");
  await a.getByRole("tab", { name: "Liste" }).or(a.getByRole("button", { name: "Liste" })).first().click().catch(() => {});
  await a.getByText("Liste", { exact: true }).first().click();
  await a.getByTestId("list-row").filter({ hasText: "Launch" }).click();
  await a.getByTestId("publish-box").waitFor();
  await a.getByTestId("publish-bluesky").click();
  await a.getByRole("button", { name: "Jetzt veröffentlichen" }).click();
  await a.getByTestId("pub-bluesky").getByText("Veröffentlicht", { exact: true }).waitFor({ timeout: 15000 });
  const rec = seen.find((s) => s.url.endsWith(".createRecord"));
  check(!!rec && /Sommer-Drop/.test(rec.body) && /facets/.test(rec.body), "Bluesky: Beitrag mit Hashtag-/Link-Facetten bei der Gegenstelle angekommen");
  check(hits(/createRecord/) === 1, "Genau ein Versand (keine Dopplung)");
  await a.getByTestId("pub-bluesky").getByRole("link").first().waitFor();

  // Telegram 503 → wartet mit Wiederholung; Discord 403 → endgültig fehlgeschlagen
  await a.getByTestId("publish-telegram").click();
  await a.getByRole("button", { name: "Jetzt veröffentlichen" }).click();
  await a.getByTestId("publish-discord").click();
  await a.getByRole("button", { name: "Jetzt veröffentlichen" }).click();
  await a.getByTestId("pub-telegram").locator('[data-status="queued"]').waitFor({ timeout: 15000 });
  await a.getByTestId("pub-telegram").getByTestId("delivery-error").waitFor({ timeout: 8000 });
  check(true, "Telegram 503 → „Wartet“ mit Fehlertext und nächstem Versuch");
  await a.getByTestId("pub-discord").locator('[data-status="failed"]').waitFor({ timeout: 15000 });
  check(/Missing Permissions|403/.test(await a.getByTestId("pub-discord").getByTestId("delivery-error").innerText()), "Discord 403 → endgültig fehlgeschlagen, Fehlertext sichtbar");
  await a.screenshot({ path: `${SHOTS}/s2-publish-status.png` });
  // Gegenstelle wieder gesund → Erneut
  mode.discord = null;
  await a.getByTestId("pub-discord").getByTestId("delivery-retry").click();
  await a.getByTestId("pub-discord").getByText("Veröffentlicht", { exact: true }).waitFor({ timeout: 20000 });
  check(true, "Discord: „Erneut“ nach Behebung → veröffentlicht");
  check(seen.find((s) => s.url.includes("/channels/123456789/messages"))?.auth === "Bot BOTTOKEN", "Discord-Bot-Token korrekt gesendet");
  // Protokoll
  await a.getByText(/Protokoll \(/).click();
  await a.getByTestId("publish-log").getByText(/Versuch 1\/5 fehlgeschlagen/).first().waitFor({ timeout: 8000 });
  check(true, "Protokoll zeigt Fehlversuch mit Backoff");
  await a.screenshot({ path: `${SHOTS}/s3-publish-log.png` });
  await a.keyboard.press("Escape");

  // ---------------------------------------------------------------- Auto-Veröffentlichen zum Planzeitpunkt
  const when = new Date(Date.now() + 50_000).toISOString();
  const p3 = await mkPost({ title: "Geplant", body: "Automatischer Beitrag #auto", platforms: ["bluesky"], scheduled_at: when });
  const early = await api(a, "PUT", `/social/posts/${p3.id}/auto-publish`, { enabled: true });
  check(early.status === 400 && /Freigabe/.test(JSON.stringify(early.body)), "Auto-Veröffentlichen ohne Freigabe wird abgelehnt");
  await api(a, "POST", `/social/posts/${p3.id}/approval`, { action: "request" });
  const selfApprove = await api(a, "POST", `/social/posts/${p3.id}/approval`, { action: "approve" });
  check(selfApprove.status === 200 || selfApprove.status === 403, "Eigene Freigabe: Inhaber darf, sonst 403");
  if (selfApprove.status !== 200) await api(b, "POST", `/social/posts/${p3.id}/approval`, { action: "approve" });
  const before = hits(/createRecord/);
  const on = await api(a, "PUT", `/social/posts/${p3.id}/auto-publish`, { enabled: true });
  check(on.status === 200 && on.body.auto_publish === true, "Auto-Veröffentlichen eingeschaltet (nach Freigabe, mit Termin)");
  // Änderung des Textes hebt Freigabe + Auto auf
  const p4 = await mkPost({ title: "Geplant 2", body: "Wird geändert", platforms: ["bluesky"], scheduled_at: new Date(Date.now() + 3_600_000).toISOString() });
  await api(a, "POST", `/social/posts/${p4.id}/approval`, { action: "request" });
  await api(b, "POST", `/social/posts/${p4.id}/approval`, { action: "approve" });
  await api(a, "PUT", `/social/posts/${p4.id}/auto-publish`, { enabled: true });
  const edited = await api(a, "PATCH", `/social/posts/${p4.id}`, { body: "Neuer Text nach Freigabe" });
  check(edited.body?.auto_publish === false && edited.body?.status === "entwurf", "Textänderung nach Freigabe schaltet Auto-Veröffentlichen aus");
  // warten auf den Worker
  let ok = false;
  for (let i = 0; i < 40 && !ok; i++) { await new Promise((r) => setTimeout(r, 3000)); ok = hits(/createRecord/) > before; }
  check(ok, "Worker veröffentlicht den freigegebenen Beitrag zum Planzeitpunkt");
  const after = (await api(a, "GET", `/social/posts/${p3.id}`)).body;
  check(after.status === "veroeffentlicht" && /e2epost/.test(after.published_urls?.bluesky ?? ""), "Beitrag steht auf „Veröffentlicht“ mit Link");
  const noFuture = hits(/createRecord/);
  await new Promise((r) => setTimeout(r, 17000));
  check(hits(/createRecord/) === noFuture, "Kein erneuter Versand beim nächsten Worker-Lauf");
  const notPublished = (await api(a, "GET", `/social/posts/${p4.id}`)).body;
  check(notPublished.status === "entwurf", "Nicht freigegebener Beitrag wurde nicht veröffentlicht");

  // ---------------------------------------------------------------- Hashtag-Sets, Kampagne, Medien, Auswertung (UI)
  await hub(a, "Social-Planer");
  await a.getByText("Beitrag erstellen").first().click();
  await a.getByLabel("Beitragstext").fill("Neuer Text");
  await a.getByTestId("tagset-new").click();
  await a.getByTestId("tagset-name").fill("Launch-Set");
  await a.getByTestId("tagset-tags").fill("#launch #neu #sommer");
  await a.getByTestId("tagset-save").click();
  await a.getByText("Set angelegt").waitFor({ timeout: 8000 });
  await a.getByTestId("tagset-chip").filter({ hasText: "Launch-Set" }).click();
  check(/#launch #neu #sommer/.test(await a.getByLabel("Beitragstext").inputValue()), "Hashtag-Set fügt Hashtags in den Text ein");
  await a.screenshot({ path: `${SHOTS}/s4-hashtag-set.png` });
  await a.getByRole("button", { name: "Schließen", exact: true }).last().click();
  await a.getByRole("button", { name: "Verwerfen" }).click().catch(() => {});

  await a.getByText("Kampagnen", { exact: true }).first().click();
  await a.getByTestId("campaign-new").click();
  await a.getByTestId("campaign-name").fill("Herbst " + rnd);
  await a.getByTestId("campaign-save").click();
  await a.getByTestId("campaign-card").filter({ hasText: "Herbst " + rnd }).waitFor({ timeout: 8000 });
  await a.getByTestId("campaign-card").filter({ hasText: "Sommer" }).waitFor({ timeout: 8000 });
  check(true, "Kampagnen: neue Kampagne angelegt, „Sommer“ aus Beiträgen erscheint mit Fortschritt");
  await a.screenshot({ path: `${SHOTS}/s5-kampagnen.png` });

  fs.writeFileSync("/tmp/e2e-social.png", Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
  await a.getByText("Medien", { exact: true }).first().click();
  await a.getByTestId("media-input").setInputFiles("/tmp/e2e-social.png");
  await a.getByTestId("media-item").first().waitFor({ timeout: 15000 });
  await a.getByTestId("media-item").first().click();
  await a.getByText("Eignung für direktes Veröffentlichen").waitFor();
  check(true, "Medienbibliothek: Upload sichtbar, Eignung je Plattform angezeigt");
  await a.screenshot({ path: `${SHOTS}/s6-medien.png` });
  await a.keyboard.press("Escape");

  await a.getByText("Auswertung", { exact: true }).first().click();
  await a.getByTestId("insights-view").getByText("Zustellquote").waitFor({ timeout: 8000 });
  await a.getByTestId("social-log").getByText(/Veröffentlicht/).first().waitFor({ timeout: 8000 });
  check(true, "Auswertung und Veröffentlichungsprotokoll sichtbar");
  await a.screenshot({ path: `${SHOTS}/s7-auswertung.png` });
  await a.evaluate(() => { document.documentElement.dataset.theme = "light"; });
  await a.screenshot({ path: `${SHOTS}/s8-auswertung-hell.png` });
  await a.evaluate(() => { document.documentElement.dataset.theme = "dark"; });

  // Handy
  await a.setViewportSize({ width: 390, height: 844 });
  await a.screenshot({ path: `${SHOTS}/s9-handy.png` });
} catch (e) {
  console.log("FEHLER", e.message); failed++;
  try { await a.screenshot({ path: `${SHOTS}/fehler.png` }); } catch { /* */ }
} finally {
  await browser.close(); mock.close();
}
console.log(failed ? `\n${failed} Prüfung(en) fehlgeschlagen` : "\nAlles grün");
process.exit(failed ? 1 : 0);
