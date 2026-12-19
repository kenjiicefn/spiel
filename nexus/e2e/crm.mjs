// E2E „Kunden & Deals“ + „Angebote & Rechnungen“: node e2e/crm.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
const ok = (m) => console.log("✓", m);
const fail = (m) => { console.log("✗", m); process.exitCode = 1; };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 2100, height: 1000 } });
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", e.message));

await p.goto(BASE);
await p.getByText("Registrieren").click();
const inputs = p.locator("form input");
await inputs.nth(0).fill("crm" + rnd);
await inputs.nth(1).fill("Clara CRM");
await inputs.nth(2).fill("passwort123");
await p.getByRole("button", { name: "Weiter" }).click();
await p.getByTitle("Server hinzufügen").click();
await p.locator("input").last().fill("Agentur " + rnd);
await p.getByRole("button", { name: "Erstellen" }).click();
await p.getByText("Willkommen in #allgemein!").waitFor();
const gid = await p.evaluate(async () => (await (await fetch("/api/guilds")).json())[0].id);
ok("Server erstellt");

// Firmenprofil per API (Einstellungen-UI wird unten kurz geöffnet)
await p.evaluate(async (g) => {
  await fetch(`/api/guilds/${g}/invoices/profile`, { method: "PUT", headers: { "content-type": "application/json" },
    body: JSON.stringify({ company_name: "Agentur Test GmbH", street: "Teststr. 1", zip: "10115", city: "Berlin", iban: "DE89370400440532013000", tax_number: "12/345/67890" }) });
}, gid);

// --- CRM
await p.getByText("Kunden & Deals", { exact: true }).first().click();
await p.getByRole("tab", { name: "Firmen" }).click();
await p.getByRole("button", { name: "Firma", exact: true }).click();
await p.getByLabel("Firmenname", { exact: true }).fill("Musterbau GmbH");
await p.getByLabel("Straße", { exact: true }).fill("Hafenweg 3");
await p.getByLabel("PLZ", { exact: true }).fill("20457");
await p.getByLabel("Ort", { exact: true }).fill("Hamburg");
await p.getByRole("button", { name: "Firma erstellen" }).click();
await p.getByRole("heading", { name: "Musterbau GmbH" }).waitFor();
ok("Firma angelegt (Detail-Sheet offen)");

await p.getByRole("button", { name: "Kontakt", exact: true }).click();
await p.getByLabel("Vorname", { exact: true }).fill("Erika");
await p.getByLabel("Nachname", { exact: true }).fill("Muster");
await p.getByLabel("E-Mail", { exact: true }).fill("erika@musterbau.de");
await p.getByRole("button", { name: "Kontakt erstellen" }).click();
await p.getByText("Erika Muster").first().waitFor();
ok("Kontakt in Firma angelegt");

await p.getByPlaceholder("Notiz schreiben …").fill("Erstgespräch sehr positiv");
await p.getByRole("button", { name: "Notiz hinzufügen" }).click();
await p.getByText("Erstgespräch sehr positiv").waitFor();
ok("Notiz in Timeline");
await p.keyboard.press("Escape");

await p.getByRole("tab", { name: "Pipeline" }).click();
await p.getByRole("button", { name: "Deal", exact: true }).click();
await p.getByLabel("Titel", { exact: true }).fill("Neue Website");
await p.getByLabel("Wert (netto)", { exact: true }).fill("4.200");
await p.getByLabel("Firma", { exact: true }).selectOption({ label: "Musterbau GmbH" });
await p.getByRole("button", { name: "Deal erstellen" }).click();
const card = p.locator("[data-deal]", { hasText: "Neue Website" });
await card.waitFor();
ok("Deal angelegt");

// Drag & Drop nach „Gewonnen“
const from = await card.boundingBox();
const col = await p.locator('[data-stage="gewonnen"]').boundingBox();
await p.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
await p.mouse.down();
for (let i = 1; i <= 20; i++) await p.mouse.move(from.x + from.width / 2 + ((col.x + col.width / 2 - from.x - from.width / 2) * i) / 20, from.y + 20 + i, { steps: 2 });
await p.waitForTimeout(200);
await p.mouse.up();
await p.locator('[data-stage="gewonnen"] [data-deal]', { hasText: "Neue Website" }).waitFor({ timeout: 5000 });
await p.screenshot({ path: `${SHOTS}/crm-01-pipeline-won.png` });
await p.waitForTimeout(800);
const deal = await p.evaluate(async (g) => (await (await fetch(`/api/guilds/${g}/deals`)).json())[0], gid);
deal.stage === "gewonnen" && deal.won_at ? ok("Deal per Drag & Drop gewonnen (gespeichert)") : fail("Deal nicht gewonnen: " + deal.stage);
const ds = await p.evaluate(async (g) => (await fetch(`/api/guilds/${g}/deals/summary`)).json(), gid);
ds.wonThisMonthCents === 420000 ? ok("Deals-Summary: gewonnen 4.200 €") : fail("Deals-Summary falsch " + JSON.stringify(ds));

// --- Angebot aus dem Deal
await p.locator("[data-deal]", { hasText: "Neue Website" }).click();
await p.getByRole("button", { name: "Angebot erstellen" }).click();
await p.getByRole("dialog", { name: "Dokument" }).waitFor();
await p.getByLabel("Firma", { exact: true }).waitFor();
const firma = await p.getByLabel("Firma", { exact: true }).inputValue();
firma === "Musterbau GmbH" ? ok("Angebot mit vorausgewähltem Kunden") : fail("Kunde nicht vorausgewählt: " + firma);
await p.getByLabel("Bezeichnung", { exact: true }).first().fill("Webdesign & Umsetzung");
await p.getByLabel("Menge", { exact: true }).first().fill("10");
await p.getByLabel("Einzelpreis", { exact: true }).first().fill("420");
await p.getByLabel("Einzelpreis", { exact: true }).first().blur();
await p.getByText("4.998,00 €").first().waitFor();
ok("Live-Summe 4.998,00 € (10 × 420 € + 19 %)");
await p.getByRole("button", { name: "Finalisieren" }).click();
await p.getByRole("button", { name: "Finalisieren" }).last().click();
await p.getByRole("heading", { name: /Angebot AN-\d{4}-0001/ }).waitFor();
ok("Angebot finalisiert (AN-…-0001)");
await p.getByRole("button", { name: "In Rechnung umwandeln" }).click();
await p.getByRole("heading", { name: /^Rechnung\s*$/ }).waitFor();
ok("In Rechnungsentwurf umgewandelt");
await p.screenshot({ path: `${SHOTS}/crm-02-invoice-editor.png` });
await p.getByRole("button", { name: "Finalisieren" }).click();
await p.getByRole("button", { name: "Finalisieren" }).last().click();
const h = p.getByRole("heading", { name: /Rechnung RE-\d{4}-0001/ });
await h.waitFor();
ok("Rechnung finalisiert: " + (await h.textContent()).trim());
await p.getByRole("button", { name: "Als bezahlt markieren" }).click();
await p.getByText("Bezahlt am").waitFor();
ok("Als bezahlt markiert");
await p.screenshot({ path: `${SHOTS}/crm-03-invoice-paid.png` });
await p.getByLabel("Zurück", { exact: true }).click();

const s = await p.evaluate(async (g) => (await fetch(`/api/guilds/${g}/invoices/summary`)).json(), gid);
s.revenueThisMonthCents === 420000 && s.outstandingCents === 0 && s.monthly.length === 12 ? ok("Invoice-Summary stimmt (Umsatz 4.200 € netto)") : fail("Summary falsch " + JSON.stringify(s));
await p.getByRole("tab", { name: /Rechnungen/ }).click();
await p.locator("tbody tr", { hasText: "Bezahlt" }).first().waitFor();
ok("Rechnung in der Übersicht als bezahlt");
await p.getByRole("tab", { name: "Einstellungen" }).click();
await p.getByLabel("Firmenname", { exact: true }).waitFor();
ok("Einstellungen (Firmenprofil) sichtbar");
await p.screenshot({ path: `${SHOTS}/crm-04-invoices.png` });
await browser.close();
console.log(process.exitCode ? "CRM-E2E mit Fehlern" : "CRM-E2E grün");
