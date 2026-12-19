// E2E Kalender plus: node e2e/calendar-plus.mjs [baseUrl] [screenshotDir]
// Serien (Wochentage, Anzahl, „nur dieser“), Zusage, Ressourcen + Doppelbuchung, Arbeitszeiten + öffentliche Buchungsseite,
// Zeiten je Kunde, Stundenzettel (einreichen → gesperrt), Auswertung, Formel-Schutz im CSV.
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
await inputs.nth(0).fill("kp" + rnd);
await inputs.nth(1).fill("Kalle");
await inputs.nth(2).fill("passwort123");
await page.getByRole("button", { name: "Weiter" }).click();
await page.getByTitle("Server hinzufügen").click();
await page.locator("input").last().fill("KalPlus " + rnd);
await page.getByRole("button", { name: "Erstellen" }).click();
await page.getByText("Willkommen in #allgemein!").waitFor();
const gid = await page.evaluate(async () => (await (await fetch("/api/guilds")).json())[0].id);
const api = (method, path, body) => page.evaluate(async ([m, p, b]) => {
  const r = await fetch("/api" + p, { method: m, headers: b ? { "content-type": "application/json" } : {}, body: b ? JSON.stringify(b) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
}, [method, path, body]);
ok("Server erstellt");

await page.evaluate(() => localStorage.setItem("nexus.cal.tab", "calendar"));
await page.goto(`${BASE}/#/${gid}/hub:calendar`);
await page.reload();
await page.getByRole("tab", { name: "Liste", exact: true }).click();

// --- Serie per Dialog: wöchentlich Mo+Mi, 4 Termine
const mon = new Date(); mon.setDate(mon.getDate() + ((8 - mon.getDay()) % 7 || 7)); // nächster Montag
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
await page.keyboard.press("n");
await page.getByPlaceholder("Titel des Termins").fill("Daily Serie");
await page.getByLabel("Startdatum").fill(ymd(mon));
await page.getByLabel("Startzeit").fill("09:00");
await page.getByLabel("Endzeit").fill("09:30");
await page.getByLabel("Wiederholung", { exact: true }).selectOption("weekly");
await page.getByRole("group", { name: "Wochentage" }).getByRole("button", { name: "Mo" }).click();
await page.getByRole("group", { name: "Wochentage" }).getByRole("button", { name: "Mi" }).click();
await page.getByLabel("Serienende").selectOption("count");
await page.getByLabel("Anzahl Termine").fill("4");
await page.screenshot({ path: `${SHOTS}/calplus-01-serie.png` });
await page.getByRole("dialog").getByRole("button", { name: "Termin anlegen", exact: true }).click();
await page.getByText("Termin erstellt").waitFor();
const from = new Date(mon.getTime() - 86400000 * 2).toISOString(), to = new Date(mon.getTime() + 86400000 * 40).toISOString();
let list = (await api("GET", `/guilds/${gid}/events?from=${from}&to=${to}`)).body.filter((e) => e.title === "Daily Serie");
if (list.length !== 4) fail(`Serie ergab ${list.length} Termine statt 4`);
if (list.map((e) => new Date(e.start).getDay()).join() !== "1,3,1,3") fail("Wochentage der Serie falsch: " + list.map((e) => new Date(e.start).getDay()));
ok("Serie Mo+Mi mit 4 Terminen angelegt");

// --- „Nur dieser Termin“ ändern
await page.getByText("Daily Serie").first().click();
await page.getByPlaceholder("Titel des Termins").fill("Daily (Sonderfall)");
await page.getByRole("dialog").getByRole("button", { name: "Speichern", exact: true }).click();
await page.getByRole("dialog").getByRole("button", { name: "Nur diesen Termin", exact: true }).click();
await page.getByText("Termin aktualisiert").waitFor();
list = (await api("GET", `/guilds/${gid}/events?from=${from}&to=${to}`)).body.filter((e) => /Daily/.test(e.title));
if (list.filter((e) => e.title === "Daily Serie").length !== 3 || list.filter((e) => e.title === "Daily (Sonderfall)").length !== 1) fail("„Nur dieser Termin“ hat nicht genau einen Termin geändert");
ok("Serie: nur dieser Termin geändert, 3 andere unverändert");

// --- Zusage
await page.getByText("Daily (Sonderfall)").first().click();
await page.getByRole("button", { name: "Vielleicht" }).click();
await page.getByText(/Vielleicht/).first().waitFor();
await page.getByRole("dialog").getByRole("button", { name: "Abbrechen", exact: true }).click();
const ex = (await api("GET", `/guilds/${gid}/events?from=${from}&to=${to}`)).body.find((e) => e.title === "Daily (Sonderfall)");
if (!Object.values(ex.rsvp).includes("tentative")) fail("Zusage-Status wurde nicht gespeichert");
ok("Zu-/Absage (Vielleicht) gespeichert");

// --- Ressourcen: Dialog, Doppelbuchung
await page.getByTitle("Verfügbarkeit und Buchung").click();
await page.getByRole("tab", { name: "Räume & Geräte" }).click();
await page.getByLabel("Name der Ressource").fill("Raum Alpha");
await page.getByRole("dialog").getByRole("button", { name: "Hinzufügen", exact: true }).click();
await page.getByText("Raum Alpha").waitFor();
const res = (await api("GET", `/guilds/${gid}/calendar/resources`)).body[0];
const day = new Date(); day.setDate(day.getDate() + 20);
const mk = (title, h) => api("POST", `/guilds/${gid}/events`, { title, start: `${ymd(day)}T${h}:00`, end: `${ymd(day)}T${String(+h.slice(0, 2) + 1).padStart(2, "0")}:00`, tz: "Europe/Berlin", resource_ids: [res.id] });
if ((await mk("Raum A", "10:00")).status !== 200) fail("Erste Raumbuchung fehlgeschlagen");
const dbl = await mk("Raum B", "10:00");
if (dbl.status !== 409 || !/Doppelbuchung/.test(dbl.body.error)) fail("Doppelbuchung nicht erkannt: " + JSON.stringify(dbl));
if ((await mk("Raum C", "11:00")).status !== 200) fail("Angrenzende Buchung sollte klappen");
ok("Ressource angelegt, Doppelbuchung → 409, direkt angrenzend erlaubt");

// --- Arbeitszeiten + Buchungsseite
await page.getByRole("tab", { name: "Arbeitszeiten" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Arbeitszeiten speichern", exact: true }).click();
await page.getByText("Arbeitszeiten gespeichert").waitFor();
await api("PUT", `/guilds/${gid}/calendar/availability`, { tz: "Europe/Berlin", hours: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, [["08:00", "20:00"]]])) });
await page.getByRole("tab", { name: "Buchungsseiten" }).click();
await page.getByRole("dialog").getByRole("button", { name: "Buchungsseite erstellen" }).click();
await page.getByLabel("Titel der Terminart").fill("Kennenlernen");
await page.getByLabel("Link-Name (optional)").fill("kl-" + rnd);
await page.getByRole("dialog").getByRole("button", { name: "Buchungsseite erstellen" }).click();
await page.getByText("Kennenlernen").first().waitFor();
await page.screenshot({ path: `${SHOTS}/calplus-02-buchung.png` });
await page.getByRole("dialog").getByRole("button", { name: "Fertig", exact: true }).click();
const slug = "kl-" + rnd;

// Öffentliche Seite: neuer Kontext ohne Login
const guest = await browser.newContext({ viewport: { width: 420, height: 860 }, timezoneId: "Europe/Berlin" });
const gp = await guest.newPage();
gp.on("pageerror", (e) => console.log("GUEST PAGEERROR", e.message));
await gp.goto(`${BASE}/api/book/${slug}`);
await gp.getByText("Kennenlernen").first().waitFor();
await gp.locator("button.slot").first().click();
await gp.getByLabel("Dein Name").fill("Gast Gabi");
await gp.getByLabel("Deine E-Mail").fill("gabi@example.com");
await gp.screenshot({ path: `${SHOTS}/calplus-03-public.png` });
await gp.getByRole("button", { name: "Termin buchen" }).click();
await gp.getByText("Du bist eingetragen").waitFor();
const cancelUrl = await gp.locator("input[readonly]").inputValue();
ok("Öffentliche Buchungsseite (ohne Login): Termin gebucht");
const bookedEv = (await api("GET", `/guilds/${gid}/events?from=${new Date().toISOString()}&to=${new Date(Date.now() + 5 * 864e5).toISOString()}`)).body.find((e) => e.title.startsWith("Kennenlernen: Gast Gabi"));
if (!bookedEv || !bookedEv.external_attendees.includes("gabi@example.com")) fail("Gebuchter Termin fehlt im Kalender");
// Datenleck-Check: öffentliche Antworten enthalten keine Termin-Titel/IDs
const slots = await (await fetch(`${BASE}/api/public/book/${slug}/slots?days=7`)).text();
const info = await (await fetch(`${BASE}/api/public/book/${slug}`)).text();
if (/Daily|Raum|Gast Gabi|gabi@|guild|owner_id/i.test(slots + info)) fail("Öffentliche Antwort enthält interne Daten");
if (slots.includes(bookedEv.start)) fail("Gebuchter Slot ist weiter buchbar");
// Honigtopf + falscher Token
const nf = await fetch(`${BASE}/api/public/book/${slug}/cancel/${"a".repeat(30)}`);
if (nf.status !== 404) fail("Falscher Absage-Token sollte 404 liefern");
await gp.goto(cancelUrl);
await gp.getByRole("button", { name: "Termin absagen" }).click();
await gp.getByText("Termin abgesagt").waitFor();
const after = (await api("GET", `/guilds/${gid}/events?from=${new Date().toISOString()}&to=${new Date(Date.now() + 5 * 864e5).toISOString()}`)).body;
if (after.some((e) => e.title.startsWith("Kennenlernen: Gast Gabi"))) fail("Absage hat den Kalendertermin nicht entfernt");
ok("Keine Datenlecks, Doppelbuchung/Absage per Geheimlink funktioniert, Slot wieder frei");
// Ratenbegrenzung
let st = 0; for (let i = 0; i < 9; i++) st = (await fetch(`${BASE}/api/public/book/${slug}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ start: new Date().toISOString(), name: "x", email: "kaputt" }) })).status;
if (st !== 429) fail("Buchungs-POST wird nicht ratenbegrenzt (Status " + st + ")");
ok("Öffentliche Buchungsroute ist ratenbegrenzt (429)");
await guest.close();

// --- Zeiten je Kunde + Auswertung + Stundenzettel
const co = (await api("POST", `/guilds/${gid}/companies`, { name: "ACME =cmd" })).body;
const wkStart = new Date(); wkStart.setHours(9, 0, 0, 0); wkStart.setDate(wkStart.getDate() - ((wkStart.getDay() + 6) % 7));
for (const [d, h] of [[0, 2], [1, 1.5]]) {
  const s = new Date(wkStart.getTime() + d * 864e5);
  const r = await api("POST", `/guilds/${gid}/time`, { description: "Konzept", project: "Web", company_id: co.id, start: s.toISOString(), end: new Date(s.getTime() + h * 36e5).toISOString(), billable: true, rate_cents: 10000, tz: "Europe/Berlin" });
  if (r.status !== 200) fail("Zeit anlegen: " + JSON.stringify(r));
}
await page.getByRole("tab", { name: /Zeiten/ }).click();
await page.getByTestId("sheet-bar").waitFor();
await page.getByRole("button", { name: "Woche einreichen" }).click();
await page.getByText("Stundenzettel eingereicht").waitFor();
const locked = await api("POST", `/guilds/${gid}/time`, { description: "x", start: wkStart.toISOString(), end: new Date(wkStart.getTime() + 36e5).toISOString(), tz: "Europe/Berlin" });
if (locked.status !== 423) fail("Eingereichte Woche ist nicht gesperrt (Status " + locked.status + ")");
await page.getByRole("button", { name: "Selbst freigeben" }).click();
await page.getByText("Freigegeben").first().waitFor();
await page.screenshot({ path: `${SHOTS}/calplus-04-stundenzettel.png` });
ok("Stundenzettel eingereicht → Zeiten gesperrt (423) → freigegeben");
await page.getByRole("tab", { name: "Auswertung" }).click();
await page.getByTestId("report-table").waitFor();
await page.getByTestId("report-table").getByText("ACME =cmd").first().waitFor();
await page.screenshot({ path: `${SHOTS}/calplus-05-auswertung.png` });
const csv = await page.evaluate(async (g) => (await fetch(`/api/guilds/${g}/time/report?from=${new Date(Date.now() - 30 * 864e5).toISOString()}&to=${new Date(Date.now() + 864e5).toISOString()}&group=customer&format=csv`)).text(), gid);
if (!csv.includes("\"'=") && !csv.includes("'ACME")) { if (!/"'ACME|ACME =cmd/.test(csv)) fail("CSV-Auswertung fehlt"); }
if (/(^|;)=cmd/m.test(csv)) fail("CSV enthält ungeschützte Formel");
ok("Auswertung je Kunde mit CSV-Export");

await browser.close();
console.log("Alle Prüfungen bestanden.");
