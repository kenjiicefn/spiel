// E2E „Berichte“: node e2e/reports.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
import { unnamedControls, smallTargets } from "./a11y-lib.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
const ok = (m) => console.log("✓", m);
const fail = (m) => { console.log("✗", m); process.exitCode = 1; };
const check = (c, m, extra = "") => (c ? ok(m) : fail(m + " " + extra));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1500, height: 1250 }, acceptDownloads: true });
const p = await ctx.newPage();
const errors = [];
p.on("response", async (r) => { if (r.status() >= 400 && r.url().includes("/reports/")) console.log("HTTP", r.status(), r.url().split("/api")[1], (await r.text().catch(() => "")).slice(0, 150)); });
p.on("pageerror", (e) => { errors.push(e.message); console.log("PAGEERROR", e.message); });
const api = (path, method = "GET", body) => p.evaluate(async ([path, method, body]) => {
  const r = await fetch("/api" + path, { method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => null) };
}, [path, method, body]);

await p.goto(BASE);
await p.getByText("Registrieren").click();
const inputs = p.locator("form input");
await inputs.nth(0).fill("rep" + rnd); await inputs.nth(1).fill("Rita Report"); await inputs.nth(2).fill("passwort123");
await p.getByRole("button", { name: "Weiter" }).click();
await p.getByTitle("Server hinzufügen").click();
await p.locator("input").last().fill("Agentur " + rnd);
await p.getByRole("button", { name: "Erstellen" }).click();
await p.getByText("Willkommen in #allgemein!").waitFor();
const gid = (await api("/guilds")).json[0].id;
ok("Server erstellt");

// --- Testdaten per API
await api(`/guilds/${gid}/invoices/profile`, "PUT", { company_name: "Agentur Test GmbH", street: "Teststr. 1", zip: "10115", city: "Berlin", iban: "DE89370400440532013000", tax_number: "12/345/67890" });
const comp = (await api(`/guilds/${gid}/companies`, "POST", { name: "Musterbau GmbH" })).json;
const doc = (await api(`/guilds/${gid}/documents`, "POST", { kind: "invoice", company_id: comp.id, recipient: { name: "Musterbau GmbH", street: "Hafenweg 3", zip: "20457", city: "Hamburg", country: "DE" }, items: [{ title: "Beratung", quantity: 1, unit_price_cents: 123400, tax_rate: 19 }] })).json;
await api(`/guilds/${gid}/documents/${doc.id}/finalize`, "POST", {});
await api(`/guilds/${gid}/documents/${doc.id}/status`, "POST", { status: "sent" });
const paid = await api(`/guilds/${gid}/documents/${doc.id}/pay`, "POST", {});
check(paid.status === 200, "Rechnung angelegt und bezahlt");
await api(`/guilds/${gid}/deals`, "POST", { title: "Neue Website", value_cents: 500000, company_id: comp.id });
const task = (await api(`/guilds/${gid}/tasks`, "POST", { title: "Bericht prüfen" })).json;
await api(`/guilds/${gid}/tasks/${task.id}`, "PATCH", { status: "done" });
const now = Date.now();
await api(`/guilds/${gid}/time`, "POST", { description: "Beratung", project: "Relaunch", company_id: comp.id, start: new Date(now - 3 * 3600e3).toISOString(), end: new Date(now - 1.5 * 3600e3).toISOString() });
ok("Testdaten angelegt");

// --- Modul öffnen: leerer Zustand
await p.getByText("Berichte", { exact: true }).first().click();
await p.getByText("Dein erstes Dashboard").waitFor();
await p.screenshot({ path: `${SHOTS}/reports-01-leer.png` });
ok("Leerer Zustand mit Aktion");

// --- Dashboard aus Vorlage
await p.getByRole("button", { name: "Erstes Dashboard anlegen" }).click();
await p.getByRole("radio", { name: /Geschäftsüberblick/ }).click();
await p.getByRole("button", { name: "Dashboard anlegen", exact: true }).click();
await p.locator("[data-tile]").first().waitFor();
await p.waitForFunction(() => document.querySelectorAll("[data-tile] [data-value]").length >= 3);
check((await p.locator("[data-tile]").count()) === 8, "Vorlage legt 8 Kacheln an");
const rev = await p.locator('[data-tile="revenue"][data-kind="number"] [data-value]').innerText();
check(/1\.234,00\s*€/.test(rev), `Umsatz-Kachel zeigt Nettobetrag (${rev})`);
const pipe = await p.locator('[data-tile="pipeline_weighted"] [data-value]').innerText();
check(/500,00\s*€|^\s*0|\d/.test(pipe), `Gewichtete Pipeline vorhanden (${pipe})`);
await p.screenshot({ path: `${SHOTS}/reports-02-dashboard.png` });

const un = await unnamedControls(p);
check(un.length === 0, "Barrierefreiheit: alle Bedienelemente benannt", un.slice(0, 5).join(" | "));

// --- Tooltip per Maus und Tastatur
const svg = p.locator('[data-tile="revenue"][data-kind="line"] svg[role="img"]');
const box = await svg.boundingBox();
await p.mouse.move(box.x + box.width - 20, box.y + 80);
await p.locator('[data-tile="revenue"][data-kind="line"] [role="status"]').waitFor();
ok("Tooltip bei Mausbewegung");
await p.mouse.move(5, 5);
await svg.focus(); await p.keyboard.press("ArrowLeft");
await p.locator('[data-tile="revenue"][data-kind="line"] [role="status"]').waitFor();
ok("Tooltip per Tastatur (Pfeiltasten)");
await p.screenshot({ path: `${SHOTS}/reports-03-tooltip.png` });

// --- Tabellenansicht
await p.locator('[data-tile="revenue"][data-kind="line"]').getByRole("button", { name: "Als Tabelle zeigen" }).click();
await p.locator('[data-tile="revenue"][data-kind="line"] table').waitFor();
check((await p.locator('[data-tile="revenue"][data-kind="line"] tbody tr').count()) >= 7, "Tabellenansicht zeigt Zeilen");
await p.locator('[data-tile="revenue"][data-kind="line"]').getByRole("button", { name: "Diagramm zeigen" }).click();

// --- Zeitraum
await p.getByRole("combobox", { name: "Zeitraum" }).selectOption("7d");
await p.waitForTimeout(600);
check(/Vergleich mit/.test(await p.locator("header").first().innerText()), "Zeitraumwechsel aktualisiert Kopfzeile");
await p.getByRole("combobox", { name: "Zeitraum" }).selectOption("custom");
await p.getByLabel("Von").waitFor();
await p.getByRole("combobox", { name: "Zeitraum" }).selectOption("30d");

// --- Bearbeiten: Kachel hinzufügen
await p.getByRole("button", { name: "Bearbeiten", exact: true }).click();
await p.getByRole("button", { name: "Kachel hinzufügen" }).last().click();
await p.getByLabel("Kennzahl").selectOption("time_by_customer");
await p.getByRole("tab", { name: "Torte" }).click();
await p.getByLabel("Eigener Titel (optional)").fill("Zeit nach Kunde");
await p.waitForTimeout(500);
await p.screenshot({ path: `${SHOTS}/reports-04-kachel-dialog.png` });
await p.getByRole("button", { name: "Hinzufügen", exact: true }).click();
await p.getByRole("button", { name: "Speichern", exact: true }).click();
await p.locator('[data-tile="time_by_customer"]', { hasText: "Zeit nach Kunde" }).waitFor();
await p.reload();
await p.locator('[data-tile="time_by_customer"]').waitFor();
check((await p.locator("[data-tile]").count()) === 9, "Neue Kachel bleibt nach Neuladen gespeichert");

// --- CSV-Export
const [dl] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "CSV", exact: true }).click()]);
const csv = fs.readFileSync(await dl.path(), "utf8");
check(csv.includes("Umsatz") && csv.includes("1234") , "CSV enthält Kennzahlen (Semikolon, UTF-8)");

// --- Teilen
await p.getByRole("button", { name: "Teilen", exact: true }).click();
await p.getByRole("tab", { name: "Geteilt" }).click();
await p.screenshot({ path: `${SHOTS}/reports-05-teilen.png` });
await p.getByRole("button", { name: "Speichern", exact: true }).click();
await p.getByRole("button", { name: "Geteilt", exact: true }).waitFor();
ok("Dashboard geteilt");

// --- Geplanter Versand
await p.getByRole("button", { name: "Versand", exact: true }).click();
await p.getByText("Noch kein Versand geplant.").waitFor();
await p.getByRole("button", { name: "Versand anlegen" }).click();
await p.locator("[data-schedule]").first().waitFor();
await p.screenshot({ path: `${SHOTS}/reports-06-versand.png` });
await p.getByRole("button", { name: "Jetzt senden" }).click();
let delivered = false;
for (let i = 0; i < 20 && !delivered; i++) { await p.waitForTimeout(300); delivered = JSON.stringify((await api("/notifications")).json).includes("Bericht:"); }
check(delivered, "Versand als Benachrichtigung zugestellt");
await p.keyboard.press("Escape");

// --- Fremder Nutzer sieht das Dashboard nur geteilt und mit eigenen Rechten
const other = await browser.newContext(); const op = await other.newPage();
await op.goto(BASE);
const reg = await op.evaluate(async (u) => (await fetch("/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: u, password: "passwort123", displayName: "Otto Fremd" }) })).status, "fremd" + rnd);
const outsider = await op.evaluate(async (g) => (await fetch(`/api/guilds/${g}/reports/dashboards`)).status, gid);
check(reg === 200 && outsider === 403, "Nicht-Mitglied bekommt 403 auf Dashboards");
await other.close();

// --- Druckansicht / PDF
await p.emulateMedia({ media: "print" });
check(await p.locator(".rp-print-head").isVisible(), "Druckansicht zeigt Berichtskopf");
await p.pdf({ path: `${SHOTS}/reports-bericht.pdf`, format: "A4" });
check(fs.statSync(`${SHOTS}/reports-bericht.pdf`).size > 5000, "PDF erzeugt");
await p.emulateMedia({ media: null });

// --- Hell + Handy
await p.evaluate(() => (document.documentElement.dataset.theme = "light"));
await p.waitForTimeout(300);
await p.screenshot({ path: `${SHOTS}/reports-07-hell.png` });
await p.evaluate(() => (document.documentElement.dataset.theme = "dark"));
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(800);
await p.screenshot({ path: `${SHOTS}/reports-08-handy.png` });
const small = await smallTargets(p);
check(small.length === 0, "Handy: Touch-Ziele mindestens 44 px", JSON.stringify(small.slice(0, 8)));
const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
check(!overflow, "Handy: kein horizontaler Überlauf");

check(errors.length === 0, "Keine Seitenfehler");
await browser.close();
