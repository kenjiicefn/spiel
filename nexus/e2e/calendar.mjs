// E2E Kalender & Zeiterfassung: node e2e/calendar.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
const ok = (m) => console.log("✓", m);
const fail = (m) => { console.error("✗", m); process.exit(1); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: "Europe/Berlin" });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));

await page.goto(BASE);
await page.getByText("Registrieren").click();
const inputs = page.locator("form input");
await inputs.nth(0).fill("kal" + rnd);
await inputs.nth(1).fill("Kalle");
await inputs.nth(2).fill("passwort123");
await page.getByRole("button", { name: "Weiter" }).click();
await page.getByTitle("Server hinzufügen").click();
await page.locator("input").last().fill("Kalender " + rnd);
await page.getByRole("button", { name: "Erstellen" }).click();
await page.getByText("Willkommen in #allgemein!").waitFor();
const gid = await page.evaluate(async () => (await (await fetch("/api/guilds")).json())[0].id);
ok("Server erstellt");

// Kalender öffnen, Wochenansicht
await page.evaluate(() => localStorage.setItem("nexus.cal.tab", "calendar"));
await page.goto(`${BASE}/#/${gid}/hub:calendar`);
await page.reload();
await page.getByRole("tab", { name: "Woche", exact: true }).click();
await page.locator("[data-day]").first().waitFor();
ok("Kalender geöffnet (Woche)");

// Termin per Ziehen anlegen: heute 10:00–11:00
const todayIdx = await page.evaluate(() => (new Date().getDay() + 6) % 7);
const col = page.locator(`[data-day="${todayIdx}"]`);
await page.getByTestId("cal-scroller").evaluate((el) => { el.scrollTop = 8 * 48; });
const box = await col.boundingBox();
const yAt = (min) => box.y + (min / 60) * 48 + 2;
await page.mouse.move(box.x + box.width / 2, yAt(10 * 60));
await page.mouse.down();
await page.mouse.move(box.x + box.width / 2, yAt(10 * 60 + 30), { steps: 4 });
await page.mouse.move(box.x + box.width / 2, yAt(10 * 60 + 58), { steps: 4 });
await page.mouse.up();
await page.getByPlaceholder("Titel des Termins").waitFor();
const st = await page.getByLabel("Startzeit").inputValue();
const et = await page.getByLabel("Endzeit").inputValue();
if (st !== "10:00" || et !== "11:00") fail(`Ziehen ergab ${st}–${et}, erwartet 10:00–11:00`);
await page.getByPlaceholder("Titel des Termins").fill("Kickoff Projekt X");
await page.getByPlaceholder("Ort hinzufügen").fill("Büro");
await page.screenshot({ path: `${SHOTS}/cal-01-dialog.png` });
await page.getByRole("button", { name: "Termin anlegen" }).click();
const block = page.locator(".cal-event", { hasText: "Kickoff Projekt X" });
await block.waitFor({ timeout: 5000 });
ok("Termin per Ziehen + Dialog angelegt und in der Wochenansicht sichtbar");
await page.screenshot({ path: `${SHOTS}/cal-02-woche.png` });

// Verschieben: um 1 h nach unten ziehen
const eventId = await block.getAttribute("data-event-id");
const bb = await block.boundingBox();
await page.mouse.move(bb.x + bb.width / 2, bb.y + 12);
await page.mouse.down();
await page.mouse.move(bb.x + bb.width / 2, bb.y + 12 + 24, { steps: 5 });
await page.mouse.move(bb.x + bb.width / 2, bb.y + 12 + 48, { steps: 5 });
await page.mouse.up();
await page.waitForTimeout(800);
const moved = await page.evaluate(async ([g, id]) => (await (await fetch(`/api/guilds/${g}/events/${id}`)).json()), [gid, eventId]);
const h = new Date(moved.start).toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" });
if (h !== "11:00") fail(`Verschieben ergab ${h}, erwartet 11:00`);
ok("Termin per Drag verschoben (10:00 → 11:00)");

// Größe ändern: unterer Rand +30 min
const b2 = await page.locator(".cal-event", { hasText: "Kickoff Projekt X" }).boundingBox();
await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height - 3);
await page.mouse.down();
await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height - 3 + 24, { steps: 5 });
await page.mouse.up();
await page.waitForTimeout(800);
const resized = await page.evaluate(async ([g, id]) => (await (await fetch(`/api/guilds/${g}/events/${id}`)).json()), [gid, eventId]);
if ((new Date(resized.end) - new Date(resized.start)) / 60000 !== 90) fail("Größe ändern hat nicht 90 min ergeben");
ok("Dauer am unteren Rand auf 90 min gezogen");

// Vertrag GET /events?from&to
const list = await page.evaluate(async (g) => {
  const f = new Date(); f.setHours(0, 0, 0, 0); const t = new Date(f.getTime() + 86400000);
  return (await fetch(`/api/guilds/${g}/events?from=${f.toISOString()}&to=${t.toISOString()}`)).json();
}, gid);
const e0 = list.find((e) => e.title === "Kickoff Projekt X");
for (const k of ["id", "title", "start", "end", "all_day", "location", "color", "link_type", "link_id"]) if (!(k in e0)) fail(`Feld ${k} fehlt im Vertrag`);
ok("GET /events liefert die Vertragsfelder");

// Tastatur: N öffnet Dialog, Escape schließt; Monatsansicht per M
await page.keyboard.press("n");
await page.getByPlaceholder("Titel des Termins").waitFor();
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
await page.keyboard.press("m");
await page.getByText("Kickoff Projekt X").first().waitFor();
ok("Tastatur: N = neuer Termin, M = Monatsansicht");
await page.screenshot({ path: `${SHOTS}/cal-03-monat.png` });

// ICS-Abo
await page.getByTitle("Kalender abonnieren").click();
await page.getByRole("button", { name: "Link erstellen" }).click();
const url = await page.getByLabel("Abo-Link").inputValue();
const ics = await (await fetch(url.replace(/^https?:\/\/[^/]+/, BASE))).text();
if (!ics.includes("BEGIN:VEVENT") || !ics.includes("SUMMARY:Kickoff Projekt X")) fail("ICS-Feed enthält den Termin nicht");
const bad = await fetch(`${BASE}/api/calendar/feed/${"x".repeat(32)}.ics`);
if (bad.status !== 404) fail("Ungültiger Feed-Token sollte 404 liefern");
ok("ICS-Abo-Link liefert VEVENT, falscher Token → 404");
await page.getByRole("button", { name: "Fertig" }).click();

// ICS-Import
const icsFile = `${SHOTS}/import.ics`;
const d = new Date(); d.setDate(d.getDate() + 1);
const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
fs.writeFileSync(icsFile, ["BEGIN:VCALENDAR", "VERSION:2.0", "BEGIN:VEVENT", `UID:e2e-${rnd}`, `DTSTART;TZID=Europe/Berlin:${ymd}T140000`, `DTEND;TZID=Europe/Berlin:${ymd}T150000`, "SUMMARY:Importierter Termin", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n"));
await page.getByTitle("Kalender importieren (.ics)").click();
await page.getByTestId("ics-input").setInputFiles(icsFile);
await page.getByRole("button", { name: "Importieren", exact: true }).click();
await page.getByText(/1 Termin importiert/).waitFor();
await page.keyboard.press("l");
await page.getByText("Importierter Termin").first().waitFor();
ok("ICS-Datei importiert, Termin in der Liste");

// Zeiterfassung
await page.getByRole("tab", { name: /Zeiten/ }).click();
await page.getByPlaceholder("Woran arbeitest du gerade?").fill("E2E-Arbeit");
await page.getByPlaceholder("Projekt / Kunde").fill("Testprojekt");
await page.getByRole("button", { name: "Timer starten" }).click();
await page.getByRole("button", { name: "Timer stoppen" }).waitFor();
await page.waitForTimeout(2200);
const clock = await page.getByTestId("timer-clock").innerText();
if (!/^00:00:0[1-9]/.test(clock)) fail(`Timer läuft nicht sichtbar (${clock})`);
await page.screenshot({ path: `${SHOTS}/cal-04-timer.png` });
await page.getByRole("button", { name: "Timer stoppen" }).click();
await page.getByRole("button", { name: "Timer starten" }).waitFor();
const sum = await page.evaluate(async (g) => (await fetch(`/api/guilds/${g}/time/summary`)).json(), gid);
if (!("totalMinutes" in sum && "billableMinutes" in sum && Array.isArray(sum.byUser) && Array.isArray(sum.byProject))) fail("Summary-Vertrag verletzt");
const entries = await page.evaluate(async (g) => (await fetch(`/api/guilds/${g}/time`)).json(), gid);
if (!entries.some((e) => e.description === "E2E-Arbeit" && e.end)) fail("Gestoppter Eintrag fehlt");
await page.getByText("E2E-Arbeit").first().waitFor();
ok("Timer gestartet, läuft sichtbar, gestoppt; Eintrag + Summary vorhanden");

// manueller Eintrag + CSV
await page.getByRole("button", { name: "Eintrag", exact: true }).click();
await page.getByPlaceholder("z. B. Konzept Startseite").fill("Nachgetragen");
await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
await page.getByText("Nachgetragen").first().waitFor();
const csv = await page.evaluate(async (g) => (await fetch(`/api/guilds/${g}/time/export.csv`)).text(), gid);
if (!csv.includes("Nachgetragen") || !csv.includes("Datum;Person")) fail("CSV-Export unvollständig");
ok("Manueller Eintrag + CSV-Export");
await page.screenshot({ path: `${SHOTS}/cal-05-zeiten.png` });

// Erinnerung: Socket-Event → Toast
await page.evaluate(async (g) => {
  const s = new Date(Date.now() + 3 * 60000).toISOString();
  await fetch(`/api/guilds/${g}/events`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: "Erinnerungstest", start: s, reminder_minutes: 5 }) });
  await fetch(`/api/guilds/${g}/events/reminders/run`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
}, gid);
await page.getByText(/Termin: Erinnerungstest/).waitFor({ timeout: 5000 });
ok("Erinnerung kommt als Toast an");

await browser.close();
console.log("Kalender-E2E erfolgreich");
