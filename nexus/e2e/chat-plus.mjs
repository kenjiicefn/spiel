// Chat-Plus-E2E: node e2e/chat-plus.mjs [baseUrl] [screenshotDir]
// Suche mit Filtern, Pins, Lesezeichen, Umfrage mit Ablauf, geplantes Senden, Erinnerung, Bearbeitungsverlauf, Weiterleiten,
// @Rolle, Benachrichtigungs-Stufen, Slash-Befehle, Sprachnachricht, Ungelesen-Linie, SSRF-Schutz der Link-Vorschau.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots/chat-plus";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
const ok = (m) => console.log("✓", m);
const fail = (m) => { console.error("✗", m); process.exitCode = 1; throw new Error(m); };

const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const mk = async (viewport = { width: 1440, height: 900 }) => {
  const ctx = await browser.newContext({ viewport, permissions: ["microphone", "clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
  return page;
};
async function register(page, name, url = BASE) {
  await page.goto(url);
  await page.getByText("Registrieren").click();
  const inputs = page.locator("form input");
  await inputs.nth(0).fill(name);
  await inputs.nth(1).fill(name[0].toUpperCase() + name.slice(1, 4));
  await inputs.nth(2).fill("passwort123");
  await page.getByRole("button", { name: "Weiter" }).click();
}
const composer = (p, ch = "allgemein") => p.getByRole("textbox", { name: `Nachricht an #${ch}` });
const msg = (p, text) => p.locator("[data-mid]", { hasText: text }).last();
const send = async (p, text) => { await composer(p).fill(text); await composer(p).press("Enter"); };
const apiCall = (p, path, opts = {}) => p.evaluate(async ([path, opts]) => {
  const r = await fetch("/api" + path, { method: opts.method ?? (opts.body ? "POST" : "GET"), headers: opts.body ? { "content-type": "application/json" } : {}, body: opts.body ? JSON.stringify(opts.body) : undefined });
  return { status: r.status, json: await r.json().catch(() => null) };
}, [path, opts]);
const hoverMore = async (p, text) => { const m = msg(p, text); await m.hover(); await m.getByRole("button", { name: "Mehr" }).click(); };

try {
  const a = await mk(), b = await mk();
  globalThis.__pages = [a, b];
  await register(a, "anna" + rnd);
  await a.getByTitle("Server hinzufügen").click();
  await a.locator("input").last().fill("Plus " + rnd);
  await a.getByRole("button", { name: "Erstellen" }).click();
  await a.getByText("Willkommen in #allgemein!").waitFor();
  const gs = (await apiCall(a, "/guilds")).json; const gid = gs[0].id;
  const chans = gs[0].channels; const general = chans.find((c) => c.name === "allgemein").id; const ankuend = chans.find((c) => c.name === "ankündigungen")?.id;
  const invite = (await apiCall(a, `/guilds/${gid}/invites`, { body: {} })).json.code;
  await register(b, "ben" + rnd, `${BASE}/invite/${invite}`);
  await b.getByRole("button", { name: "Beitreten", exact: true }).click();
  await b.getByText("Willkommen in #allgemein!").waitFor();
  ok("Zwei Nutzer im selben Server");

  // ---- Rolle „Team“ (erwähnbar) + „Chefs“ (nicht erwähnbar), ben bekommt Team
  const team = (await apiCall(a, `/guilds/${gid}/roles`, { body: { name: "Team", color: "#3ba55d", mentionable: true } })).json;
  const chefs = (await apiCall(a, `/guilds/${gid}/roles`, { body: { name: "Chefs", color: "#ff0000", mentionable: false } })).json;
  const members = (await apiCall(a, `/guilds/${gid}/members`)).json; const benId = members.find((m) => m.username?.startsWith("ben"))?.id ?? members.find((m) => m.display_name?.startsWith("Ben"))?.id;
  const rr = await apiCall(a, `/guilds/${gid}/members/${benId}`, { method: "PATCH", body: { roleIds: [team.id] } });
  if (rr.status >= 300) console.log("Rollenzuweisung:", rr.status, JSON.stringify(rr.json));
  await a.waitForTimeout(500);

  // ---- 1) Nachrichten für Suche/Pins
  await send(a, "Rechnung 2026 siehe https://example.org/rechnung");
  await send(b, "Hallo vom Ben, Rechnung ist raus");
  await send(a, "Zweite Nachricht von Anna");
  await b.getByText("Zweite Nachricht von Anna").waitFor();
  ok("Nachrichten gesendet");

  // ---- 2) Suche mit Filtern im Panel
  await a.locator("body").click({ position: { x: 700, y: 300 } });
  await a.keyboard.press("Control+f");
  await a.keyboard.type("Rechnung");
  await a.keyboard.press("Enter");
  await a.getByText(/2 Ergebnisse/).waitFor({ timeout: 5000 });
  await a.getByRole("button", { name: "Enthält" }).click();
  await a.getByRole("menuitem", { name: "Link" }).click();
  await a.getByText(/1 Ergebnis$/).waitFor({ timeout: 5000 });
  if (!(await a.getByLabel("Suchbegriff mit Filtern").inputValue()).includes("hat:link")) fail("Filter hat:link fehlt im Suchfeld");
  await a.screenshot({ path: `${SHOTS}/suche-filter.png` });
  await a.getByLabel("Suchbegriff mit Filtern").fill("von:ben");
  await a.getByLabel("Suchbegriff mit Filtern").press("Enter");
  await a.getByText(/1 Ergebnis$/).waitFor({ timeout: 5000 });
  const sres = (await apiCall(a, `/search?guildId=${gid}&q=${encodeURIComponent("in:allgemein hat:link nach:2020-01-01")}`)).json;
  if (sres.length !== 1) fail("API-Suche mit in:/hat:/nach: liefert nicht genau 1 Treffer, sondern " + sres.length);
  const sNone = (await apiCall(a, `/search?guildId=${gid}&q=${encodeURIComponent("Rechnung vor:2020-01-01")}`)).json;
  if (sNone.length !== 0) fail("vor:-Filter ignoriert");
  // Sprung zur Nachricht
  await a.getByLabel("Suchbegriff mit Filtern").fill("Zweite");
  await a.getByLabel("Suchbegriff mit Filtern").press("Enter");
  await a.locator("[data-panel-body] button", { hasText: "Zweite Nachricht von Anna" }).click();
  await a.locator('[data-mid][data-tone="hl"]').waitFor({ timeout: 4000 });
  ok("Suche mit Filtern (von, hat, in, vor/nach) und Sprung zur Nachricht");
  await a.getByRole("button", { name: "Ausblenden" }).click();

  // ---- 3) Pin + Pin-Liste
  await hoverMore(a, "Zweite Nachricht von Anna");
  await a.getByRole("menuitem", { name: "Anpinnen" }).click();
  await a.getByRole("button", { name: "Angepinnte Nachrichten" }).click();
  await a.locator("[data-panel-body] button", { hasText: "Zweite Nachricht von Anna" }).waitFor({ timeout: 4000 });
  ok("Pin-Liste");

  // ---- 4) Lesezeichen
  await hoverMore(b, "Hallo vom Ben");
  await b.getByRole("menuitem", { name: "Speichern" }).click();
  await b.getByRole("button", { name: "Gespeicherte Nachrichten" }).click();
  await b.locator("[data-panel-body] button", { hasText: "Hallo vom Ben" }).waitFor({ timeout: 4000 });
  await b.reload(); await composer(b).waitFor();
  await msg(b, "Hallo vom Ben").locator('[aria-label="Gespeichert"]').waitFor({ timeout: 5000 });
  ok("Lesezeichen bleiben erhalten");

  // ---- 5) Umfrage mit Ablauf
  await a.getByRole("button", { name: "Umfrage", exact: true }).click();
  await a.getByLabel("Ziele").count();
  await a.getByPlaceholder("Wann treffen wir uns?").fill("Pizza oder Pasta?");
  await a.getByLabel("Antwort 1").fill("Pizza");
  await a.getByLabel("Antwort 2").fill("Pasta");
  await a.getByRole("button", { name: "1 Stunde" }).click();
  await a.getByRole("button", { name: "Posten" }).click();
  await b.getByText("Pizza oder Pasta?").waitFor({ timeout: 5000 });
  await b.getByText(/noch \d+ (Min|Std)\./).first().waitFor({ timeout: 3000 });
  await b.locator("[data-poll] button", { hasText: "Pizza" }).click();
  await a.locator("[data-poll] button", { hasText: "Pizza" }).getByText("1 · 100 %").waitFor({ timeout: 5000 });
  ok("Umfrage: Abstimmen mit Live-Ergebnis und Ablaufanzeige");
  await a.getByRole("button", { name: "Umfrage beenden" }).click();
  await a.getByRole("button", { name: "Beenden", exact: true }).click();
  await b.locator('[data-poll][data-closed="1"]').waitFor({ timeout: 5000 });
  const vote = await apiCall(b, `/messages/${(await a.locator("[data-poll]").locator("xpath=ancestor::*[@data-mid]").first().getAttribute("data-mid"))}/vote`, { body: { option: 1 } });
  if (vote.status !== 400) fail("Abstimmen nach Ende war möglich");
  ok("Umfrage beenden sperrt Abstimmung");
  await a.screenshot({ path: `${SHOTS}/umfrage-pins.png` });
  await a.getByRole("button", { name: "Ausblenden" }).click();

  // ---- 6) Bearbeitungsverlauf
  await send(a, "Version eins");
  await a.locator("[data-mid]", { hasText: "Version eins" }).last().waitFor();
  await composer(a).press("ArrowUp");
  const edit = a.locator("[data-mid] textarea"); await edit.waitFor();
  await edit.fill("Version zwei"); await edit.press("Enter");
  await msg(a, "Version zwei").getByRole("button", { name: "(bearbeitet)" }).click();
  await a.getByRole("dialog").getByText("Version eins").waitFor({ timeout: 4000 });
  await a.keyboard.press("Escape");
  ok("Bearbeitungsverlauf");

  // ---- 7) Weiterleiten
  await b.getByRole("button", { name: "Ausblenden" }).click().catch(() => {});
  await hoverMore(b, "Version zwei");
  await b.getByRole("menuitem", { name: "Weiterleiten" }).click();
  await b.getByLabel("Ziele").getByRole("option", { name: /ankündigungen/ }).click();
  await b.getByLabel("Kommentar").fill("FYI");
  await b.getByRole("button", { name: "Weiterleiten", exact: true }).click();
  await b.getByText("Nachricht weitergeleitet").waitFor();
  const fwd = (await apiCall(a, `/channels/${ankuend}/messages`)).json;
  if (!fwd.some((m) => m.data?.forwarded && m.content === "Version zwei")) fail("Weitergeleitete Nachricht fehlt");
  ok("Weiterleiten mit Herkunft");

  // ---- 8) @Rolle
  await composer(a).fill("Hallo @Te"); await composer(a).press("End");
  await a.getByRole("option", { name: /Team/ }).waitFor({ timeout: 4000 });
  await a.screenshot({ path: `${SHOTS}/rollen-vorschlag.png` });
  await composer(a).press("Tab");
  await composer(a).pressSequentially("bitte kurz melden");
  await composer(a).press("Enter");
  await msg(b, "bitte kurz melden").locator(".role-mention", { hasText: "@Team" }).waitFor({ timeout: 5000 });
  if ((await msg(b, "bitte kurz melden").getAttribute("data-tone")) !== "mention") fail("Rollen-Erwähnung hebt die Nachricht für Ben nicht hervor");
  // nicht erwähnbare Rolle wird entschärft
  const bad = await apiCall(b, `/channels/${general}/messages`, { body: { content: `Test <@&${chefs.id}> hallo` } });
  if (!bad.json.content.includes("Chefs") || bad.json.content.includes(`<@&${chefs.id}>`)) fail("Nicht erwähnbare Rolle wurde nicht entschärft: " + bad.json.content);
  ok("@Rolle: Vorschlag, Darstellung, Hervorhebung, Schutz");

  // ---- 9) Benachrichtigungs-Stufen
  const bUnreadBefore = (await apiCall(b, "/unread")).json[general];
  await apiCall(b, `/notify-prefs/${general}`, { method: "PUT", body: { level: "none", until: new Date(Date.now() + 3600_000).toISOString() } });
  const lv = (await apiCall(b, "/notify-prefs")).json[general];
  if (lv?.level !== "none") fail("Stumm-Einstellung nicht gespeichert");
  await b.getByRole("button", { name: "Benachrichtigungen" }).last().click();
  await b.getByRole("menuitemradio", { name: /Nur Erwähnungen/ }).click();
  await b.getByRole("menuitem", { name: "1 Stunde" }).click();
  await b.waitForTimeout(400);
  if ((await apiCall(b, "/notify-prefs")).json[general]?.level !== "mentions") fail("Stufe über Menü nicht gesetzt");
  await b.screenshot({ path: `${SHOTS}/benachrichtigungen.png` });
  await b.keyboard.press("Escape");
  await apiCall(b, `/notify-prefs/${general}`, { method: "PUT", body: { level: "all" } });
  ok("Benachrichtigungs-Einstellungen pro Kanal (stumm / nur Erwähnungen / bis wann)");
  void bUnreadBefore;

  // ---- 10) Slash-Befehle
  await composer(a).fill("/");
  await a.getByRole("option", { name: /\/remind/ }).waitFor();
  await a.getByRole("option", { name: /\/poll/ }).waitFor();
  await a.screenshot({ path: `${SHOTS}/slash.png` });
  await composer(a).fill("/me tippt");
  await composer(a).press("Enter");
  await b.locator("[data-mid]", { hasText: "tippt" }).last().waitFor({ timeout: 5000 });
  await composer(a).fill("/poll Kaffee? | Ja | Nein | 2h");
  await composer(a).press("Enter");
  await b.getByText("Kaffee?").waitFor({ timeout: 5000 });
  await composer(a).fill("/remind 6s Kaffee holen");
  await composer(a).press("Enter");
  await a.getByText(/Ich erinnere dich am/).waitFor({ timeout: 4000 });
  await a.getByText("Erinnerung: Kaffee holen").waitFor({ timeout: 30000 });
  ok("Slash-Befehle /me /poll /remind (Erinnerung kommt an)");

  // ---- 11) Geplantes Senden
  await composer(a).fill("Geplante Grüße");
  await a.getByRole("button", { name: "Später senden" }).click();
  await a.getByRole("menuitem", { name: /In 1 Stunde/ }).click();
  await a.getByText(/Geplant für/).first().waitFor({ timeout: 4000 });
  await a.getByRole("button", { name: "Gespeicherte Nachrichten" }).click();
  await a.getByRole("tab", { name: "Geplant" }).click();
  await a.getByText("Geplante Grüße").waitFor({ timeout: 4000 });
  await a.screenshot({ path: `${SHOTS}/geplant.png` });
  const sched = (await apiCall(a, "/scheduled")).json;
  if (sched.length !== 1) fail("Geplante Nachricht fehlt in der Liste");
  await apiCall(a, `/scheduled/${sched[0].id}`, { method: "DELETE" });
  // Server-Ticker: Nachricht in ~25 s
  const at = new Date(Date.now() + 25_000).toISOString();
  const r = await apiCall(a, `/channels/${general}/scheduled`, { body: { content: "Pünktlich gesendet", sendAt: at } });
  if (r.status !== 200) fail("Planen per API fehlgeschlagen: " + JSON.stringify(r.json));
  await b.getByText("Pünktlich gesendet").waitFor({ timeout: 50_000 });
  ok("Geplantes Senden (Liste, Löschen, pünktliche Zustellung)");
  await a.getByRole("button", { name: "Ausblenden" }).click();

  // ---- 12) Link-Vorschau: SSRF-Schutz
  for (const u of ["http://127.0.0.1:4411/", "http://localhost/", "http://169.254.169.254/latest/meta-data", "file:///etc/passwd", "http://[::1]/"]) {
    const lp = await apiCall(a, `/link-preview?url=${encodeURIComponent(u)}`);
    if (lp.json?.preview) fail("Link-Vorschau lieferte Daten für " + u);
  }
  ok("Link-Vorschau: interne/ungültige Ziele werden abgelehnt");

  // ---- 13) Sprachnachricht
  await a.getByRole("button", { name: "Sprachnachricht", exact: true }).click();
  await a.getByRole("group", { name: "Sprachnachricht aufnehmen" }).waitFor();
  await a.waitForTimeout(2500);
  await a.screenshot({ path: `${SHOTS}/sprachaufnahme.png` });
  await a.getByRole("button", { name: "Sprachnachricht senden" }).click();
  await b.locator("[data-voice-msg]").first().waitFor({ timeout: 15000 });
  await b.getByRole("button", { name: "Abspielen" }).first().click();
  await b.getByRole("button", { name: "Pausieren" }).first().waitFor({ timeout: 4000 });
  await b.screenshot({ path: `${SHOTS}/sprachnachricht.png` });
  ok("Sprachnachricht: Aufnahme, Upload, Wellenform-Player");

  // ---- 14) Ungelesen-Linie
  await b.getByText("ankündigungen", { exact: true }).first().click();
  await b.getByText("Willkommen in #ankündigungen!").waitFor();
  for (let i = 1; i <= 3; i++) await send(a, `Ungelesen ${i}`);
  await b.waitForTimeout(600);
  await b.getByText("allgemein", { exact: true }).first().click();
  await b.locator("[data-new-divider]").waitFor({ timeout: 5000 });
  ok("Ungelesen-Linie");

  // ---- 15) Hell-Design und Handy
  await a.evaluate(() => { document.documentElement.dataset.theme = "light"; });
  await a.getByRole("button", { name: "Gespeicherte Nachrichten" }).click();
  await a.waitForTimeout(500);
  await a.screenshot({ path: `${SHOTS}/hell-geplant.png` });
  await a.getByRole("button", { name: "Ausblenden", exact: true }).first().click();
  await a.waitForTimeout(300);
  await a.screenshot({ path: `${SHOTS}/hell-chat.png` });
  await a.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
  const c = await mk({ width: 390, height: 844 });
  globalThis.__pages.push(c);
  await register(c, "cara" + rnd, `${BASE}/invite/${invite}`);
  await c.getByRole("button", { name: "Beitreten", exact: true }).click();
  await c.getByText("Willkommen in #allgemein!").waitFor();
  await c.waitForTimeout(600);
  await c.screenshot({ path: `${SHOTS}/handy-chat.png` });
  await c.getByRole("button", { name: "Angepinnte Nachrichten" }).click().catch(() => {});
  await c.waitForTimeout(500);
  await c.screenshot({ path: `${SHOTS}/handy-panel.png` });
  const over = await c.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (over > 1) fail("Handy: horizontaler Scroll (" + over + " px)");
  ok("Hell-Design und Handy-Layout ohne Überlauf");
  console.log("Chat-Plus-E2E erfolgreich");
} catch (e) {
  console.error(e);
  for (const [i, p] of (globalThis.__pages ?? []).entries()) await p.screenshot({ path: `${SHOTS}/fehler-${i}.png` }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
