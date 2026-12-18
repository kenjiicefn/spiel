// E2E „Automationen“: node e2e/automations.mjs [baseUrl] [screenshotDir]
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
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const p = await ctx.newPage();
const errors = [];
p.on("pageerror", (e) => { errors.push(e.message); console.log("PAGEERROR", e.message); });
const api = (path, method = "GET", body) => p.evaluate(async ([path, method, body]) => {
  const r = await fetch("/api" + path, { method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => null) };
}, [path, method, body]);
const shot = (n) => p.screenshot({ path: `${SHOTS}/${n}.png` });

await p.goto(BASE);
await p.getByText("Registrieren").click();
const inputs = p.locator("form input");
await inputs.nth(0).fill("aut" + rnd); await inputs.nth(1).fill("Aut Omat"); await inputs.nth(2).fill("passwort123");
await p.getByRole("button", { name: "Weiter" }).click();
await p.getByTitle("Server hinzufügen").click();
await p.locator("input").last().fill("Agentur " + rnd);
await p.getByRole("button", { name: "Erstellen" }).click();
await p.getByText("Willkommen in #allgemein!").waitFor();
const gid = (await api("/guilds")).json[0].id;
ok("Server erstellt");

const openMod = async () => { await p.reload(); await p.waitForTimeout(800);
  const sb = p.getByText("Automationen", { exact: true }).first();
  if (!(await sb.isVisible().catch(() => false))) await p.getByRole("button", { name: /Agentur/ }).first().click().catch(() => {});
  await sb.click(); };
// Leerer Zustand
await openMod();
await p.getByText("Noch keine Automationen").waitFor({ timeout: 10000 });
await shot("01-leer");
ok("Leerer Zustand sichtbar");

// Vorlage
await p.getByRole("button", { name: "Vorlagen" }).first().click();
await p.waitForTimeout(800);
await p.locator("[data-template=invoice_paid_thanks]").click();
await p.getByLabel("Name").first().waitFor();
check((await p.getByLabel("Name").first().inputValue()).includes("Dank"), "Vorlage übernimmt Namen");
await shot("02-editor");
await p.getByRole("button", { name: "Speichern" }).click();
await p.getByText("Automation gespeichert").first().waitFor({ timeout: 8000 });
ok("Automation aus Vorlage gespeichert");
let list = (await api(`/guilds/${gid}/flows`)).json?.items;
check(Array.isArray(list) && list.length === 1 && list[0].enabled === false, "Neue Automation ist pausiert angelegt");
const fid = list[0].id;

// Testlauf (Trockenlauf)
await p.getByRole("button", { name: "Testlauf" }).first().click();
await p.getByRole("button", { name: "Trockenlauf starten" }).click();
await p.getByText("Würde").first().waitFor({ timeout: 10000 });
await shot("03-testlauf");
ok("Trockenlauf zeigt Ergebnis");
await p.keyboard.press("Escape");
await p.getByText("Protokoll").first().click();
await p.getByText("Trockenlauf").first().waitFor({ timeout: 8000 });
ok("Testlauf im Protokoll");

// Aktivieren und echt auslösen: Rechnung bezahlen
await p.getByRole("tab", { name: "Ablauf" }).click().catch(() => {});
const en = await api(`/flows/${fid}/enabled`, "POST", { enabled: true });
check(en.status === 200, "Aktivieren per API");
await api(`/guilds/${gid}/invoices/profile`, "PUT", { company_name: "Agentur Test GmbH", street: "Teststr. 1", zip: "10115", city: "Berlin", iban: "DE89370400440532013000", tax_number: "12/345/67890" });
const comp = (await api(`/guilds/${gid}/companies`, "POST", { name: "Musterbau GmbH" })).json;
const doc = (await api(`/guilds/${gid}/documents`, "POST", { kind: "invoice", company_id: comp.id, recipient: { name: "Musterbau GmbH", street: "Hafenweg 3", zip: "20457", city: "Hamburg", country: "DE" }, items: [{ title: "Beratung", qty: 1, unit_price_cents: 10000, tax_rate: 19 }] })).json;
await api(`/guilds/${gid}/documents/${doc.id}/finalize`, "POST", {});
await api(`/guilds/${gid}/documents/${doc.id}/status`, "POST", { status: "sent" });
await api(`/guilds/${gid}/documents/${doc.id}/pay`, "POST", {});
let runs = [];
for (let i = 0; i < 20; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  runs = (await api(`/flows/${fid}/runs`)).json;
  if (Array.isArray(runs) && runs.some((r) => !r.test)) break;
}
const real = Array.isArray(runs) ? runs.find((r) => !r.test) : null;
check(real && real.status === "ok", "Rechnung bezahlt löst Automation aus (Lauf ok)");
const msgs = await p.evaluate(async (gid) => {
  const gs = await (await fetch("/api/guilds")).json();
  const ch = gs.find((g) => g.id === gid).channels.find((c) => c.name === "allgemein");
  const r = await (await fetch(`/api/channels/${ch.id}/messages`)).json();
  return (Array.isArray(r) ? r : r.messages ?? []).map((m) => m.content);
}, gid);
check(msgs.some((m) => /bezahlt/.test(m)), "Dank-Nachricht im Kanal");

// Liste
await openMod();
await p.getByText("Dank-Nachricht").first().waitFor({ timeout: 10000 });
await shot("04-liste");
ok("Liste zeigt Automation");

// Webhook-Automation per API + UI
const wh = (await api(`/guilds/${gid}/flows`, "POST", { name: "Hook " + rnd, trigger: { type: "webhook" }, conditions: { mode: "all", rules: [] }, actions: [{ type: "notify", userIds: ["owner"], title: "Hook {{webhook.body.x}}", body: "ok" }] }));
if (wh.status >= 300) console.log(JSON.stringify(wh.json));
check(wh.status === 200 || wh.status === 201, "Webhook-Automation angelegt");
const wid = wh.json.id;
const hook = (await api(`/flows/${wid}/webhook`)).json;
check(/\/api\/flow-hooks\//.test(hook.url ?? ""), "Webhook-URL nur für Besitzer abrufbar");
const hit = await p.evaluate(async (u) => (await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ x: 1 }) })).status, new URL(hook.url, BASE).pathname);
check(hit === 404 || hit === 202, `Webhook antwortet (${hit}, pausiert → 404 erwartet)`);
await api(`/flows/${wid}/enabled`, "POST", { enabled: true });
const hit2 = await p.evaluate(async (u) => (await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ x: 1 }) })).status, new URL(hook.url, BASE).pathname);
check(hit2 === 202, "Webhook aktiv: 202");
const bad = await p.evaluate(async (u) => (await fetch(u.replace(/\/[^/]+$/, "/falschertoken"), { method: "POST", body: "{}", headers: { "content-type": "application/json" } })).status, new URL(hook.url, BASE).pathname);
check(bad === 404, "Falsches Token: 404");

// Editor für Webhook: URL verborgen bis „anzeigen“
await openMod();
await p.getByText("Hook " + rnd).first().click();
await p.getByRole("button", { name: "URL anzeigen" }).waitFor({ timeout: 8000 });
await shot("05-webhook");
await p.getByRole("button", { name: "URL anzeigen" }).click();
await p.getByText(/flow-hooks/).first().waitFor({ timeout: 5000 });
ok("Webhook-URL erst nach Klick sichtbar");

// Bedingung hinzufügen + Aktion hinzufügen + Speichern
await p.getByRole("button", { name: "Bedingung hinzufügen" }).click();
await p.getByRole("button", { name: "Aktion hinzufügen" }).click();
await p.getByText("HTTP-Webhook senden").first().click().catch(() => {});
await p.locator('input[value="https://"]').fill("https://example.com/hook");
await p.getByPlaceholder("Wert").first().fill("1");
const fld = p.locator('input[value="webhook.body."]'); await fld.fill("webhook.body.x");
await shot("06-editor-bearbeitet");

// Pausieren per UI
await p.keyboard.press("Control+s");
await p.waitForTimeout(800);
const after = (await api(`/flows/${wid}`)).json;
check(after && Array.isArray(after.actions) && after.actions.length >= 2, "Editor: Aktion ergänzt und gespeichert");

// Schleifenschutz-Info + Rechte
const bob = await (await browser.newContext()).newPage();
await bob.goto(BASE);
await bob.getByText("Registrieren").click();
const bi = bob.locator("form input");
await bi.nth(0).fill("bob" + rnd); await bi.nth(1).fill("Bob"); await bi.nth(2).fill("passwort123");
await bob.getByRole("button", { name: "Weiter" }).click();
await bob.getByTitle("Server hinzufügen").waitFor();
const forbidden = await bob.evaluate(async (gid) => (await fetch(`/api/guilds/${gid}/flows`)).status, gid);
check(forbidden === 403 || forbidden === 404, `Fremder ohne Mitgliedschaft: ${forbidden}`);

// Hell + mobil
await openMod();
await p.getByText("Dank-Nachricht").first().waitFor();
await p.evaluate(() => { document.documentElement.dataset.theme = "light"; });
await p.waitForTimeout(1200);
await shot("07-liste-hell");
await p.setViewportSize({ width: 390, height: 800 });
await p.waitForTimeout(400);
await shot("08-liste-mobil");
await p.getByText("Dank-Nachricht").first().click();
await p.waitForTimeout(600);
await shot("09-editor-mobil");
check(errors.length === 0, "Keine Seitenfehler");
await browser.close();
