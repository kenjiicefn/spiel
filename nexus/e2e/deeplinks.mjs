// Deep-Links: node e2e/deeplinks.mjs [baseUrl] [screenshotDir]
// Treffer der globalen Suche und Benachrichtigungen öffnen die konkrete Entität (Aufgabe, Termin, Kunde, Rechnung, Wiki-Seite, Datei,
// Datenbankzeile, Nachricht) – im laufenden Betrieb, über die URL (Kaltstart) und über #nx-notification=<id> (Push-Klick).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:5550";
const SHOTS = process.argv[3] ?? "./e2e-shots/deeplinks";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0;
const check = (cond, msg) => { if (cond) console.log("✓", msg); else { console.error("✗", msg); failed++; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function client() {
  let cookie = "";
  const call = async (path, opts = {}) => {
    const r = await fetch(BASE + "/api" + path, {
      method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
      headers: { ...(opts.body !== undefined ? { "content-type": "application/json" } : {}), ...(cookie ? { cookie } : {}) },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const sc = r.headers.getSetCookie?.() ?? [];
    if (sc.length) cookie = sc.map((c) => c.split(";")[0]).join("; ");
    return { status: r.status, json: await r.json().catch(() => null) };
  };
  return { call, get cookie() { return cookie; } };
}
async function newUser(name) {
  const c = client();
  const r = await c.call("/auth/register", { body: { username: name, password: "passwort123", displayName: name[0].toUpperCase() + name.slice(1, 5) } });
  if (r.status >= 300) throw new Error("Registrierung fehlgeschlagen: " + JSON.stringify(r.json));
  c.id = r.json.id ?? r.json.user?.id;
  return c;
}

console.log("— Vorbereitung (API) —");
const A = await newUser("anna" + rnd), B = await newUser("ben" + rnd);
const gid = (await A.call("/guilds", { body: { name: "Deeplinks " + rnd, template: "business" } })).json.id;
const gl = await A.call("/guilds"); if (!Array.isArray(gl.json)) throw new Error("Server-Liste: " + gl.status + " " + JSON.stringify(gl.json));
const g = gl.json.find((x) => x.id === gid);
const general = g.channels.find((c) => c.name === "allgemein").id;
const inv = (await A.call(`/guilds/${gid}/invites`, { body: {} })).json.code;
await B.call(`/invites/${inv}`, { body: {} });
const aId = A.id ?? (await A.call("/me")).json.id;
const bId = B.id ?? (await B.call("/me")).json.id;
const wikiCh = g.channels.find((c) => c.type === "docs")?.id;
const TERM = "Quittenbaum" + rnd;
const T = {
  task: `${TERM} Aufgabe`, event: `${TERM} Workshop`, company: `${TERM} GmbH`, contact: TERM, deal: `${TERM} Rahmenvertrag`,
  doc: `${TERM} Projekt`, wiki: `Wiki ${TERM}`, row: `${TERM} Zeile`, file: `notiz-${TERM}.txt`, msg: `Planung ${TERM} im Team`,
};
const task = (await A.call(`/guilds/${gid}/tasks`, { body: { title: T.task, description: "Beschreibung" } })).json;
const company = (await A.call(`/guilds/${gid}/companies`, { body: { name: T.company, city: "Hamburg" } })).json;
await A.call(`/guilds/${gid}/contacts`, { body: { first_name: "Clara", last_name: TERM, email: "clara@example.org", company_id: company.id } });
await A.call(`/guilds/${gid}/deals`, { body: { title: T.deal, value_cents: 1250000, company_id: company.id } });
const doc = (await A.call(`/guilds/${gid}/documents`, { body: { kind: "invoice", subject: T.doc, company_id: company.id, items: [{ title: "Beratung", quantity: 1, unit_price_cents: 10000, tax_rate: 19 }] } })).json;
const now = Date.now();
const ev = (await A.call(`/guilds/${gid}/events`, { body: { title: T.event, start: new Date(now + 86400000 * 9).toISOString(), end: new Date(now + 86400000 * 9 + 3600000).toISOString() } })).json;
const wikiDoc = (await A.call(`/channels/${wikiCh}/docs`, { body: { title: T.wiki, content: `Seite über den ${TERM}.` } })).json;
await A.call(`/channels/${wikiCh}/docs`, { body: { title: "Erste andere Seite " + rnd, content: "Anderes" } });
const dbCh = (await A.call(`/guilds/${gid}/channels`, { body: { name: "deeplink-db", type: "database" } })).json.id;
const pubTbl = (await A.call(`/channels/${dbCh}/table`)).json;
let tblCh = null;
const row = (await A.call(`/tables/${pubTbl.id}/rows`, { body: { title: T.row, note: "relevant" } })).json;
{
  const body = `Dateiinhalt über den ${TERM}`;
  const up = (await A.call("/uploads", { body: { name: T.file, size: Buffer.byteLength(body), mime: "text/plain", guildId: gid, folder: "/Verträge" } })).json;
  await fetch(`${BASE}/api/uploads/${up.id}?offset=0`, { method: "PUT", headers: { "content-type": "application/octet-stream", cookie: A.cookie }, body });
}
const msg = (await A.call(`/channels/${general}/messages`, { body: { content: T.msg } })).json;
for (let k = 0; k < 25; k++) await A.call(`/channels/${general}/messages`, { body: { content: "Füllnachricht " + k } });
await sleep(400);
tblCh = (await A.call(`/guilds/${gid}/search?q=${encodeURIComponent(TERM)}&types=row`)).json.results.find((h) => h.type === "row")?.nav.channelId;
check(!!tblCh, "Datenbankzeile ist über die Suche auffindbar");

// Benachrichtigungen für Anna: Zuweisung (Aufgabe), Einladung (Termin), Erwähnung (Nachricht), Beleg-Link aus dem Test
const tB = (await B.call(`/guilds/${gid}/tasks`, { body: { title: `Zugewiesen ${rnd}`, assignee_id: aId } })).json;
const evB = (await B.call(`/guilds/${gid}/events`, { body: { title: `Einladung ${rnd}`, start: new Date(now + 86400000 * 12).toISOString(), end: new Date(now + 86400000 * 12 + 3600000).toISOString(), attendees: [bId, aId] } })).json;
const mentionMsg = (await B.call(`/channels/${general}/messages`, { body: { content: `Hallo <@${aId}> schau mal ${rnd}` } })).json;
await sleep(800);
const notifs = (await A.call("/notifications?limit=50")).json.items;
const byLink = (k) => notifs.find((n) => n.link?.[k]);
check(!!byLink("taskId"), "Benachrichtigung mit taskId vorhanden");
check(!!byLink("eventId"), "Benachrichtigung mit eventId vorhanden");
check(!!notifs.find((n) => n.link?.messageId), "Benachrichtigung mit messageId vorhanden");

console.log("— Oberfläche —");
const browser = await chromium.launch();
const sess = A.cookie.split(";")[0].split("=");
const mkCtx = async () => { const c = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await c.addCookies([{ name: sess[0].trim(), value: sess.slice(1).join("="), url: BASE }]); return c; };
const ctx = await mkCtx();
const page = await ctx.newPage();
page.on("pageerror", (e) => { console.log("PAGEERROR", e.message); failed++; });
await page.goto(`${BASE}/#/${gid}/${general}`);
await page.getByTestId("notification-bell").waitFor({ timeout: 20000 }); await sleep(800);

/** Steht der Text irgendwo sichtbar (Text oder Eingabewert) – optional nur innerhalb von Dialogen */
const seen = (pg, str, dialogOnly = false) => pg.evaluate(([s, d]) => {
  const roots = d ? [...document.querySelectorAll('[role="dialog"]')] : [document.body];
  return roots.some((r) => (r.innerText ?? "").includes(s) || [...r.querySelectorAll("input,textarea")].some((i) => i.value?.includes(s)));
}, [str, dialogOnly]);
const waitSeen = async (pg, str, dialogOnly, msg, timeout = 8000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (await seen(pg, str, dialogOnly)) { check(true, msg); return true; } await sleep(150); }
  check(false, msg); await pg.screenshot({ path: `${SHOTS}/fail-${msg.replace(/\W+/g, "-").slice(0, 40)}.png` }); return false;
};
const closeAll = async (pg) => { for (let i = 0; i < 3; i++) { await pg.keyboard.press("Escape"); await sleep(150); } };
const hashOf = (pg) => pg.evaluate(() => location.hash);

async function viaSearch(pg, kind, query) {
  await pg.mouse.move(2, 2);
  await pg.keyboard.press("Control+k");
  await pg.getByTestId("command-palette").last().waitFor();
  await sleep(150);
  await pg.keyboard.type(query);
  const opt = pg.locator(`[role="option"][data-kind="${kind}"]`).first();
  await opt.waitFor({ timeout: 8000 });
  await opt.click();
  await sleep(200);
}

// ---- Suche → Entität
await viaSearch(page, "task", TERM);
await waitSeen(page, T.task, true, "Suche → Aufgabe öffnet das TaskSheet");
await page.screenshot({ path: `${SHOTS}/01-suche-aufgabe.png` });
check((await hashOf(page)).includes("hub:tasks"), "URL zeigt das Modul");
await closeAll(page);

await viaSearch(page, "event", TERM);
await waitSeen(page, T.event, true, "Suche → Termin öffnet den Termin-Dialog");
await page.screenshot({ path: `${SHOTS}/02-suche-termin.png` });
await closeAll(page);

await viaSearch(page, "company", TERM);
await waitSeen(page, T.company, true, "Suche → Firma öffnet das Detailblatt");
await closeAll(page);
await viaSearch(page, "contact", TERM);
await waitSeen(page, "clara@example.org", true, "Suche → Kontakt öffnet das Detailblatt");
await closeAll(page);
await viaSearch(page, "deal", TERM);
await waitSeen(page, T.deal, true, "Suche → Deal öffnet das Detailblatt");
await closeAll(page);

await viaSearch(page, "document", TERM);
await waitSeen(page, T.doc, false, "Suche → Beleg öffnet die Rechnung");
await page.screenshot({ path: `${SHOTS}/03-suche-rechnung.png` });
await page.goBack().catch(() => {});
await page.goto(`${BASE}/#/${gid}/${general}`); await sleep(500);

await viaSearch(page, "wiki", TERM);
await waitSeen(page, T.wiki, false, "Suche → Wiki-Seite öffnet genau diese Seite (nicht die erste)");
check(await page.locator("input").evaluateAll((els, t) => els.some((e) => e.value === t), T.wiki) || await seen(page, `Seite über den ${TERM}`), "Wiki-Inhalt der Seite sichtbar");
await page.screenshot({ path: `${SHOTS}/04-suche-wiki.png` });

await viaSearch(page, "file", TERM);
await sleep(1500);
check(await page.locator(`[role="dialog"][aria-label="Vorschau ${T.file}"]`).count() === 1, "Datei-Vorschau (Lightbox) ist offen");
check((await hashOf(page)).length > 0, "Datei: Kanal ausgewählt");
await page.screenshot({ path: `${SHOTS}/05-suche-datei.png` });
await closeAll(page);

await viaSearch(page, "row", TERM);
await waitSeen(page, T.row, true, "Suche → Datenbankzeile öffnet das Zeilenblatt");
await page.screenshot({ path: `${SHOTS}/06-suche-zeile.png` });
await closeAll(page);

await page.goto(`${BASE}/#/${gid}/${wikiCh}`); await sleep(500);
await viaSearch(page, "message", TERM);
await page.waitForFunction((m) => document.body.innerText.includes(m), T.msg, { timeout: 8000 }).catch(() => {});
check(await seen(page, T.msg), "Suche → Nachricht: Kanal geöffnet und zur Nachricht gesprungen");
await page.screenshot({ path: `${SHOTS}/07-suche-nachricht.png` });

// ---- Benachrichtigungen (laufende App)
const openNotif = async (pred) => {
  const fresh = notifs.find(pred);
  await page.getByTestId("notification-bell").click();
  await page.getByTestId("notification-panel").waitFor();
  await sleep(300);
  await page.getByTestId("notification-panel").getByText(fresh.title, { exact: false }).first().click();
  await sleep(300);
  return fresh;
};
await page.goto(`${BASE}/#/${gid}/${general}`); await sleep(600);
await openNotif((n) => n.link?.taskId === tB.id);
await waitSeen(page, `Zugewiesen ${rnd}`, true, "Benachrichtigung (Zuweisung) → TaskSheet der Aufgabe");
await page.screenshot({ path: `${SHOTS}/08-notif-aufgabe.png` });
await closeAll(page);
await openNotif((n) => n.link?.eventId === evB.id);
await waitSeen(page, `Einladung ${rnd}`, true, "Benachrichtigung (Einladung) → Termin-Dialog");
await closeAll(page);
await page.goto(`${BASE}/#/${gid}/${wikiCh}`); await sleep(600);
await openNotif((n) => n.link?.messageId === mentionMsg.id);
await waitSeen(page, `schau mal ${rnd}`, false, "Benachrichtigung (Erwähnung) → springt in den Kanal zur Nachricht");
check((await hashOf(page)).includes(general), "Erwähnung: Kanal #allgemein aktiv");
await page.screenshot({ path: `${SHOTS}/09-notif-nachricht.png` });

// ---- Hash-Änderung in laufender App (z. B. eingefügter Link)
await page.evaluate(([g, d]) => { location.hash = `/${g}/hub:invoices?open=document:${d}`; }, [gid, doc.id]);
await waitSeen(page, T.doc, false, "Link in der Adresszeile (laufende App) → Rechnung");
await sleep(300);

// ---- Kaltstart über URL
for (const [name, hash, str, dialog] of [
  ["Aufgabe", `/${gid}/hub:tasks?open=task:${task.id}`, T.task, true],
  ["Termin", `/${gid}/hub:calendar?open=event:${ev.id}`, T.event, true],
  ["Firma", `/${gid}/hub:crm?open=company:${company.id}`, T.company, true],
  ["Rechnung", `/${gid}/hub:invoices?open=document:${doc.id}`, T.doc, false],
  ["Wiki-Seite", `/${gid}/${wikiCh}?open=wiki:${wikiDoc.id}`, T.wiki, false],
  ["Datenbankzeile", `/${gid}/${tblCh}?open=row:${row.id}`, T.row, true],
]) {
  const p = await (await mkCtx()).newPage();
  p.on("pageerror", (e) => { console.log("PAGEERROR", e.message); failed++; });
  await p.goto(`${BASE}/#${hash}`);
  await waitSeen(p, str, dialog, `Kaltstart per URL → ${name}`, 15000);
  if (name === "Aufgabe") await p.screenshot({ path: `${SHOTS}/10-kaltstart-aufgabe.png` });
  await p.context().close();
}

// ---- Kaltstart aus Push/Systemmeldung: #nx-notification=<id> in frischem Browserkontext
{
  const n = notifs.find((x) => x.link?.taskId === tB.id);
  const p = await (await mkCtx()).newPage();
  await p.goto(`${BASE}/#nx-notification=${n.id}`);
  await waitSeen(p, `Zugewiesen ${rnd}`, true, "Kaltstart per Push-Link (#nx-notification) → TaskSheet", 15000);
  await p.screenshot({ path: `${SHOTS}/11-kaltstart-push.png` });
  await p.context().close();
  const n2 = notifs.find((x) => x.link?.eventId === evB.id);
  const p2 = await (await mkCtx()).newPage();
  await p2.goto(`${BASE}/#nx-notification=${n2.id}`);
  await waitSeen(p2, `Einladung ${rnd}`, true, "Kaltstart per Push-Link → Termin", 15000);
  await p2.context().close();
}

// ---- Fehlerfall: Entität existiert nicht
{
  const p = await (await mkCtx()).newPage();
  await p.goto(`${BASE}/#/${gid}/hub:calendar?open=event:gibtesnicht`);
  await sleep(2500);
  check(await seen(p, "existiert nicht mehr"), "Unbekannter Termin → freundlicher Hinweis statt Absturz");
  await p.context().close();
}

await browser.close();
console.log(failed ? `\nDeeplink-E2E: ${failed} Fehler` : "\nDeeplink-E2E: alles grün");
process.exit(failed ? 1 : 0);
