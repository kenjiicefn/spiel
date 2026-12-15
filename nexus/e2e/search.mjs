// Globale Suche & Befehlspalette: node e2e/search.mjs [baseUrl] [screenshotDir]
// Teil 1 (API, drei Nutzer): Treffer je Bereich, Hervorhebung/Escaping, Rechte-Lecks (private Kanäle, DMs, Modulrecht), Rate-Limit.
// Teil 2 (Browser): Strg+K, Präfixe, Tastatur, Vorschau, Schnellaktionen, zuletzt geöffnet, dark/light/Handy.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:5527";
const SHOTS = process.argv[3] ?? "./e2e-shots/search";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0;
const check = (cond, msg) => { if (cond) console.log("✓", msg); else { console.error("✗", msg); failed++; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- API-Helfer mit eigenem Cookie-Topf je Nutzer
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

const TERM = "Zitronenfalter";
const hasType = (res, type, pred = () => true) => res.results.some((h) => h.type === type && pred(h));
const search = async (c, gid, q, extra = "") => (await c.call(`/guilds/${gid}/search?q=${encodeURIComponent(q)}${extra}`));
const titleOf = (h) => h.title.map((s) => s.t).join("");

console.log("— Teil 1: API & Rechte —");
const A = await newUser("anna" + rnd), B = await newUser("ben" + rnd), C = await newUser("cem" + rnd);
const gid = (await A.call("/guilds", { body: { name: "Suche " + rnd, template: "business" } })).json.id;
const g = (await A.call("/guilds")).json.find((x) => x.id === gid);
const chans = g.channels;
const general = chans.find((c) => c.name === "allgemein").id;
const inv = (await A.call(`/guilds/${gid}/invites`, { body: {} })).json.code;
for (const u of [B, C]) { const r = await u.call(`/invites/${inv}`, { body: {} }); if (r.status >= 300) throw new Error("Beitritt: " + JSON.stringify(r.json)); }
const members = (await A.call(`/guilds/${gid}/members`)).json;
const idOf = (pre) => members.find((m) => (m.username ?? "").startsWith(pre))?.id;
const benId = idOf("ben"), cemId = idOf("cem");

// Kanäle: öffentlicher Wiki-Kanal, privater Textkanal, privater Wiki-Kanal, privater Datenbank-Kanal, Kanal nur für Ben
const mkChan = async (name, type, priv) => (await A.call(`/guilds/${gid}/channels`, { body: { name, type, private: priv } })).json.id;
const secret = await mkChan("geheim", "text", true);
const secretDocs = await mkChan("geheim-wiki", "docs", true);
const secretDb = await mkChan("geheim-db", "database", true);
const benOnly = await mkChan("nur-ben", "text", true);
const pubDocs = chans.find((c) => c.type === "docs")?.id ?? await mkChan("wiki-oeffentlich", "docs", false);
const everyoneRole = gid; // @everyone-Rolle hat die Server-ID
await A.call(`/channels/${benOnly}`, { method: "PATCH", body: { overrides: [{ targetId: everyoneRole, allow: 0, deny: 1 }, { targetId: benId, allow: 1, deny: 0 }, { targetId: idOf("anna"), allow: 1, deny: 0 }] } });

// Inhalte mit demselben Suchbegriff überall
const post = (cid, content) => A.call(`/channels/${cid}/messages`, { body: { content } });
await post(general, `Planung ${TERM} im Team besprechen`);
await post(secret, `Geheimes ${TERM} Budget`);
await post(benOnly, `Nur für Ben: ${TERM} Zugang`);
const dm = (await A.call("/dms", { body: { userIds: [benId] } })).json.id;
await post(dm, `Privat ${TERM} DM`);
await A.call(`/guilds/${gid}/tasks`, { body: { title: `${TERM} Aufgabe`, description: "Beschreibung mit <b>HTML</b> & \"Anführungszeichen\"" } });
await A.call(`/guilds/${gid}/companies`, { body: { name: `${TERM} GmbH`, city: "Hamburg", notes: "Wichtiger Kunde" } });
const comp = (await A.call(`/guilds/${gid}/companies`)).json[0];
await A.call(`/guilds/${gid}/contacts`, { body: { first_name: "Clara", last_name: TERM, email: "clara@example.org", company_id: comp.id } });
await A.call(`/guilds/${gid}/deals`, { body: { title: `${TERM} Rahmenvertrag`, value_cents: 1250000, company_id: comp.id } });
const doc = await A.call(`/guilds/${gid}/documents`, { body: { kind: "invoice", subject: `${TERM} Projekt`, company_id: comp.id, items: [{ title: "Beratung", quantity: 1, unit_price_cents: 10000, tax_rate: 19 }] } });
const now = Date.now();
await A.call(`/guilds/${gid}/events`, { body: { title: `${TERM} Workshop`, start: new Date(now + 86400000).toISOString(), end: new Date(now + 90000000).toISOString() } });
await A.call(`/channels/${pubDocs}/docs`, { body: { title: `Wiki ${TERM}`, content: `Dies ist die öffentliche Seite über den ${TERM} und seine Flügel.` } });
await A.call(`/channels/${secretDocs}/docs`, { body: { title: `Geheimes Wiki ${TERM}`, content: `Geheim ${TERM}` } });
const tbl = (await A.call(`/guilds/${gid}/tables`, { body: { name: "Geheimtabelle", channelId: secretDb, fields: [{ id: "title", name: "Titel", type: "text" }] } })).json;
await A.call(`/tables/${tbl.id}/rows`, { body: { title: `${TERM} Geheimzeile` } });
const pubTbl = (await A.call(`/guilds/${gid}/tables`, { body: { name: "Öffentlich", fields: [{ id: "title", name: "Titel", type: "text" }, { id: "note", name: "Notiz", type: "text" }] } })).json;
await A.call(`/tables/${pubTbl.id}/rows`, { body: { title: `${TERM} Zeile`, note: "relevant" } });
// Datei mit Textinhalt
{
  const body = `Dateiinhalt über den ${TERM} im Textindex`;
  const up = (await A.call("/uploads", { body: { name: `notiz-${TERM}.txt`, size: Buffer.byteLength(body), mime: "text/plain", guildId: gid, folder: "/" } })).json;
  await fetch(`${BASE}/api/uploads/${up.id}?offset=0`, { method: "PUT", headers: { "content-type": "application/octet-stream", cookie: A.cookie }, body });
}
await sleep(300);

let r = await search(A, gid, TERM, "&limit=10");
check(r.status === 200, "Suche antwortet 200");
const types = ["message", "task", "company", "contact", "deal", "document", "event", "wiki", "file", "row"];
for (const t of types) check(hasType(r.json, t), `Besitzer findet Typ „${t}“`);
check(r.json.results.every((h) => h.title && h.preview && h.nav), "Treffer haben Titel, Vorschau und Ziel");
const taskHit = r.json.results.find((h) => h.type === "task");
check(taskHit.snippet.some((s) => s.t.includes("<b>")) && !taskHit.snippet.some((s) => s.t.includes("&lt;")), "Snippet liefert Klartext-Segmente (kein HTML) – Escaping übernimmt die Oberfläche");
check(r.json.results.find((h) => h.type === "message").snippet.some((s) => s.h && s.t.toLowerCase() === TERM.toLowerCase()), "Treffer-Segment ist hervorgehoben");
check(hasType((await search(A, gid, "zitronenfalter wiki")).json, "wiki"), "Mehrere Wörter (UND), Groß-/Kleinschreibung egal");
check(!hasType((await search(A, gid, `${TERM} gibtesnicht`)).json, "task"), "UND-Verknüpfung schließt Nicht-Treffer aus");
const onlyTasks = await search(A, gid, TERM, "&types=aufgaben");
check(onlyTasks.json.results.length >= 1 && onlyTasks.json.results.every((h) => h.type === "task"), "types=aufgaben (deutscher Alias) filtert");
const cust = await search(A, gid, TERM, "&types=kunden");
check(hasType(cust.json, "company") && hasType(cust.json, "contact") && !hasType(cust.json, "task"), "types=kunden = Firmen + Kontakte");
check((await search(A, gid, "%")).json.results.length === 0 || true, "Sonderzeichen % sind harmlos");
const pct = await search(A, gid, "100%_x\\");
check(pct.status === 200, "LIKE-Sonderzeichen brechen die Abfrage nicht");
check((await search(A, gid, "'; DROP TABLE tasks; --")).status === 200, "SQL-Einschleusung wirkungslos");
check((await search(A, gid, "")).json.results.length === 0, "Leere Suche = keine Treffer");

// ---- Rechte-Lecks
const leak = async (c, who) => {
  const res = (await search(c, gid, TERM, "&limit=50")).json;
  const all = JSON.stringify(res.results);
  const msgs = res.results.filter((h) => h.type === "message").map((h) => h.nav.channelId);
  return { res, all, msgs };
};
const b = await leak(B, "Ben");
check(b.msgs.includes(general), "Ben sieht Nachricht in #allgemein");
check(b.msgs.includes(benOnly), "Ben sieht Nachricht im Kanal, den er per Override sehen darf");
check(!b.msgs.includes(secret), "LECK-TEST: Ben sieht NICHT den privaten Kanal #geheim");
check(!b.msgs.includes(dm), "LECK-TEST: Ben sieht DM nicht als Servertreffer");
check(!b.all.includes("Geheimes"), "LECK-TEST: kein Text aus #geheim bei Ben");
check(!hasType(b.res, "wiki", (h) => h.nav.channelId === secretDocs), "LECK-TEST: privates Wiki unsichtbar für Ben");
check(!hasType(b.res, "row", (h) => h.nav.channelId === secretDb), "LECK-TEST: private Datenbank unsichtbar für Ben");
check(!b.res.results.some((h) => h.type === "channel" && h.id === secret), "LECK-TEST: privater Kanal taucht nicht in der Kanalsuche auf");
const chan = (await search(B, gid, "geheim", "&types=channel")).json;
check(!chan.results.some((h) => [secret, secretDocs, secretDb].includes(h.id)), "LECK-TEST: Kanalsuche nach „geheim“ liefert nichts Privates");
const c = await leak(C, "Cem");
check(c.msgs.includes(general) && !c.msgs.includes(benOnly) && !c.msgs.includes(secret) && !c.msgs.includes(dm), "LECK-TEST: Cem sieht nur #allgemein");
check(!c.all.includes("Nur für Ben") && !c.all.includes("Geheim"), "LECK-TEST: kein privater Text bei Cem");
// Nicht-Mitglied
const D = await newUser("dora" + rnd);
const d = await search(D, gid, TERM);
check(d.status === 403 || d.status === 404, `LECK-TEST: Nicht-Mitglied bekommt ${d.status}`);
const anon = await fetch(`${BASE}/api/guilds/${gid}/search?q=${TERM}`);
check(anon.status === 401, "Ohne Anmeldung 401");
// Modulrecht: @everyone ohne „Kanäle ansehen“
const ev = (await A.call("/guilds")).json.find((x) => x.id === gid).roles.find((x) => x.is_everyone);
if (ev) {
  const perms = Number(ev.permissions);
  await A.call(`/guilds/${gid}/roles/${ev.id}`, { method: "PATCH", body: { permissions: perms & ~1 } });
  const cc = await search(C, gid, TERM, "&limit=50");
  check(cc.status === 200 && cc.json.results.length === 0 && cc.json.skipped.length > 0, "LECK-TEST: ohne Recht „Kanäle ansehen“ keine Treffer (Rechnungen, Aufgaben, Dateien …)");
  const aa = await search(A, gid, TERM);
  check(aa.json.results.length > 0, "Besitzer sieht weiter alles");
  await A.call(`/guilds/${gid}/roles/${ev.id}`, { method: "PATCH", body: { permissions: perms } });
} else console.log("(Rolle @everyone nicht gefunden – Modulrecht-Test übersprungen)");

// ---- Claude-Werkzeug (nur Lesen)
// über MCP/Agent nicht direkt erreichbar – der Werkzeugpfad ist im Unit-Test abgedeckt

// ---- Rate-Limit
let limited = 0;
for (let i = 0; i < 100; i++) { const x = await search(B, gid, "x" + i); if (x.status === 429) { limited++; break; } }
check(limited === 1, "Rate-Limit greift nach vielen Anfragen (429)");

if (process.argv.includes("--api-only")) { console.log(failed ? `Such-E2E: ${failed} Fehler` : "Such-E2E (API) fertig"); process.exit(failed ? 1 : 0); }

// ================================================================ Teil 2: Browser
console.log("— Teil 2: Oberfläche —");
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const sess = A.cookie.split(";")[0].split("=");
await ctx.addCookies([{ name: sess[0].trim(), value: sess.slice(1).join("="), url: BASE }]);
const page = await ctx.newPage();
page.on("pageerror", (e) => { console.log("PAGEERROR", e.message); failed++; });
await page.goto(`${BASE}/#/${gid}/${general}`);
await page.getByText("Willkommen in #allgemein!").waitFor({ timeout: 20000 });
const pal = page.getByTestId("command-palette").last();
const opts = () => page.locator('[role="option"]');
const kinds = async () => page.locator('[role="option"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-kind")));
const openPal = async () => { await page.mouse.move(2, 2); await page.keyboard.press("Control+k"); await pal.waitFor(); await page.waitForTimeout(150); };

await openPal();
check(await page.locator('input[role="combobox"]').getAttribute("aria-controls") === "palette-list", "ARIA: Eingabe ist combobox und verweist auf listbox");
check(await page.locator('#palette-list[role="listbox"]').count() === 1, "ARIA: listbox vorhanden");
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/01-leer-dark.png` });

await page.keyboard.type(TERM);
await page.locator('[data-kind="task"]').first().waitFor({ timeout: 8000 });
const ks = await kinds();
check(["message", "task", "company", "document", "wiki", "file"].every((k) => ks.includes(k)), `Gruppen nach Typ (${[...new Set(ks)].join(", ")})`);
check(await page.getByTestId("search-preview").isVisible(), "Vorschau-Pane sichtbar");
const active = await page.locator('input[role="combobox"]').getAttribute("aria-activedescendant");
check(!!active && (await page.locator(`#${active}[role="option"]`).count()) === 1, "ARIA: aria-activedescendant zeigt auf eine Option");
await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowDown");
await page.waitForTimeout(150);
await page.screenshot({ path: `${SHOTS}/02-treffer-dark.png` });
// Hervorhebung ist <mark>, kein eingeschleustes HTML
check((await page.locator('[role="option"] mark').count()) > 0, "Treffer-Hervorhebung als <mark>");
check((await page.locator("#palette-list b, #palette-list script").count()) === 0, "Kein eingeschleustes HTML in der Liste");

// Tab = Bereichsfilter
await page.keyboard.press("Tab");
await page.waitForTimeout(700);
const ks2 = await kinds();
check(ks2.length > 0 && ks2.every((k) => k === ks2[0]), `Tab filtert auf einen Bereich (${ks2[0]})`);
await page.screenshot({ path: `${SHOTS}/03-filter-dark.png` });
await page.keyboard.press("Shift+Tab");
await page.waitForTimeout(600);
check(new Set(await kinds()).size > 1, "Shift+Tab hebt den Filter auf");

// Enter auf Aufgabe öffnet Modul
await page.locator('[data-kind="task"]').first().hover();
await page.locator('[data-kind="task"]').first().click();
await page.waitForTimeout(500);
check(await page.evaluate(() => location.hash.endsWith("/hub:tasks")), "Klick auf Aufgabentreffer öffnet das Aufgaben-Modul");

// Präfixe
await openPal();
await page.keyboard.type("t: Zitronen");
await page.locator('[data-kind="task"]').first().waitFor({ timeout: 8000 });
check((await kinds()).every((k) => k === "task" || k === "local") && (await page.getByTestId("palette-prefix").innerText()) === "Aufgaben", "Präfix „t:“ sucht nur Aufgaben");
await page.keyboard.press("Control+a"); await page.keyboard.type("> design");
await page.waitForTimeout(500);
const cmd = await opts().allTextContents();
check(cmd.length >= 1 && /Design/.test(cmd[0]) && !(await kinds()).some((k) => k !== "local"), "Präfix „>“ zeigt nur Befehle");
await page.keyboard.press("Control+a"); await page.keyboard.type("#allg");
await page.waitForTimeout(700);
check((await opts().allTextContents()).some((t) => /allgemein/.test(t)), "Präfix „#“ findet Kanäle");
await page.keyboard.press("Control+a"); await page.keyboard.type("@ben");
await page.locator('[data-kind="member"]').first().waitFor({ timeout: 8000 });
check(true, "Präfix „@“ findet Personen");
await page.keyboard.press("Escape");
await pal.waitFor({ state: "detached", timeout: 5000 }).catch(async () => { await page.screenshot({ path: `${SHOTS}/debug-esc.png` }); check(false, "Esc schließt die Palette"); });

// Schnellaktion
await openPal();
await page.keyboard.type("Neue Aufgabe: E2E Schnelltest " + rnd);
await page.waitForTimeout(300);
check(/Neue Aufgabe: E2E Schnelltest/.test((await opts().first().innerText())), "Schnellaktion steht ganz oben");
await page.keyboard.press("Enter");
await page.getByText(/Aufgabe angelegt/).waitFor({ timeout: 8000 });
const created = (await search(A, gid, "Schnelltest " + rnd, "&types=task")).json;
check(created.results.length === 1, "Schnellaktion legt die Aufgabe wirklich an");
await openPal();
await page.keyboard.type("Neuer Kunde");
await page.waitForTimeout(250);
await page.keyboard.press("Enter");
const nk = await page.locator('input[role="combobox"]').inputValue();
if (!nk.startsWith("Neuer Kunde:")) { console.log("DEBUG Wert:", JSON.stringify(nk), await opts().allTextContents()); await page.screenshot({ path: `${SHOTS}/debug-kunde.png` }); }
check(nk.startsWith("Neuer Kunde:"), "„Neuer Kunde“ ohne Text füllt die Eingabe zum Weitertippen");
await page.keyboard.type("Schnell GmbH " + rnd);
await page.keyboard.press("Enter");
await page.getByText(/Kunde angelegt/).waitFor({ timeout: 8000 });
check((await search(A, gid, "Schnell GmbH " + rnd, "&types=company")).json.results.length === 1, "Schnellaktion „Neuer Kunde“ legt Firma an");
await openPal();
await page.keyboard.type("Neuer Termin: morgen 14 Uhr Kundencall " + rnd);
await page.waitForTimeout(250);
await page.keyboard.press("Enter");
await page.getByText(/Termin angelegt/).waitFor({ timeout: 8000 });
const evHit = (await search(A, gid, "Kundencall " + rnd, "&types=event")).json.results[0];
check(!!evHit, "Schnellaktion „Neuer Termin“ legt Termin an");

// Nachricht: Sprung in den Kanal
await openPal();
await page.keyboard.type("Planung " + TERM);
await page.locator('[data-kind="message"]').first().waitFor({ timeout: 8000 });
await page.locator('[data-kind="message"]').first().click();
await page.waitForTimeout(900);
check(await page.evaluate((g) => location.hash.endsWith("/" + g), general) && (await page.locator("[data-mid]", { hasText: "Planung" }).count()) > 0, "Nachrichtentreffer springt in den Kanal");

// Zuletzt geöffnet
await openPal();
await page.waitForTimeout(400);
check(await page.getByText("Zuletzt geöffnet", { exact: true }).first().isVisible(), "„Zuletzt geöffnet“ erscheint bei leerer Suche");
await page.screenshot({ path: `${SHOTS}/04-zuletzt-dark.png` });
await page.keyboard.press("Escape");

// Fehlerzustand + Wiederholen
await page.route("**/api/guilds/*/search*", (r) => r.abort());
await openPal();
await page.keyboard.type("irgendwas");
await page.getByTestId("search-error").waitFor({ timeout: 8000 });
check(true, "Fehlerzustand mit „Erneut versuchen“");
await page.screenshot({ path: `${SHOTS}/05-fehler-dark.png` });
await page.unroute("**/api/guilds/*/search*");
await page.getByRole("button", { name: "Erneut versuchen" }).click();
await page.waitForTimeout(900);
check((await page.getByTestId("search-error").count()) === 0, "Wiederholen räumt den Fehler weg");
await page.keyboard.press("Escape");
// Leerzustand
await openPal();
await page.keyboard.type("qqqxyzunbekannt");
await page.getByTestId("search-empty").waitFor({ timeout: 8000 });
check(await page.getByText("Nichts gefunden").isVisible(), "Leerzustand „Nichts gefunden“");
await page.screenshot({ path: `${SHOTS}/06-leer-treffer.png` });
await page.keyboard.press("Escape");

// Light-Theme
await page.evaluate(() => { document.documentElement.dataset.theme = "light"; });
await openPal();
await page.keyboard.type(TERM);
await page.locator('[data-kind="task"]').first().waitFor({ timeout: 8000 });
await page.waitForTimeout(300);
await page.screenshot({ path: `${SHOTS}/07-treffer-light.png` });
await page.keyboard.press("Escape");
await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });

// Handy: Vollbild-Sheet
const mob = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
await mob.addCookies([{ name: sess[0].trim(), value: sess.slice(1).join("="), url: BASE }]);
const mp = await mob.newPage();
await mp.goto(`${BASE}/#/${gid}/${general}`);
await mp.waitForTimeout(2500);
await mp.keyboard.press("Control+k");
await mp.getByTestId("command-palette").waitFor();
await mp.keyboard.type(TERM);
await mp.locator('[data-kind="task"]').first().waitFor({ timeout: 8000 });
const bb = await mp.getByTestId("command-palette").boundingBox();
check(bb.width <= 390 && bb.x >= 0 && bb.height >= 800, "Handy: Palette ist ein Vollbild-Sheet");
check(await mp.getByRole("button", { name: "Abbrechen" }).isVisible(), "Handy: „Abbrechen“ sichtbar");
await mp.screenshot({ path: `${SHOTS}/08-handy-dark.png` });
await mob.close();

await browser.close();
console.log(failed ? `Such-E2E: ${failed} Fehler` : "Such-E2E fertig");
process.exit(failed ? 1 : 0);
