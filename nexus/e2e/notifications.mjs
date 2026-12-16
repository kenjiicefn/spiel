// E2E Benachrichtigungszentrale & PWA: Glocke, Echtzeit, Filter, gelesen/ungelesen, Sprung zum Ziel, Fokus, Einstellungen,
// Service Worker (Manifest, Offline-Seite, kein Caching von API-Antworten), Handy-Ansicht, hell/dunkel.
// node e2e/notifications.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
const ok = (m) => console.log("✓", m);
const must = (c, m) => { if (!c) throw new Error(m); };

// zweite Person per API (eigene Cookies)
class Api {
  cookie = "";
  async req(method, path, body) {
    const r = await fetch(BASE + path, { method, headers: { ...(body !== undefined ? { "content-type": "application/json" } : {}), cookie: this.cookie }, body: body !== undefined ? JSON.stringify(body) : undefined });
    const sc = r.headers.getSetCookie?.() ?? []; if (sc.length) this.cookie = sc.map((c) => c.split(";")[0]).join("; ");
    const t = await r.text(); try { return JSON.parse(t); } catch { return t; }
  }
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.grantPermissions(["notifications"], { origin: new URL(BASE).origin });
const page = await ctx.newPage();
const errors = [];
if (process.env.DEBUG_NET) page.on("response", (r) => { if (/notifications\/(prefs|focus)/.test(r.url())) console.log("  NET", r.request().method(), r.status(), r.url().slice(-30)); });
page.on("pageerror", (e) => { errors.push(e.message); console.log("PAGEERROR", e.message); });
const call = (path, method = "GET", body) => page.evaluate(async ([p, m, b]) => {
  const r = await fetch(`/api${p}`, { method: m, headers: b ? { "Content-Type": "application/json" } : {}, body: b ? JSON.stringify(b) : undefined, credentials: "include" });
  const t = await r.text(); try { return JSON.parse(t); } catch { return t; }
}, [path, method, body]);
const badge = () => page.getByTestId("notification-badge");
const bell = () => page.getByTestId("notification-bell");
const panel = () => page.getByTestId("notification-panel");

try {
  // ---------------------------------------------------------------- Einrichten
  await page.goto(BASE);
  await page.getByText("Registrieren").click();
  const inputs = page.locator("form input");
  await inputs.nth(0).fill("lea" + rnd); await inputs.nth(1).fill("Lea"); await inputs.nth(2).fill("passwort123");
  await page.getByRole("button", { name: "Weiter" }).click();
  await page.getByTitle("Server hinzufügen").click();
  await page.locator("input").last().fill("Zentrale " + rnd);
  await page.getByRole("button", { name: "Erstellen" }).click();
  await page.getByText("Willkommen in #allgemein!").waitFor();
  const gid = await page.evaluate(() => location.hash.split("/")[1]);
  const me = await call("/me");
  const ben = new Api();
  const benId = (await ben.req("POST", "/api/auth/register", { username: "ben" + rnd, displayName: "Ben", password: "passwort123" })).id;
  const inv = await call(`/guilds/${gid}/invites`, "POST", {});
  await ben.req("POST", `/api/invites/${inv.code}`, {});
  await bell().waitFor();
  must(!(await badge().count()), "Anfangs kein Zähler an der Glocke");
  ok("Server, zweite Person und Glocke bereit");

  // ---------------------------------------------------------------- Echtzeit-Eingang aus mehreren Modulen
  const t = await ben.req("POST", `/api/guilds/${gid}/tasks`, { title: "Angebot prüfen", assignee_id: me.id });
  await badge().waitFor();
  must((await badge().textContent()).trim() === "1", "Zähler 1 nach Aufgaben-Zuweisung (Echtzeit)");
  const general = (await call(`/guilds/${gid}`)).channels.find((c) => c.type === "text");
  await ben.req("POST", `/api/channels/${general.id}/messages`, { content: `Hi <@${me.id}>, schaust du mal drauf?` });
  await page.waitForFunction(() => document.querySelector('[data-testid="notification-badge"]')?.textContent?.trim() === "2");
  const ev = await ben.req("POST", `/api/guilds/${gid}/events`, { title: "Kickoff", start: new Date(Date.now() + 86400000).toISOString(), end: new Date(Date.now() + 90000000).toISOString(), attendees: [me.id] });
  const post = await call(`/guilds/${gid}/social/posts`, "POST", { title: "Newsletter", body: "Text" });
  await ben.req("POST", `/api/guilds/${gid}/social/posts`, {}).catch(() => {});
  await page.waitForFunction(() => document.querySelector('[data-testid="notification-badge"]')?.textContent?.trim() === "3");
  ok("Erwähnung, Zuweisung und Kalender-Einladung landen live in der Glocke");

  // ---------------------------------------------------------------- Zentrale öffnen
  await bell().click();
  await panel().waitFor();
  await panel().getByText("Ben hat dich erwähnt", { exact: true }).waitFor();
  await panel().getByText("Ben hat dir eine Aufgabe zugewiesen", { exact: true }).waitFor();
  await panel().getByText("hat dich zu „Kickoff“ eingeladen").waitFor();
  await page.screenshot({ path: `${SHOTS}/notifications-panel-dark.png` });
  ok("Zentrale zeigt alle Ereignisse mit Absender");

  // Filter
  await panel().getByRole("button", { name: /^Zuweisungen/ }).click();
  await panel().getByText("Ben hat dir eine Aufgabe zugewiesen", { exact: true }).waitFor();
  await page.waitForFunction(() => !document.body.innerText.includes("Ben hat dich erwähnt"));
  await panel().getByRole("button", { name: /^Freigaben/ }).click();
  await panel().getByText("Noch nichts", { exact: false }).or(panel().getByText("Keine Freigaben")).waitFor();
  await page.screenshot({ path: `${SHOTS}/notifications-empty-filter.png` });
  await panel().getByRole("button", { name: /^Alle( \d+)?$/ }).click();
  await panel().getByText("Ben hat dich erwähnt", { exact: true }).waitFor();
  ok("Filter nach Kategorie + leerer Zustand");

  // gelesen / ungelesen
  const row = page.locator("[data-nrow]", { hasText: "Ben hat dich erwähnt" }).first();
  await row.hover();
  await row.getByRole("button", { name: "Als gelesen markieren" }).click();
  await page.waitForFunction(() => document.querySelector('[data-testid="notification-badge"]')?.textContent?.trim() === "2");
  await row.hover();
  await row.getByRole("button", { name: "Als ungelesen markieren" }).click();
  await page.waitForFunction(() => document.querySelector('[data-testid="notification-badge"]')?.textContent?.trim() === "3");
  await panel().getByLabel("Nur ungelesene").check();
  await panel().getByText("Ben hat dich erwähnt", { exact: true }).waitFor();
  await panel().getByLabel("Nur ungelesene").uncheck();
  ok("Einzeln gelesen/ungelesen, Nur-ungelesen-Filter");

  // Sprung zum Ziel: Aufgabe -> Aufgaben-Modul
  await panel().getByText("Ben hat dir eine Aufgabe zugewiesen", { exact: true }).click();
  await panel().waitFor({ state: "detached" });
  await page.waitForFunction(() => location.hash.includes("hub:tasks"));
  await page.waitForFunction(() => document.querySelector('[data-testid="notification-badge"]')?.textContent?.trim() === "2");
  ok("Klick springt ins Aufgaben-Modul und markiert als gelesen");
  await page.locator('[role="dialog"]').first().waitFor({ timeout: 8000 }); // Deep-Link: konkrete Aufgabe (TaskSheet) ist offen
  await page.keyboard.press("Escape");
  await page.locator('[role="dialog"]').first().waitFor({ state: "detached" });
  ok("Klick öffnet direkt die zugewiesene Aufgabe");
  // Erwähnung -> Kanal
  await bell().click();
  await panel().getByText("Ben hat dich erwähnt", { exact: true }).click();
  await page.waitForFunction((c) => location.hash.endsWith("/" + c), general.id);
  ok("Erwähnung springt in den Kanal");

  // Alle gelesen
  await bell().click();
  await panel().getByRole("button", { name: "Alle als gelesen markieren" }).click();
  await badge().waitFor({ state: "detached" });
  ok("Alle gelesen -> Zähler weg");

  // Mehrgeräte-Sync: Zähler steigt, wenn eine andere Sitzung etwas auslöst und sinkt, wenn dort gelesen wird
  await ben.req("POST", `/api/guilds/${gid}/tasks`, { title: "Zweite Aufgabe", assignee_id: me.id });
  await page.waitForFunction(() => document.querySelector('[data-testid="notification-badge"]')?.textContent?.trim() === "1");
  await call("/notifications/read-all", "POST", {});
  await badge().waitFor({ state: "detached" });
  ok("Zähler folgt dem Server (anderes Gerät liest)");

  // Entfernen
  await panel().getByText("Ben hat dir eine Aufgabe zugewiesen", { exact: true }).first().hover();
  await page.locator("[data-nrow]", { hasText: "Ben hat dir eine Aufgabe zugewiesen" }).first().getByRole("button", { name: "Entfernen" }).click();
  await page.waitForTimeout(300);
  must((await call("/notifications?category=assignments")).items.length === 1, "Eine Zuweisung entfernt");
  ok("Entfernen");

  // ---------------------------------------------------------------- Fokus
  await panel().getByRole("button", { name: "Fokus-Modus starten" }).click();
  await page.getByRole("menuitem", { name: "30 Minuten" }).click();
  await page.getByText("Fokus-Modus bis", { exact: false }).first().waitFor();
  await ben.req("POST", `/api/guilds/${gid}/tasks`, { title: "Im Fokus", assignee_id: me.id });
  await page.waitForFunction(() => document.querySelector('[data-testid="notification-badge"]')?.textContent?.trim() === "1");
  const silent = (await call("/notifications?limit=1")).items[0];
  must(silent.silent === true, "Während Fokus als still markiert");
  await page.screenshot({ path: `${SHOTS}/notifications-focus.png` });
  await panel().getByRole("button", { name: "Beenden", exact: true }).click();
  await page.getByText("Fokus-Modus bis").waitFor({ state: "detached" }).catch(() => {});
  ok("Fokus-Modus: still einsortiert, beendbar");
  await page.keyboard.press("Escape");
  await panel().waitFor({ state: "detached" });
  ok("Esc schließt die Zentrale");

  // ---------------------------------------------------------------- Einstellungen
  await bell().click();
  await panel().getByRole("button", { name: "Einstellungen für Benachrichtigungen" }).click();
  await page.getByRole("button", { name: /Zentrale & Push/ }).click();
  await page.getByRole("heading", { name: "Benachrichtigungs-Zentrale" }).waitFor();
  await page.getByText("Push-Benachrichtigungen", { exact: true }).waitFor();
  await page.getByText("Was du erhältst").waitFor();
  // Ruhezeiten
  await page.getByRole("switch", { name: "Ruhezeiten nutzen" }).click();
  await page.getByLabel("Ruhezeit von").fill("21:30");
  await page.getByRole("button", { name: "Sa", exact: true }).click();
  await page.getByRole("switch", { name: "Tageszusammenfassung senden" }).click();
  await page.getByText("Gespeichert ✓").waitFor();
  const saved = (await call("/notifications/prefs")).prefs;
  must(saved.dnd.enabled && saved.dnd.from === "21:30" && saved.dnd.days.includes(6) && saved.digest.enabled, "Ruhezeiten und Zusammenfassung gespeichert");
  // Typ abschalten: Zuweisungen in Nexus aus
  await page.getByRole("switch", { name: "Aufgaben-Zuweisungen: In Nexus" }).click();
  for (let i = 0; i < 40 && (await call("/notifications/prefs")).prefs.types.assignment.inApp !== false; i++) await page.waitForTimeout(200);
  must((await call("/notifications/prefs")).prefs.types.assignment.inApp === false, "Typ-Schalter wird gespeichert");
  await ben.req("POST", `/api/guilds/${gid}/tasks`, { title: "Unsichtbar", assignee_id: me.id });
  await page.waitForTimeout(700);
  { const bad = (await call("/notifications?limit=50")).items.filter((i) => i.body === "Unsichtbar"); must(!bad.length, "Abgeschalteter Typ erzeugt nichts " + JSON.stringify(bad[0])); }
  await page.getByRole("switch", { name: "Aufgaben-Zuweisungen: In Nexus" }).click();
  await page.screenshot({ path: `${SHOTS}/notifications-settings-dark.png`, fullPage: false });
  // Testbenachrichtigung
  await page.getByRole("button", { name: "Test senden", exact: true }).click();
  await page.getByText("Testbenachrichtigung").first().waitFor();
  ok("Einstellungen: Ruhezeiten, Zusammenfassung, Typen, Test");

  // Push: im Test-Chromium gibt es keinen Push-Dienst, die Oberfläche muss das sauber melden statt abzustürzen
  const sup = await page.evaluate(() => ({ sw: "serviceWorker" in navigator, pm: "PushManager" in window, secure: isSecureContext }));
  console.log("  Push-API:", JSON.stringify(sup));
  const pushBtn = page.getByRole("button", { name: "Aktivieren" });
  await pushBtn.or(page.getByText("Blockiert", { exact: true })).first().waitFor();
  if (await pushBtn.count()) {
    await pushBtn.click();
    await page.waitForTimeout(2500);
    const txt = await page.locator("body").innerText();
    must(/Push ist auf diesem Gerät aktiv|Push-Dienst deines Browsers|blockiert|Erlaubnis|Ausschalten/i.test(txt), "Push-Aktivierung liefert eine klare Rückmeldung");
    ok("Push-Aktivierung: klare Rückmeldung (Headless-Chromium hat keinen echten Push-Dienst)");
  }
  await page.keyboard.press("Escape");

  // ---------------------------------------------------------------- PWA
  const manifest = await (await fetch(BASE + "/manifest.webmanifest")).json();
  must(manifest.display === "standalone" && manifest.icons.some((i) => i.purpose === "maskable" && i.sizes === "512x512") && manifest.icons.some((i) => i.sizes === "192x192"), "Manifest: standalone + 192/512/maskable");
  for (const i of manifest.icons) { const r = await fetch(BASE + i.src); must(r.ok, `Symbol ${i.src} erreichbar`); }
  ok("Manifest + Symbole");
  await page.evaluate(() => navigator.serviceWorker.ready);
  const swState = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return { scope: r?.scope, active: !!r?.active }; });
  must(swState.active, "Service Worker aktiv");
  await page.reload();
  await page.getByTestId("notification-bell").waitFor();
  const controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  must(controlled, "Seite wird vom Service Worker kontrolliert");
  // Es werden nie API-Antworten gecacht
  await call("/notifications?limit=5"); await call("/me");
  const cached = await page.evaluate(async () => { const out = []; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) out.push(new URL(r.url).pathname); return out; });
  must(!cached.some((p) => /^\/(api|socket\.io|mcp)/.test(p)), "Kein API-/Socket-Pfad im Cache: " + JSON.stringify(cached));
  ok("Service Worker aktiv, API-Antworten werden nicht gecacht (Cache: " + cached.length + " Einträge)");
  // Offline-Seite
  const offPage = await ctx.newPage();
  await offPage.goto(BASE + "/offline.html");
  await ctx.setOffline(true);
  await offPage.goto(BASE + "/").catch(() => {});
  await offPage.getByRole("heading", { name: "Du bist offline" }).waitFor({ timeout: 8000 });
  await offPage.screenshot({ path: `${SHOTS}/notifications-offline.png` });
  await ctx.setOffline(false);
  await offPage.close();
  ok("Offline: freundliche Offline-Seite statt Browser-Fehler");

  // (Anzeige von Push-Nachrichten im Service Worker: siehe apps/server/test/notifications-sw.test.ts – Headless-Chromium erlaubt keine Systemmeldungen)

  // ---------------------------------------------------------------- Hell + Handy
  await page.evaluate(() => { document.documentElement.dataset.theme = "light"; });
  await bell().click();
  await panel().waitFor();
  await page.screenshot({ path: `${SHOTS}/notifications-panel-light.png` });
  await page.keyboard.press("Escape");
  await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });

  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, storageState: await ctx.storageState() });
  const mp = await m.newPage();
  mp.on("pageerror", (e) => { errors.push(e.message); console.log("PAGEERROR(mobile)", e.message); });
  await mp.goto(BASE + `/#/${gid}/hub:today`);
  await mp.getByLabel("Seitenleiste öffnen").waitFor();
  await ben.req("POST", `/api/guilds/${gid}/tasks`, { title: "Handy-Aufgabe", assignee_id: me.id });
  await mp.waitForTimeout(700);
  await mp.screenshot({ path: `${SHOTS}/notifications-mobile-menu-badge.png` });
  await mp.getByLabel("Seitenleiste öffnen").click();
  await mp.getByTestId("notification-bell").click();
  await mp.getByTestId("notification-panel").waitFor();
  await mp.waitForTimeout(500);
  await mp.screenshot({ path: `${SHOTS}/notifications-mobile-panel.png` });
  const box = await mp.getByTestId("notification-panel").boundingBox();
  must(box.width <= 390 && box.x >= 0, "Handy: Zentrale passt in die Breite");
  ok("Hell- und Handy-Ansicht");
  await m.close();

  must(errors.length === 0, "Keine Seitenfehler: " + errors.join(" | "));
  console.log("\nAlle Prüfungen bestanden.");
} catch (e) {
  console.error("FEHLER:", e.message, (e.stack ?? "").split("\n").find((l) => l.includes("notifications.mjs")));
  await page.screenshot({ path: `${SHOTS}/notifications-error.png` }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
