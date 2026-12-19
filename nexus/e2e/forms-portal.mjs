// E2E Formulare & Kundenportal: node e2e/forms-portal.mjs [baseUrl] [screenshotDir]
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
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: "Europe/Berlin", permissions: ["clipboard-read", "clipboard-write"] });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));

await page.goto(BASE);
await page.getByText("Registrieren").click();
const inputs = page.locator("form input");
await inputs.nth(0).fill("fp" + rnd);
await inputs.nth(1).fill("Frieda");
await inputs.nth(2).fill("passwort123");
await page.getByRole("button", { name: "Weiter" }).click();
await page.getByTitle("Server hinzufügen").click();
await page.locator("input").last().fill("Portal " + rnd);
await page.getByRole("button", { name: "Erstellen" }).click();
await page.getByText("Willkommen in #allgemein!").waitFor();
const api = (path, method = "GET", body) => page.evaluate(async ([p, m, b]) => {
  const r = await fetch(p, { method: m, headers: b ? { "content-type": "application/json" } : {}, body: b ? JSON.stringify(b) : undefined });
  return { status: r.status, json: await r.json().catch(() => null) };
}, [path, method, body]);
const gid = (await api("/api/guilds")).json[0].id;
ok("Server erstellt");

// CRM-Daten per API: Kontakt + finalisiertes Angebot
const contact = (await api(`/api/guilds/${gid}/contacts`, "POST", { first_name: "Karla", last_name: "Kundin", email: `karla${rnd}@kunde.de` })).json;
const q = (await api(`/api/guilds/${gid}/documents`, "POST", { kind: "quote", contact_id: contact.id, recipient: { name: "Karla Kundin", street: "Weg 1", zip: "10115", city: "Berlin" }, subject: "Website-Relaunch", items: [{ title: "Konzept", quantity: 2, unit: "Std.", unit_price_cents: 12000, tax_rate: 19 }] })).json;
if ((await api(`/api/guilds/${gid}/documents/${q.id}/finalize`, "POST", {})).status !== 200) fail("Angebot finalisieren");
ok("Kontakt + Angebot angelegt");

// --- Formular per UI anlegen
await page.goto(`${BASE}/#/${gid}/hub:forms`);
await page.reload();
await page.getByText("Noch kein Formular").waitFor();
await page.screenshot({ path: `${SHOTS}/fp-01-leer.png` });
await page.getByRole("button", { name: /Kontaktanfrage/ }).first().click();
await page.getByLabel(/^Name/).first().waitFor();
await page.screenshot({ path: `${SHOTS}/fp-02-builder.png` });
await page.getByLabel(/^Name/).first().fill("Kontakt " + rnd);
await page.getByRole("button", { name: "Formular anlegen" }).click();
await page.getByText("Kontakt " + rnd).first().waitFor();
ok("Formular per UI angelegt");

const forms = (await api(`/api/guilds/${gid}/forms`)).json;
const form = forms.find((f) => f.name === "Kontakt " + rnd);
if (!form) fail("Formular nicht in API");
await api(`/api/guilds/${gid}/forms/${form.id}`, "PATCH", { min_seconds: 0 });
await page.screenshot({ path: `${SHOTS}/fp-03-liste.png` });

// Link kopieren
await page.getByRole("button", { name: /Link kopieren/ }).first().click();
const clip = await page.evaluate(() => navigator.clipboard.readText());
if (!clip.includes(form.path ?? `/f/${form.slug}`)) fail("Zwischenablage enthält Link nicht: " + clip);
ok("Link kopiert: " + clip.replace(/^https?:\/\/[^/]+/, ""));

// --- Öffentlich absenden (frischer Kontext, ohne Login)
const pub = await browser.newContext({ viewport: { width: 420, height: 800 }, locale: "de-DE" });
const pp = await pub.newPage();
pp.on("pageerror", (e) => console.log("PUB PAGEERROR", e.message));
const pubErrors = [];
pp.on("console", (m) => { if (m.type() === "error") pubErrors.push(m.text()); });
await pp.goto(BASE + (form.path ?? `/f/${form.slug}`));
await pp.screenshot({ path: `${SHOTS}/fp-04-public-form.png` });
const fields = pp.locator("form input:not([type=hidden]):visible, form textarea:visible");
const n = await fields.count();
for (let i = 0; i < n; i++) {
  const el = fields.nth(i);
  const type = await el.getAttribute("type");
  const name = (await el.getAttribute("name")) ?? "";
  if (name === "website_url" || type === "checkbox") continue;
  await el.fill(type === "email" ? "besucher@example.com" : type === "tel" ? "+49 30 1234567" : "Testeintrag " + rnd);
}
await pp.getByRole("button", { name: "Absenden" }).click();
await pp.getByText(/Vielen Dank|Danke/).first().waitFor();
await pp.screenshot({ path: `${SHOTS}/fp-05-public-danke.png` });
ok("Öffentliches Formular abgesendet");

// Antworten in der App
await page.getByRole("button", { name: /Antworten/ }).first().click();
await page.getByText(/Testeintrag/).first().waitFor();
await page.screenshot({ path: `${SHOTS}/fp-06-antworten.png` });
ok("Antwort erscheint in der App");
await page.keyboard.press("Escape");
const leads = (await api(`/api/guilds/${gid}/contacts`)).json;
if (!JSON.stringify(leads).includes("besucher@example.com")) fail("Lead-Kontakt nicht im CRM");
ok("Kontakt im CRM angelegt");

// --- Portal: Zugang + Link per UI
await page.getByRole("tab", { name: "Kundenportal" }).click();
await page.getByRole("button", { name: /Zugang anlegen/ }).first().click();
await page.getByPlaceholder("Kunde suchen …").fill("Karla");
await page.getByText("Karla Kundin").first().click();
await page.screenshot({ path: `${SHOTS}/fp-07-zugang.png` });
await page.getByTestId("create-link").click();
const access = (await api(`/api/guilds/${gid}/portal/customers`)).json.find((a) => /Karla/.test(a.label));
if (!access) fail("Zugang fehlt");
await page.getByText(/nur einmal angezeigt/).waitFor();
await page.screenshot({ path: `${SHOTS}/fp-08-link.png` });
await page.getByRole("button", { name: /Kopieren/ }).first().click();
const portalLink = await page.evaluate(() => navigator.clipboard.readText());
if (!/\/portal\/[A-Za-z0-9_-]{40,}/.test(portalLink)) fail("Portal-Link nicht kopiert: " + portalLink.slice(0, 40));
ok("Portal-Link erzeugt und kopiert");

// --- Kundenportal als Kunde
const cust = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "de-DE" });
const cp = await cust.newPage();
cp.on("pageerror", (e) => console.log("PORTAL PAGEERROR", e.message));
const path = new URL(portalLink).pathname;
await cp.goto(BASE + path);
await cp.screenshot({ path: `${SHOTS}/fp-09-portal-enter.png` });
await cp.getByRole("button", { name: /Portal öffnen/ }).click();
await cp.getByText("Website-Relaunch").first().waitFor();
await cp.screenshot({ path: `${SHOTS}/fp-10-portal.png` });
ok("Portal per Magic-Link geöffnet");
// zweiter Aufruf desselben Links: unbrauchbar
const again = await (await browser.newContext()).newPage();
await again.goto(BASE + path);
await again.getByRole("button", { name: /Portal öffnen/ }).click().catch(() => {});
if (await again.getByText("Website-Relaunch").count()) fail("Link ließ sich zweimal einlösen");
ok("Link ist einmalig");

await cp.getByText("Website-Relaunch").first().click();
await cp.getByRole("button", { name: "Angebot annehmen" }).click();
await cp.getByLabel(/Dein Name/).fill("Karla Kundin");
await cp.screenshot({ path: `${SHOTS}/fp-11-portal-annehmen.png` });
await cp.getByRole("button", { name: "Verbindlich annehmen" }).click();
await cp.getByText(/Du hast das Angebot angenommen/).waitFor();
ok("Angebot im Portal angenommen");
const st = (await api(`/api/guilds/${gid}/documents/${q.id}`)).json.status;
if (st !== "accepted") fail("CRM-Status " + st);
ok("CRM-Status = accepted");

// PDF
const pdfRes = await cp.evaluate(async (id) => { const r = await fetch(`/portal/api/documents/${id}/pdf`); const b = new Uint8Array(await r.arrayBuffer()); return { s: r.status, ct: r.headers.get("content-type"), head: String.fromCharCode(...b.slice(0, 5)) }; }, q.id);
if (pdfRes.s !== 200 || pdfRes.head !== "%PDF-") fail("PDF " + JSON.stringify(pdfRes));
ok("PDF-Download");

// Nachricht ans Team
await cp.getByRole("tab", { name: /Nachrichten/ }).or(cp.getByText("Nachrichten").first()).first().click();
await cp.getByPlaceholder(/Nachricht an das Team/).fill("Danke, wann geht es los?");
await cp.getByRole("button", { name: "Senden" }).click();
await cp.getByText("Danke, wann geht es los?").first().waitFor();
await cp.screenshot({ path: `${SHOTS}/fp-12-portal-nachricht.png` });
ok("Nachricht gesendet");
const det = JSON.stringify((await api(`/api/guilds/${gid}/portal/customers/${access.id}`)).json);
if (!det.includes("wann geht es los")) fail("Nachricht beim Team nicht sichtbar");
ok("Nachricht beim Team sichtbar");

// Dark / Mobile der App
await page.keyboard.press("Escape");
await page.screenshot({ path: `${SHOTS}/fp-13-portal-tab.png` });
await page.setViewportSize({ width: 390, height: 800 });
await page.getByRole("tab", { name: "Formulare" }).click().catch(() => {});
await page.screenshot({ path: `${SHOTS}/fp-14-mobile.png` });

await browser.close();
console.log("ALLES GRÜN");
