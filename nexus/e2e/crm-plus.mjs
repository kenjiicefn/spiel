// E2E „Kunden & Rechnungen plus“: node e2e/crm-plus.mjs [baseUrl] [screenshotDir]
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
const check = (c, m) => (c ? ok(m) : fail(m));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1700, height: 1000 } });
const p = await ctx.newPage();
p.on("pageerror", (e) => { console.log("PAGEERROR", e.message); process.exitCode = 1; });

await p.goto(BASE);
await p.getByText("Registrieren").click();
const inputs = p.locator("form input");
await inputs.nth(0).fill("plus" + rnd);
await inputs.nth(1).fill("Paula Plus");
await inputs.nth(2).fill("passwort123");
await p.getByRole("button", { name: "Weiter" }).click();
await p.getByTitle("Server hinzufügen").click();
await p.locator("input").last().fill("Plus " + rnd);
await p.getByRole("button", { name: "Erstellen" }).click();
await p.getByText("Willkommen in #allgemein!").waitFor();
const gid = await p.evaluate(async () => (await (await fetch("/api/guilds")).json())[0].id);
ok("Server erstellt");
const api = (path, method = "GET", body) => p.evaluate(async ([g, path, method, body]) => {
  const r = await fetch(`/api/guilds/${g}/${path}`, { method, headers: { "content-type": "application/json" }, body: method === "GET" ? undefined : JSON.stringify(body ?? {}) });
  const t = await r.text(); try { return { s: r.status, j: JSON.parse(t) }; } catch { return { s: r.status, j: t }; }
}, [gid, path, method, body]);

await api("invoices/profile", "PUT", { company_name: "Plus GmbH", street: "Teststr. 1", zip: "10115", city: "Berlin", iban: "DE89370400440532013000", bic: "COBADEFFXXX", tax_number: "12/345/67890", vat_id: "DE123456789", email: "info@plus.de" });
const comp = (await api("companies", "POST", { name: "Musterbau GmbH", street: "Hafenweg 3", zip: "20457", city: "Hamburg", vat_id: "DE811111111" })).j;
const prod = await api("products", "POST", { name: "Webdesign Std.", unit: "Std.", unit_price_cents: 9500, tax_rate: 19, sku: "WD-1" });
check(prod.s < 300, "Katalogprodukt per API angelegt");

// --- CRM: Pipelines, Prognose, Vorlagen, Aufgaben
await p.getByText("Kunden & Deals", { exact: true }).first().click();
await p.getByRole("tab", { name: "Vorlagen" }).click();
await p.getByText("Zahlungserinnerung").first().waitFor();
ok("Vorlagen (Standardset) sichtbar");
await p.screenshot({ path: `${SHOTS}/plus-01-templates.png` });
await p.getByRole("tab", { name: "Aufgaben" }).click();
await p.getByRole("tab", { name: "Pipeline" }).click();
const pl = (await api("pipelines")).j;
check(Array.isArray(pl) && pl.length >= 1, "Standard-Pipeline vorhanden");
const np = await api("pipelines", "POST", { name: "Partner", stages: [{ key: "neu", label: "Neu", probability: 10 }, { key: "pitch", label: "Pitch", probability: 50 }] });
check(np.s < 300, "Zweite Pipeline angelegt");
const deal = await api("deals", "POST", { title: "Partnerdeal", value_cents: 100000, pipeline_id: np.j.id, stage: "pitch", company_id: comp.id });
check(deal.s < 300, "Deal in zweiter Pipeline");
const fc = await api("deals/forecast");
check(fc.s === 200, "Prognose-Endpunkt");
await p.reload();
await p.getByText("Kunden & Deals", { exact: true }).first().click();
await p.getByRole("button", { name: /Prognose/ }).first().click().catch(() => {});
await p.waitForTimeout(600);
await p.screenshot({ path: `${SHOTS}/plus-02-pipeline-forecast.png` });
await p.getByRole("tab", { name: "Firmen" }).click();
await p.getByText("Musterbau GmbH").first().click();
await p.getByRole("button", { name: "Mit Vorlage mailen" }).first().waitFor();
ok("Detail: Mit Vorlage mailen");
await p.screenshot({ path: `${SHOTS}/plus-03-company-detail.png` });
await p.keyboard.press("Escape");

// --- Dokumente per API: Kette AN → AB → RE, Gutschrift, Mahnung
const mk = async (kind, extra = {}) => (await api("documents", "POST", { kind, company_id: comp.id, items: [{ title: "Webdesign", quantity: 10, unit: "Std.", unit_price_cents: 9500, tax_rate: 19 }], ...extra })).j;
const q = await mk("quote");
const qf = (await api(`documents/${q.id}/finalize`, "POST")).j;
check(/^AN-/.test(qf.number), "Angebot finalisiert " + qf.number);
const ab = (await api(`documents/${q.id}/convert`, "POST", { target: "order_confirmation" })).j;
const abf = (await api(`documents/${ab.id}/finalize`, "POST")).j;
check(/^AB-/.test(abf.number) && abf.items.length === 1, "Auftragsbestätigung " + abf.number + " mit Positionen");
const re = (await api(`documents/${ab.id}/convert`, "POST", { target: "invoice" })).j;
await api(`documents/${re.id}`, "PATCH", { due_date: "2026-01-10", issue_date: "2025-12-27", buyer_reference: "04011000-1234512345-35" });
const ref = (await api(`documents/${re.id}/finalize`, "POST")).j;
check(/^RE-/.test(ref.number) && ref.gross_cents === 113050, "Rechnung " + ref.number + " (1.130,50 €)");
const xr = await api(`documents/${re.id}/xrechnung`);
check(xr.s === 200 && xr.j.xml.includes("<ubl:Invoice") && Array.isArray(xr.j.issues), "XRechnung-XML mit Prüfhinweisen");
const od = (await api("dunning/overdue")).j;
check(od.documents.some((d) => d.id === re.id), "Rechnung in Mahnübersicht");
const cn = (await api(`documents/${re.id}/credit-note`, "POST", { lines: [{ position: 0, quantity: 2 }] })).j;
const cnf = (await api(`documents/${cn.id}/finalize`, "POST")).j;
check(/^GS-/.test(cnf.number) && cnf.gross_cents === -22610, "Teilgutschrift " + cnf.number + " (−226,10 €)");
const rec = await api("recurring", "POST", { name: "Wartung", company_id: comp.id, subject: "Wartung {{monat}}", interval_unit: "month", interval_count: 1, start_date: "2026-10-01", items: [{ title: "Wartung {{monat}}", quantity: 1, unit: "Pauschal", unit_price_cents: 5000, tax_rate: 19 }] });
check(rec.s < 300, "Wiederkehrende Rechnung angelegt");

// --- UI Rechnungen
await p.reload();
await p.getByText("Angebote & Rechnungen", { exact: true }).first().click();
await p.getByRole("tab", { name: /Rechnungen/ }).click();
await p.locator("tbody tr", { hasText: ref.number }).first().waitFor();
await p.screenshot({ path: `${SHOTS}/plus-04-invoices.png` });
await p.getByRole("tab", { name: /Angebote & AB/ }).click();
await p.locator("tbody tr", { hasText: abf.number }).first().waitFor();
ok("Angebote & AB gemeinsam gelistet");
await p.getByRole("tab", { name: /Rechnungen/ }).click();
await p.locator("tbody tr", { hasText: ref.number }).filter({ hasNotText: "Gutschrift" }).first().click();
await p.getByRole("button", { name: "Mahnung erstellen" }).waitFor({ timeout: 8000 }).catch(async (e) => { await p.screenshot({ path: `${SHOTS}/debug.png` }); throw e; });
await p.getByRole("button", { name: "XRechnung" }).click();
await p.getByText("Export-Hilfe", { exact: false }).first().waitFor();
ok("XRechnung-Dialog mit Export-Hilfe-Hinweis");
await p.screenshot({ path: `${SHOTS}/plus-05-xrechnung.png` });
await p.keyboard.press("Escape");
await p.getByRole("button", { name: "Mahnung erstellen" }).click();
await p.getByLabel("Betreff").waitFor();
ok("Mahnung mit Vorlagentext erzeugt");
await p.screenshot({ path: `${SHOTS}/plus-06-dunning.png` });
await p.keyboard.press("Escape");
await p.keyboard.press("Escape");
await p.getByLabel("Zurück", { exact: true }).click().catch(() => {});

for (const [tab, wait, shot] of [["Mahnwesen", /Rechnung|Alles im grünen/, "07-dunning-tab"], ["Wiederkehrend", "Wartung", "08-recurring"], ["Katalog", "Webdesign Std.", "09-catalog"], ["Auswertung", "Umsatzsteuer-Auswertung", "10-reports"], ["Einstellungen", "Nummernkreise", "11-settings"]]) {
  await p.getByRole("tab", { name: new RegExp(tab) }).click();
  await p.getByText(wait).first().waitFor();
  ok(`Tab ${tab}`);
  await p.screenshot({ path: `${SHOTS}/plus-${shot}.png`, fullPage: false });
}

// Neue Rechnung: Katalog-Auswahl
await p.getByRole("tab", { name: /Rechnungen/ }).click();
await p.getByRole("button", { name: "Rechnung erstellen" }).click();
await p.getByLabel("Aus Katalog wählen").first().click();
await p.getByRole("option", { name: /Webdesign Std\./ }).click();
await p.waitForTimeout(400);
const price = await p.getByLabel("Einzelpreis").first().inputValue();
check(price.startsWith("95,00"), "Katalogprodukt übernimmt Preis (" + price + ")");
await p.screenshot({ path: `${SHOTS}/plus-12-editor.png` });
await p.getByLabel("Zurück", { exact: true }).click();
await p.getByRole("button", { name: "Speichern", exact: true }).click({ timeout: 3000 }).catch(() => {});

// Auswertung per API
const vat = (await api(`reports/vat?from=2026-01-01&to=2026-12-31`)).j;
check(vat.rows?.length >= 1 && vat.hint.includes("keine Steuerberatung"), "USt-Auswertung mit Hinweis");
const dv = (await api(`reports/datev?from=2026-01-01&to=2026-12-31`)).j;
if (!dv.preview) console.log(JSON.stringify(dv).slice(0, 300));
check(dv.preview?.includes('"EXTF"') && dv.hints[0].includes("Export-Hilfe"), "DATEV-Export als Export-Hilfe");
const dup = (await api("crm/duplicates/check", "POST", { kind: "company", name: "Musterbau GmbH" })).j;
check(JSON.stringify(dup).length > 5, "Duplikatprüfung antwortet");

// Light + Mobil
await p.evaluate(() => { document.documentElement.dataset.theme = "light"; });
await p.getByRole("tab", { name: /Auswertung/ }).click();
await p.screenshot({ path: `${SHOTS}/plus-13-light-reports.png` });
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(500);
await p.screenshot({ path: `${SHOTS}/plus-14-mobile-reports.png` });
await p.getByRole("tab", { name: /Mahnwesen/ }).click();
await p.screenshot({ path: `${SHOTS}/plus-15-mobile-dunning.png` });
await browser.close();
console.log(process.exitCode ? "CRM-Plus-E2E mit Fehlern" : "CRM-Plus-E2E grün");
